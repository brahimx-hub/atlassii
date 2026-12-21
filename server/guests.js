// What owners think of their guests: a review after each stay, a score every owner sees,
// and what the team can do about a bad guest (a warning, or no more bookings).
import { todayInMorocco } from './owner.js';

export const GUEST_PROBLEMS = ['DIRTY', 'NOISE', 'DAMAGE', 'RULES', 'EXTRA_GUESTS', 'RUDE', 'LATE_CHECKOUT'];
const day = (value) => new Date(value).toISOString().slice(0, 10);

export function createGuests({ store }) {
  const table = (db, name) => (db ? db[name] : store.table(name));

  /** { guestId: { count, average, low, problems: { NOISE: 2 } } } for these guests, from every owner */
  async function scores(db, guestIds) {
    const ids = [...new Set(guestIds.filter(Boolean))];
    if (!ids.length) return {};
    const rows = await table(db, 'guestReview').findMany({ where: { guestId: { in: ids } } });
    const out = {};
    for (const r of rows) {
      const s = out[r.guestId] ||= { count: 0, total: 0, low: 0, problems: {} };
      s.count++;
      s.total += r.rating;
      if (r.rating <= 2) s.low++;
      for (const p of r.problems || []) s.problems[p] = (s.problems[p] || 0) + 1;
    }
    for (const s of Object.values(out)) { s.average = Math.round((s.total / s.count) * 10) / 10; delete s.total; }
    return out;
  }

  /** Adds the guest's score, and this owner's own review of the stay, to bookings an owner reads */
  async function withScores(db, bookings) {
    const guestIds = bookings.map((b) => b.guestId ?? b.guest?.id);
    const [all, mine] = await Promise.all([
      scores(db, guestIds),
      bookings.length ? table(db, 'guestReview').findMany({ where: { bookingId: { in: bookings.map((b) => b.id) } } }) : []
    ]);
    return bookings.map((b) => {
      const review = mine.find((r) => r.bookingId === b.id);
      return {
        ...b,
        guestScore: all[b.guestId ?? b.guest?.id] || null,
        guestReview: review ? { rating: review.rating, problems: review.problems || [], comment: review.comment || '' } : null
      };
    });
  }

  function register(app, { getPrisma, requireAuth, requireAdmin, notifyTeam, sendGuestWarning }) {
    const route = (handler) => async (req, res, next) => {
      try { return await handler(req, res, await getPrisma()); } catch (error) { return next(error); }
    };
    const userOf = (db, id) => (db ? db.user.findUnique({ where: { id } }) : store.findUserById(id));
    const updateUser = (db, id, data) => (db ? db.user.update({ where: { id }, data }) : store.updateUser(id, data));

    // The owner reviews a guest after a confirmed stay has started. Writing again changes the review.
    app.post('/api/bookings/:id/guest-review', requireAuth, route(async (req, res, db) => {
      const id = Number(req.params.id);
      const booking = db
        ? await db.booking.findFirst({ where: { id, listing: { sellerId: req.user.id } }, include: { listing: { select: { title: true } }, unit: { select: { name: true } }, guest: { select: { name: true, email: true } } } })
        : store.findOwnedBooking(id, req.user.id);
      if (!booking) return res.status(404).json({ error: 'Réservation introuvable.' });
      if (booking.status !== 'CONFIRMED' || day(booking.checkIn) > todayInMorocco()) {
        return res.status(409).json({ code: 'TOO_EARLY', error: 'Le client se note après le début de son séjour.' });
      }
      const body = req.body || {};
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ code: 'BAD_RATING', error: 'Choisissez de 1 à 5 étoiles.' });
      const problems = [...new Set((Array.isArray(body.problems) ? body.problems : []).filter((p) => GUEST_PROBLEMS.includes(p)))];
      const comment = String(body.comment || '').trim().slice(0, 1000) || null;

      const reviews = table(db, 'guestReview');
      const [old] = await reviews.findMany({ where: { bookingId: id } });
      const data = { rating, problems, comment, updatedAt: new Date() };
      if (old) await reviews.updateMany({ where: { id: old.id }, data });
      else await reviews.create({ data: { ...data, bookingId: id, guestId: booking.guestId, authorId: req.user.id, listingId: booking.listingId, createdAt: new Date() } });

      // A bad guest reaches the team at once
      if (rating <= 2 || problems.length) {
        const guest = db ? booking.guest : store.findUserById(booking.guestId);
        const listing = db ? booking.listing : store.getListingById(booking.listingId);
        await notifyTeam({
          subject: `Client signalé : ${guest?.name || ''}`,
          rows: [['Client', guest?.name], ['E-mail', guest?.email], ['Note', `${rating} / 5`], ['Problèmes', problems.join(', ')], ['Commentaire', comment], ['Bien', listing?.title], ['Séjour', `${day(booking.checkIn)} → ${day(booking.checkOut)}`], ['Par', req.user.name], ['À faire', 'Voir la page Clients de l’administration.']]
        });
      }
      return res.json({ data: { rating, problems, comment: comment || '' } });
    }));

    // A guest's profile for an owner, like a host sees it: every review other owners wrote, with
    // who wrote it and where. Only for owners this guest has asked to stay with.
    app.get('/api/me/owner/guests/:guestId', requireAuth, route(async (req, res, db) => {
      const guestId = Number(req.params.guestId);
      const asked = db
        ? await db.booking.findFirst({ where: { guestId, listing: { sellerId: req.user.id } }, select: { id: true } })
        : store.data.bookings.find((b) => b.guestId === guestId && store.getListingById(b.listingId)?.sellerId === req.user.id);
      const guest = asked && await userOf(db, guestId);
      if (!guest) return res.status(404).json({ error: 'Client introuvable.' });

      const reviews = (await table(db, 'guestReview').findMany({ where: { guestId } }))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const listingIds = [...new Set(reviews.map((r) => r.listingId))];
      const authorIds = [...new Set(reviews.map((r) => r.authorId))];
      const [places, people, stays] = await Promise.all([
        !listingIds.length ? [] : db ? db.listing.findMany({ where: { id: { in: listingIds } }, select: { id: true, title: true, i18n: true } }) : store.data.listings,
        !authorIds.length ? [] : db ? db.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, name: true } }) : store.data.users,
        db
          ? db.booking.count({ where: { guestId, status: 'CONFIRMED', checkIn: { lte: new Date() } } })
          : store.data.bookings.filter((b) => b.guestId === guestId && b.status === 'CONFIRMED' && new Date(b.checkIn) <= new Date()).length
      ]);
      const [score] = Object.values(await scores(db, [guestId]));
      return res.json({
        data: {
          id: guest.id,
          name: guest.name,
          memberSince: guest.createdAt,
          stays,
          score: score || null,
          reviews: reviews.map((r) => {
            const place = places.find((l) => l.id === r.listingId);
            return {
              id: r.id, rating: r.rating, problems: r.problems || [], comment: r.comment || '', createdAt: r.createdAt,
              // Owners show by first name only, as hosts do
              by: (people.find((p) => p.id === r.authorId)?.name || '').trim().split(/\s+/)[0],
              mine: r.authorId === req.user.id,
              place: place ? { title: place.title, i18n: place.i18n || null } : null
            };
          })
        }
      });
    }));

    // The guests the team should know about: reviewed, warned or blocked. ?all=1 lists every account.
    app.get('/api/admin/guests', requireAdmin, route(async (req, res, db) => {
      const [reviews, warnings] = await Promise.all([
        table(db, 'guestReview').findMany({ where: {} }),
        table(db, 'guestWarning').findMany({ where: {} })
      ]);
      const users = db
        ? await db.user.findMany({ where: { role: { not: 'ADMIN' } }, select: { id: true, name: true, email: true, phone: true, blockedAt: true, blockNote: true, createdAt: true } })
        : store.data.users.filter((u) => u.role !== 'ADMIN');
      const known = (u) => req.query.all === '1' || u.blockedAt || reviews.some((r) => r.guestId === u.id) || warnings.some((w) => w.userId === u.id);
      const shown = users.filter(known);
      const ids = shown.map((u) => u.id);
      const mine = reviews.filter((r) => ids.includes(r.guestId));
      const [score, bookings, places, people] = await Promise.all([
        scores(db, ids),
        mine.length ? (db ? db.booking.findMany({ where: { id: { in: mine.map((r) => r.bookingId) } }, select: { id: true, checkIn: true, checkOut: true, unit: { select: { name: true } } } }) : store.data.bookings) : [],
        mine.length ? (db ? db.listing.findMany({ where: { id: { in: mine.map((r) => r.listingId) } }, select: { id: true, title: true } }) : store.data.listings) : [],
        mine.length ? (db ? db.user.findMany({ where: { id: { in: mine.map((r) => r.authorId) } }, select: { id: true, name: true } }) : store.data.users) : []
      ]);
      const data = shown.map((u) => ({
        id: u.id, name: u.name, email: u.email, phone: u.phone || null, createdAt: u.createdAt,
        blockedAt: u.blockedAt || null, blockNote: u.blockNote || null,
        score: score[u.id] || null,
        reviews: mine.filter((r) => r.guestId === u.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((r) => {
          const stay = bookings.find((b) => b.id === r.bookingId);
          return {
            id: r.id, rating: r.rating, problems: r.problems || [], comment: r.comment || '', createdAt: r.createdAt,
            by: people.find((p) => p.id === r.authorId)?.name || '', place: places.find((l) => l.id === r.listingId)?.title || '',
            room: stay?.unit?.name || (stay?.unitId && store.data.units?.find((x) => x.id === stay.unitId)?.name) || null,
            checkIn: stay && day(stay.checkIn), checkOut: stay && day(stay.checkOut)
          };
        }),
        warnings: warnings.filter((w) => w.userId === u.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((w) => ({ id: w.id, message: w.message, createdAt: w.createdAt, seenAt: w.seenAt || null }))
      }));
      // Blocked first, then the lowest scores
      const rank = (g) => (g.blockedAt ? -1 : g.score ? g.score.average : 9);
      data.sort((a, b) => rank(a) - rank(b) || (b.score?.low || 0) - (a.score?.low || 0));
      return res.json({ data });
    }));

    /** A guest account, never the team's */
    const guestAsked = async (req, res, db) => {
      const user = await userOf(db, Number(req.params.id));
      if (!user || user.role === 'ADMIN') { res.status(404).json({ error: 'Compte introuvable.' }); return null; }
      return user;
    };

    // A blocked guest can still sign in and look, but sends no booking request
    app.patch('/api/admin/users/:id/block', requireAdmin, route(async (req, res, db) => {
      const user = await guestAsked(req, res, db);
      if (!user) return undefined;
      const blocked = Boolean(req.body?.blocked);
      const data = blocked
        ? { blockedAt: new Date(), blockNote: String(req.body?.note || '').trim().slice(0, 300) || null }
        : { blockedAt: null, blockNote: null };
      await updateUser(db, user.id, db ? data : { ...data, blockedAt: data.blockedAt && data.blockedAt.toISOString() });
      return res.json({ data: { id: user.id, blockedAt: data.blockedAt, blockNote: data.blockNote } });
    }));

    // A message from the team: by e-mail, and on the site the next time the guest opens it
    app.post('/api/admin/users/:id/warn', requireAdmin, route(async (req, res, db) => {
      const user = await guestAsked(req, res, db);
      if (!user) return undefined;
      const message = String(req.body?.message || '').trim().slice(0, 1500);
      if (message.length < 5) return res.status(400).json({ code: 'MESSAGE_REQUIRED', error: 'Écrivez le message.' });
      const warning = await table(db, 'guestWarning').create({ data: { userId: user.id, message, createdAt: new Date() } });
      // The guest reads it in the language they last booked in
      const last = db
        ? await db.booking.findFirst({ where: { guestId: user.id }, orderBy: { createdAt: 'desc' }, select: { lang: true } })
        : store.data.bookings.filter((b) => b.guestId === user.id).at(-1);
      const emailed = await sendGuestWarning({ to: user.email, lang: last?.lang === 'ar' ? 'ar' : 'fr', name: user.name, message });
      return res.status(201).json({ data: { id: warning.id, emailed } });
    }));

    // The guest's own unread messages from the team
    app.get('/api/me/warnings', requireAuth, route(async (req, res, db) => {
      const rows = await table(db, 'guestWarning').findMany({ where: { userId: req.user.id, seenAt: null } });
      return res.json({ data: rows.map((w) => ({ id: w.id, message: w.message, createdAt: w.createdAt })) });
    }));
    app.post('/api/me/warnings/:id/seen', requireAuth, route(async (req, res, db) => {
      const { count } = await table(db, 'guestWarning').updateMany({ where: { id: Number(req.params.id) || 0, userId: req.user.id }, data: { seenAt: new Date() } });
      return count ? res.json({ data: { ok: true } }) : res.status(404).json({ error: 'Not found.' });
    }));
  }

  return { scores, withScores, register };
}
