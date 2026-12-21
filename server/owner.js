// The owner's space (numbers, calendar, rooms, reviews), guest reviews and the room check after a stay.
// Every route works twice: with the database (Prisma) and with the file store used when there is none.
// An owner only ever sees the stays whose listing has sellerId === their id; anything else answers 404.

import { cleanPricingRule } from '../shared/stayPrice.js';

const DAY = 86400000;
const INSPECT_DAYS = 14; // a room check is offered up to two weeks after the guest left
const STATUSES = ['PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED'];

const day = (value) => new Date(value).toISOString().slice(0, 10);
const utc = (dayString) => new Date(`${dayString}T00:00:00Z`);
const addDays = (dayString, n) => day(utc(dayString).getTime() + n * DAY);
const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
const addMonths = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && day(utc(v)) === v;
const isMonth = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v || ''));
const nightsOf = (b) => Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / DAY);
const round = (n, digits = 0) => Math.round(n * 10 ** digits) / 10 ** digits;
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'Client';
const text = (value, max) => String(value ?? '').trim().slice(0, max) || null;

/** Today in Laâyoune, as YYYY-MM-DD. OWNER_TODAY fixes it for tests. */
export function todayInMorocco() {
  if (isDay(process.env.OWNER_TODAY)) return process.env.OWNER_TODAY;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Review count and average for listing cards. The average is public only from 3 reviews. */
export async function reviewSummary(db, store, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const rows = db
    ? await db.review.groupBy({ by: ['listingId'], where: { listingId: { in: ids }, hiddenAt: null }, _count: { _all: true }, _avg: { rating: true } })
    : ids.map((listingId) => {
        const list = store.data.reviews.filter((r) => r.listingId === listingId && !r.hiddenAt);
        return { listingId, _count: { _all: list.length }, _avg: { rating: list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : null } };
      });
  for (const r of rows) {
    const count = r._count._all;
    if (count) out.set(r.listingId, { reviewCount: count, reviewAvg: count >= 3 ? round(r._avg.rating, 2) : null });
  }
  return out;
}

export function registerOwnerRoutes(app, { getPrisma, store, requireAuth, requireAdmin, notifyTeam }) {
  /* ─── The shared guard ───────────────────────────────────────────────────── */

  /**
   * The stays this person owns, narrowed to one listing or one room when asked.
   * Returns null when the listing or room asked for is not theirs: the route answers 404.
   */
  async function ownerScope(db, userId, { listingId = null, unitId = null } = {}) {
    let listings = db
      ? await db.listing.findMany({
          where: { sellerId: userId, purpose: 'STAY' },
          select: {
            id: true, title: true, i18n: true, price: true, status: true, maxGuests: true,
            images: { where: { unitId: null }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { url: true } },
            units: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], include: { images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } } } }
          },
          orderBy: { createdAt: 'asc' }
        })
      : store.data.listings
          .filter((l) => l.sellerId === userId && l.purpose === 'STAY')
          .map((l) => ({ ...l, images: (l.images || []).filter((i) => !i.unitId).slice(0, 1), units: store.getUnits(l.id) }));

    if (listingId) {
      listings = listings.filter((l) => l.id === listingId);
      if (!listings.length) return null;
    }
    if (unitId) {
      listings = listings.filter((l) => l.units.some((u) => u.id === unitId));
      if (!listings.length) return null;
    }
    // A room is a unit of a residence, or the whole place when it has no units
    const rooms = listings.flatMap((l) => (l.units.length
      ? l.units.filter((u) => !unitId || u.id === unitId).map((u) => ({ key: `u${u.id}`, unitId: u.id, listingId: l.id, name: u.name, status: u.status }))
      : [{ key: `l${l.id}`, unitId: null, listingId: l.id, name: l.title, status: 'ACTIVE' }]));
    return { listings, listingIds: listings.map((l) => l.id), unitId, rooms };
  }

  const scopeQuery = (req) => ({
    listingId: Number(req.query.listingId) || null,
    unitId: Number(req.query.unitId) || null
  });
  const roomName = (scope, row) => scope.rooms.find((r) => (row.unitId ? r.unitId === row.unitId : r.listingId === row.listingId))?.name
    || scope.listings.find((l) => l.id === row.listingId)?.title || '';
  const inScope = (scope) => (row) => scope.listingIds.includes(row.listingId) && (!scope.unitId || row.unitId === scope.unitId);

  /* ─── Overview numbers ───────────────────────────────────────────────────── */
  const ROW = { id: true, listingId: true, unitId: true, status: true, checkIn: true, checkOut: true, guests: true, total: true, inspectionDismissedAt: true };

  /** The raw counts and sums, read with groupBy and aggregate */
  async function prismaRaw(db, scope, p) {
    const base = { listingId: { in: scope.listingIds }, ...(scope.unitId && { unitId: scope.unitId }) };
    const confirmed = { ...base, status: 'CONFIRMED' };
    const range = (a, b) => ({ gte: utc(a), lt: utc(b) });
    const sum = (where) => db.booking.aggregate({ where, _sum: { total: true } }).then((r) => r._sum.total || 0);
    const [statusRows, pending, thisMonth, lastMonth, period, total, guestAgg, periodRows, nearRows, reviewsThisMonth, reviewAgg, problems, revenueByListing, pendingByListing] = await Promise.all([
      db.booking.groupBy({ by: ['status'], where: { ...base, checkIn: range(p.from, p.to) }, _count: { _all: true } }),
      db.booking.count({ where: { ...base, status: 'PENDING', checkOut: { gt: utc(p.today) } } }),
      sum({ ...confirmed, checkIn: range(p.monthStart, p.nextMonthStart) }),
      sum({ ...confirmed, checkIn: range(p.lastMonthStart, p.monthStart) }),
      sum({ ...confirmed, checkIn: range(p.from, p.to) }),
      sum(confirmed),
      db.booking.aggregate({ where: { ...confirmed, checkIn: range(p.from, p.to) }, _count: { _all: true }, _sum: { guests: true } }),
      db.booking.findMany({ where: { ...confirmed, checkIn: { lt: utc(p.to) }, checkOut: { gt: utc(p.from) } }, select: ROW }),
      db.booking.findMany({ where: { ...confirmed, checkIn: { lte: utc(p.today) }, checkOut: { gte: utc(addDays(p.today, -INSPECT_DAYS)) } }, select: { ...ROW, guest: { select: { name: true } } } }),
      db.review.count({ where: { ...base, createdAt: range(p.monthStart, p.nextMonthStart) } }),
      db.review.aggregate({ where: { ...base, hiddenAt: null }, _count: { _all: true }, _avg: { rating: true } }),
      db.review.findMany({ where: { ...base, hasIssue: true, ownerReply: null }, select: { id: true, bookingId: true, listingId: true, unitId: true, rating: true, issueText: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      db.booking.groupBy({ by: ['listingId'], where: { ...confirmed, checkIn: range(p.monthStart, p.nextMonthStart) }, _sum: { total: true } }),
      db.booking.groupBy({ by: ['listingId'], where: { ...base, status: 'PENDING', checkOut: { gt: utc(p.today) } }, _count: { _all: true } })
    ]);
    return { statusRows, pending, revenue: { thisMonth, lastMonth, period, total }, guestAgg, periodRows, nearRows, reviewsThisMonth, reviewAgg, problems, revenueByListing, pendingByListing };
  }

  /** The same numbers from the file store */
  function storeRaw(scope, p) {
    const all = store.data.bookings.filter(inScope(scope));
    const confirmed = all.filter((b) => b.status === 'CONFIRMED');
    const ci = (b) => day(b.checkIn);
    const co = (b) => day(b.checkOut);
    const startsIn = (a, z) => (b) => ci(b) >= a && ci(b) < z;
    const sum = (list) => list.reduce((s, b) => s + (Number(b.total) || 0), 0);
    const inPeriod = confirmed.filter(startsIn(p.from, p.to));
    const counts = {};
    for (const b of all.filter(startsIn(p.from, p.to))) counts[b.status] = (counts[b.status] || 0) + 1;
    const reviews = store.data.reviews.filter(inScope(scope));
    const shown = reviews.filter((r) => !r.hiddenAt);
    const since = utc(p.monthStart);
    const until = utc(p.nextMonthStart);
    return {
      statusRows: Object.entries(counts).map(([status, n]) => ({ status, _count: { _all: n } })),
      pending: all.filter((b) => b.status === 'PENDING' && co(b) > p.today).length,
      revenue: {
        thisMonth: sum(confirmed.filter(startsIn(p.monthStart, p.nextMonthStart))),
        lastMonth: sum(confirmed.filter(startsIn(p.lastMonthStart, p.monthStart))),
        period: sum(inPeriod),
        total: sum(confirmed)
      },
      guestAgg: { _count: { _all: inPeriod.length }, _sum: { guests: inPeriod.reduce((s, b) => s + b.guests, 0) } },
      periodRows: confirmed.filter((b) => ci(b) < p.to && co(b) > p.from),
      nearRows: confirmed
        .filter((b) => ci(b) <= p.today && co(b) >= addDays(p.today, -INSPECT_DAYS))
        .map((b) => ({ ...b, guest: { name: store.findUserById(b.guestId)?.name } })),
      reviewsThisMonth: reviews.filter((r) => new Date(r.createdAt) >= since && new Date(r.createdAt) < until).length,
      reviewAgg: { _count: { _all: shown.length }, _avg: { rating: shown.length ? shown.reduce((s, r) => s + r.rating, 0) / shown.length : null } },
      problems: reviews.filter((r) => r.hasIssue && !r.ownerReply).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      revenueByListing: scope.listingIds.map((listingId) => ({ listingId, _sum: { total: sum(confirmed.filter((b) => b.listingId === listingId && startsIn(p.monthStart, p.nextMonthStart)(b))) } })),
      pendingByListing: scope.listingIds.map((listingId) => ({ listingId, _count: { _all: all.filter((b) => b.listingId === listingId && b.status === 'PENDING' && co(b) > p.today).length } }))
    };
  }

  /** Nights of a stay inside [from, to), and what they earned */
  function clip(b, from, to) {
    const start = day(b.checkIn) > from ? day(b.checkIn) : from;
    const end = day(b.checkOut) < to ? day(b.checkOut) : to;
    const nights = Math.max(0, daysBetween(start, end));
    const perNight = (Number(b.total) || 0) / Math.max(1, nightsOf(b));
    return { nights, earned: nights * perNight };
  }

  function overview(scope, p, raw) {
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    for (const r of raw.statusRows) byStatus[r.status] = r._count._all;

    const days = daysBetween(p.from, p.to);
    const rooms = scope.rooms.map((room) => {
      const mine = raw.periodRows.filter((b) => (room.unitId ? b.unitId === room.unitId : b.listingId === room.listingId && !b.unitId));
      let nights = 0;
      let earned = 0;
      for (const b of mine) {
        const c = clip(b, p.from, p.to);
        nights += c.nights;
        earned += c.earned;
      }
      return { key: room.key, unitId: room.unitId, listingId: room.listingId, name: room.name, status: room.status, bookedNights: nights, occupancyPct: days ? round((nights / days) * 100) : 0, averageNightlyRate: nights ? round(earned / nights) : null };
    });
    const bookedNights = rooms.reduce((s, r) => s + r.bookedNights, 0);

    const startedInPeriod = raw.periodRows.filter((b) => day(b.checkIn) >= p.from && day(b.checkIn) < p.to);
    const stays = raw.guestAgg._count._all;
    const guests = raw.guestAgg._sum.guests || 0;
    const nightsTotal = startedInPeriod.reduce((s, b) => s + nightsOf(b), 0);

    const item = (b) => ({ bookingId: b.id, guestName: b.guest?.name || '', guests: b.guests, room: roomName(scope, b), checkIn: day(b.checkIn), checkOut: day(b.checkOut) });
    const near = raw.nearRows;
    const { thisMonth, lastMonth } = raw.revenue;
    const isToday = (b) => day(b.checkIn) <= p.today && day(b.checkOut) > p.today;

    // One line per hotel or residence, so an owner of several can compare them
    const places = scope.listings.map((l) => {
      const own = rooms.filter((r) => r.listingId === l.id);
      const booked = own.reduce((s, r) => s + r.bookedNights, 0);
      return {
        listingId: l.id,
        title: l.title,
        i18n: l.i18n || null,
        rooms: own.length,
        revenueThisMonth: raw.revenueByListing.find((x) => x.listingId === l.id)?._sum.total || 0,
        pending: raw.pendingByListing.find((x) => x.listingId === l.id)?._count._all || 0,
        occupancyPct: own.length && days ? round((booked / (own.length * days)) * 100) : 0,
        arrivalsToday: near.filter((b) => b.listingId === l.id && day(b.checkIn) === p.today).length,
        inHouse: near.filter((b) => b.listingId === l.id && isToday(b)).length,
        openProblems: raw.problems.filter((r) => r.listingId === l.id).length
      };
    });

    return {
      places,
      period: { from: p.from, to: p.to, days },
      revenue: {
        ...raw.revenue,
        changePct: lastMonth > 0 ? round(((thisMonth - lastMonth) / lastMonth) * 100) : null,
        countedOn: 'checkIn'
      },
      bookings: { byStatus, pending: raw.pending },
      guests: { stays, guests, averageNights: stays ? round(nightsTotal / startedInPeriod.length, 1) : null, averageGuests: stays ? round(guests / stays, 1) : null },
      today: {
        date: p.today,
        arrivals: near.filter((b) => day(b.checkIn) === p.today).map(item),
        departures: near.filter((b) => day(b.checkOut) === p.today).map(item),
        inHouse: near.filter((b) => day(b.checkIn) <= p.today && day(b.checkOut) > p.today).map(item)
      },
      occupancy: { pct: rooms.length && days ? round((bookedNights / (rooms.length * days)) * 100) : 0, bookedNights, rooms },
      reviews: {
        thisMonth: raw.reviewsThisMonth,
        count: raw.reviewAgg._count._all,
        average: raw.reviewAgg._avg.rating == null ? null : round(raw.reviewAgg._avg.rating, 2)
      },
      problems: raw.problems.map((r) => ({ reviewId: r.id, bookingId: r.bookingId, room: roomName(scope, r), rating: r.rating, issueText: r.issueText, createdAt: r.createdAt })),
      inspections: near
        .filter((b) => day(b.checkOut) <= p.today && !b.inspectionDismissedAt)
        .sort((a, b) => (day(a.checkOut) < day(b.checkOut) ? 1 : -1))
        .map((b) => ({ bookingId: b.id, room: roomName(scope, b), checkOut: day(b.checkOut) }))
    };
  }

  function periodOf(query) {
    const today = todayInMorocco();
    const month = today.slice(0, 7);
    const p = {
      today,
      monthStart: `${month}-01`,
      nextMonthStart: `${addMonths(month, 1)}-01`,
      lastMonthStart: `${addMonths(month, -1)}-01`
    };
    p.from = query.from || p.monthStart;
    p.to = query.to || p.nextMonthStart;
    if (!isDay(p.from) || !isDay(p.to) || p.to <= p.from || daysBetween(p.from, p.to) > 400) return null;
    return p;
  }

  app.get('/api/me/owner/overview', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const scope = await ownerScope(db, req.user.id, scopeQuery(req));
      if (!scope) return res.status(404).json({ error: 'Not found.' });
      const p = periodOf(req.query);
      if (!p) return res.status(400).json({ code: 'BAD_RANGE', error: 'Invalid dates.' });
      const empty = !scope.listingIds.length;
      const raw = empty
        ? { statusRows: [], pending: 0, revenue: { thisMonth: 0, lastMonth: 0, period: 0, total: 0 }, guestAgg: { _count: { _all: 0 }, _sum: { guests: 0 } }, periodRows: [], nearRows: [], reviewsThisMonth: 0, reviewAgg: { _count: { _all: 0 }, _avg: { rating: null } }, problems: [], revenueByListing: [], pendingByListing: [] }
        : db ? await prismaRaw(db, scope, p) : storeRaw(scope, p);
      return res.json({ data: overview(scope, p, raw) });
    } catch (error) { return next(error); }
  });

  // Confirmed revenue per month, counted on the arrival date
  app.get('/api/me/owner/revenue', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const scope = await ownerScope(db, req.user.id, scopeQuery(req));
      if (!scope) return res.status(404).json({ error: 'Not found.' });
      const count = Math.min(Math.max(Math.round(Number(req.query.months) || 12), 1), 24);
      const current = todayInMorocco().slice(0, 7);
      const first = addMonths(current, -(count - 1));
      const start = `${first}-01`;
      const end = `${addMonths(current, 1)}-01`;
      const rows = !scope.listingIds.length ? [] : db
        ? await db.booking.findMany({
            where: { listingId: { in: scope.listingIds }, ...(scope.unitId && { unitId: scope.unitId }), status: 'CONFIRMED', checkIn: { gte: utc(start), lt: utc(end) } },
            select: { checkIn: true, total: true }
          })
        : store.data.bookings.filter((b) => inScope(scope)(b) && b.status === 'CONFIRMED' && day(b.checkIn) >= start && day(b.checkIn) < end);
      const months = Array.from({ length: count }, (_, i) => ({ month: addMonths(first, i), revenue: 0, stays: 0 }));
      for (const b of rows) {
        const m = months.find((x) => x.month === day(b.checkIn).slice(0, 7));
        if (m) { m.revenue += Number(b.total) || 0; m.stays += 1; }
      }
      const best = months.reduce((top, m) => (m.revenue > (top?.revenue || 0) ? m : top), null);
      return res.json({ data: { months, best, total: months.reduce((s, m) => s + m.revenue, 0), countedOn: 'checkIn' } });
    } catch (error) { return next(error); }
  });

  // The owner's places and rooms. Prices are shown, never changed here: the team sets them.
  app.get('/api/me/owner/units', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const scope = await ownerScope(db, req.user.id, scopeQuery(req));
      if (!scope) return res.status(404).json({ error: 'Not found.' });
      const data = scope.listings.map((l) => ({
        id: l.id, title: l.title, i18n: l.i18n || null, status: l.status, price: l.price, maxGuests: l.maxGuests,
        cover: l.images?.[0]?.url || null,
        units: l.units.map((u) => ({
          id: u.id, name: u.name, kind: u.kind, maxGuests: u.maxGuests, basePrice: u.basePrice, pricingRule: cleanPricingRule(u.pricingRule), bedrooms: u.bedrooms,
          bathrooms: u.bathrooms, amenities: u.amenities || [], status: u.status, cover: u.images?.[0]?.url || l.images?.[0]?.url || null
        }))
      }));
      return res.json({ data });
    } catch (error) { return next(error); }
  });

  // One month of one room (or of a whole place) with its pending and confirmed stays
  app.get('/api/me/owner/calendar', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const { listingId, unitId } = scopeQuery(req);
      if (!listingId && !unitId) return res.status(400).json({ error: 'Choose a room.' });
      const scope = await ownerScope(db, req.user.id, { listingId, unitId });
      if (!scope) return res.status(404).json({ error: 'Not found.' });
      const month = req.query.month || todayInMorocco().slice(0, 7);
      if (!isMonth(month)) return res.status(400).json({ code: 'BAD_RANGE', error: 'Invalid month.' });
      const start = `${month}-01`;
      const end = `${addMonths(month, 1)}-01`;
      const rows = db
        ? await db.booking.findMany({
            where: { listingId: { in: scope.listingIds }, ...(unitId && { unitId }), status: { in: ['PENDING', 'CONFIRMED'] }, checkIn: { lt: utc(end) }, checkOut: { gt: utc(start) } },
            select: { id: true, listingId: true, unitId: true, status: true, checkIn: true, checkOut: true, guests: true, guest: { select: { name: true } } },
            orderBy: { checkIn: 'asc' }
          })
        : store.data.bookings
            .filter((b) => inScope(scope)(b) && ['PENDING', 'CONFIRMED'].includes(b.status) && day(b.checkIn) < end && day(b.checkOut) > start)
            .sort((a, b) => (day(a.checkIn) < day(b.checkIn) ? -1 : 1))
            .map((b) => ({ ...b, guest: { name: store.findUserById(b.guestId)?.name } }));
      return res.json({
        data: {
          month,
          rooms: scope.rooms,
          bookings: rows.map((b) => ({ id: b.id, status: b.status, checkIn: day(b.checkIn), checkOut: day(b.checkOut), guests: b.guests, guestName: b.guest?.name || '', room: roomName(scope, b), unitId: b.unitId }))
        }
      });
    } catch (error) { return next(error); }
  });

  /* ─── Reviews ────────────────────────────────────────────────────────────── */
  const reviewOut = (r, { names = 'first', issue = false } = {}) => ({
    id: r.id,
    bookingId: r.bookingId,
    verified: Boolean(r.bookingId),
    listingId: r.listingId,
    unitId: r.unitId,
    room: r.unit?.name || null,
    rating: r.rating,
    comment: r.comment,
    ownerReply: r.ownerReply,
    repliedAt: r.repliedAt,
    createdAt: r.createdAt,
    name: names === 'full' ? r.guest?.name || '' : firstName(r.guest?.name),
    ...(issue && { hasIssue: r.hasIssue, issueText: r.issueText, hidden: Boolean(r.hiddenAt) })
  });
  const withPeople = (r) => ({
    ...r,
    guest: store.findUserById(r.guestId),
    unit: r.unitId ? store.data.units.find((u) => u.id === r.unitId) || null : null,
    listing: store.data.listings.find((l) => l.id === r.listingId) || null,
    booking: r.bookingId ? store.findBooking(r.bookingId) : null
  });
  const REVIEW_INCLUDE = { guest: { select: { name: true, email: true } }, unit: { select: { name: true } }, listing: { select: { id: true, title: true, i18n: true } }, booking: { select: { checkIn: true, checkOut: true } } };

  // Public: reviews the team has not hidden. The average shows from 3 reviews.
  app.get('/api/listings/:id/reviews', async (req, res, next) => {
    try {
      const db = await getPrisma();
      const id = Number(req.params.id);
      const listing = db
        ? await db.listing.findFirst({ where: { id, status: 'PUBLISHED', purpose: 'STAY' }, select: { id: true } })
        : store.data.listings.find((l) => l.id === id && l.status === 'PUBLISHED' && l.purpose === 'STAY');
      if (!listing) return res.status(404).json({ error: 'Stay not found.' });
      const rows = db
        ? await db.review.findMany({ where: { listingId: id, hiddenAt: null }, include: { guest: { select: { name: true } }, unit: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 100 })
        : store.data.reviews.filter((r) => r.listingId === id && !r.hiddenAt).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(withPeople);
      const count = rows.length;
      const average = count >= 3 ? round(rows.reduce((s, r) => s + r.rating, 0) / count, 2) : null;
      return res.json({ data: rows.map((r) => reviewOut(r)), meta: { count, average } });
    } catch (error) { return next(error); }
  });

  // The owner reads every review of their places, problems included
  app.get('/api/me/owner/reviews', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const scope = await ownerScope(db, req.user.id, scopeQuery(req));
      if (!scope) return res.status(404).json({ error: 'Not found.' });
      const rows = !scope.listingIds.length ? [] : db
        ? await db.review.findMany({ where: { listingId: { in: scope.listingIds }, ...(scope.unitId && { unitId: scope.unitId }) }, include: REVIEW_INCLUDE, orderBy: { createdAt: 'desc' } })
        : store.data.reviews.filter(inScope(scope)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(withPeople);
      return res.json({ data: rows.map((r) => ({ ...reviewOut(r, { names: 'full', issue: true }), listingTitle: r.listing?.title || '', listingI18n: r.listing?.i18n || null, checkIn: r.booking && day(r.booking.checkIn), checkOut: r.booking && day(r.booking.checkOut) })) });
    } catch (error) { return next(error); }
  });

  // The owner answers a review once; the answer shows under it on the site
  app.post('/api/reviews/:id/reply', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const id = Number(req.params.id);
      const review = db
        ? await db.review.findFirst({ where: { id, listing: { sellerId: req.user.id } } })
        : store.data.reviews.find((r) => r.id === id && store.data.listings.find((l) => l.id === r.listingId)?.sellerId === req.user.id);
      if (!review) return res.status(404).json({ error: 'Not found.' });
      const reply = text(req.body?.reply, 1000);
      if (!reply) return res.status(400).json({ code: 'REPLY_REQUIRED', error: 'Write an answer.' });
      if (review.ownerReply) return res.status(409).json({ code: 'ALREADY_REPLIED', error: 'You already answered this review.' });
      const changes = { ownerReply: reply, repliedAt: new Date() };
      const saved = db
        ? await db.review.update({ where: { id }, data: changes })
        : store.updateReview(id, { ...changes, repliedAt: changes.repliedAt.toISOString() });
      return res.json({ data: { id: saved.id, ownerReply: saved.ownerReply, repliedAt: saved.repliedAt } });
    } catch (error) { return next(error); }
  });

  // The owner has checked the room after the guest left
  app.patch('/api/bookings/:id/inspection-dismiss', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const id = Number(req.params.id);
      const booking = db
        ? await db.booking.findFirst({ where: { id, listing: { sellerId: req.user.id } } })
        : store.findOwnedBooking(id, req.user.id);
      if (!booking) return res.status(404).json({ error: 'Not found.' });
      if (booking.status !== 'CONFIRMED' || day(booking.checkOut) > todayInMorocco()) {
        return res.status(400).json({ code: 'NOT_DUE', error: 'The guest has not left yet.' });
      }
      const at = new Date();
      if (db) await db.booking.update({ where: { id }, data: { inspectionDismissedAt: at } });
      else store.updateBooking(id, { inspectionDismissedAt: at.toISOString() });
      return res.json({ data: { id, inspectionDismissedAt: at } });
    } catch (error) { return next(error); }
  });

  /* ─── The guest's own stays, and their review ──────────────────────────── */
  app.get('/api/me/bookings', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const today = todayInMorocco();
      const rows = db
        ? await db.booking.findMany({
            where: { guestId: req.user.id },
            include: {
              listing: { select: { id: true, title: true, i18n: true, city: true, images: { where: { unitId: null }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 } } },
              unit: { select: { id: true, name: true } },
              review: true
            },
            orderBy: { checkIn: 'desc' }
          })
        : store.data.bookings
            .filter((b) => b.guestId === req.user.id)
            .sort((a, b) => (day(a.checkIn) < day(b.checkIn) ? 1 : -1))
            .map((b) => {
              const l = store.data.listings.find((x) => x.id === b.listingId);
              return {
                ...b,
                listing: l ? { id: l.id, title: l.title, i18n: l.i18n || null, city: l.city, images: (l.images || []).filter((i) => !i.unitId).slice(0, 1) } : null,
                unit: b.unitId ? store.data.units.find((u) => u.id === b.unitId) || null : null,
                review: store.data.reviews.find((r) => r.bookingId === b.id) || null
              };
            });
      return res.json({
        data: rows.map((b) => ({
          id: b.id, status: b.status, checkIn: day(b.checkIn), checkOut: day(b.checkOut), guests: b.guests, total: b.total,
          listing: b.listing, unit: b.unit ? { id: b.unit.id, name: b.unit.name } : null,
          review: b.review ? { id: b.review.id, rating: b.review.rating, comment: b.review.comment, ownerReply: b.review.ownerReply } : null,
          canReview: b.status === 'CONFIRMED' && day(b.checkOut) <= today && !b.review
        }))
      });
    } catch (error) { return next(error); }
  });

  app.post('/api/bookings/:id/review', requireAuth, (req, res, next) => reviewBooking(req, res, next, Number(req.params.id)));

  /** A review of a stay the writer really had: one per confirmed, finished booking (verified) */
  async function reviewBooking(req, res, next, id) {
    try {
      const db = await getPrisma();
      const booking = db
        ? await db.booking.findFirst({ where: { id, guestId: req.user.id }, include: { review: { select: { id: true } }, listing: { select: { title: true } }, unit: { select: { name: true } } } })
        : (() => {
            const b = store.findBooking(id);
            return b && b.guestId === req.user.id ? { ...b, review: store.data.reviews.find((r) => r.bookingId === id) || null } : null;
          })();
      if (!booking) return res.status(404).json({ error: 'Not found.' });
      if (booking.status !== 'CONFIRMED' || day(booking.checkOut) > todayInMorocco()) {
        return res.status(403).json({ code: 'NOT_FINISHED', error: 'You can review a confirmed stay once it is over.' });
      }
      if (booking.review) return res.status(409).json({ code: 'ALREADY_REVIEWED', error: 'You already reviewed this stay.' });
      const rating = Number(req.body?.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ code: 'BAD_RATING', error: 'Choose from 1 to 5 stars.' });
      const hasIssue = req.body?.hasIssue === true;
      const issueText = hasIssue ? text(req.body?.issueText, 1000) : null;
      if (hasIssue && !issueText) return res.status(400).json({ code: 'ISSUE_TEXT_REQUIRED', error: 'Describe the problem.' });
      const data = { bookingId: id, listingId: booking.listingId, unitId: booking.unitId ?? null, guestId: req.user.id, rating, comment: text(req.body?.comment, 1000), hasIssue, issueText };

      let review;
      try {
        review = db ? await db.review.create({ data }) : store.createReview(data);
      } catch (err) {
        if (err?.code === 'P2002') return res.status(409).json({ code: 'ALREADY_REVIEWED', error: 'You already reviewed this stay.' });
        throw err;
      }
      if (hasIssue) {
        const listing = db ? booking.listing : store.data.listings.find((l) => l.id === booking.listingId);
        const unit = db ? booking.unit : store.data.units.find((u) => u.id === booking.unitId);
        await notifyTeam({
          subject: `Problème signalé : ${listing?.title || ''}${unit ? ` · ${unit.name}` : ''}`,
          replyTo: req.user.email,
          rows: [['Problème', issueText], ['Note', `${rating} / 5`], ['Avis', data.comment], ['Séjour', `${day(booking.checkIn)} → ${day(booking.checkOut)}`], ['Client', req.user.name], ['E-mail', req.user.email]]
        }).catch(() => {});
      }
      return res.status(201).json({ data: { id: review.id, rating, comment: data.comment, hasIssue, verified: true } });
    } catch (error) { return next(error); }
  }

  /**
   * A review from the stay's page. Anyone signed in may write one per place; when the writer has a
   * confirmed, finished stay there that has no review yet, it is attached to it and shows as verified.
   */
  app.post('/api/listings/:id/reviews', requireAuth, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const listingId = Number(req.params.id);
      const listing = db
        ? await db.listing.findFirst({ where: { id: listingId, status: 'PUBLISHED', purpose: 'STAY' }, select: { id: true, title: true, sellerId: true } })
        : store.data.listings.find((l) => l.id === listingId && l.status === 'PUBLISHED' && l.purpose === 'STAY');
      if (!listing) return res.status(404).json({ error: 'Stay not found.' });
      if (listing.sellerId === req.user.id || req.user.role === 'ADMIN') {
        return res.status(403).json({ code: 'OWN_PLACE', error: 'You cannot review your own place.' });
      }
      const today = todayInMorocco();
      const stays = db
        ? await db.booking.findMany({ where: { listingId, guestId: req.user.id, status: 'CONFIRMED', checkOut: { lte: utc(today) }, review: null }, orderBy: { checkOut: 'desc' }, take: 1, select: { id: true } })
        : store.data.bookings.filter((b) => b.listingId === listingId && b.guestId === req.user.id && b.status === 'CONFIRMED' && day(b.checkOut) <= today && !store.data.reviews.some((r) => r.bookingId === b.id))
          .sort((a, b) => new Date(b.checkOut) - new Date(a.checkOut));
      if (stays.length) return reviewBooking(req, res, next, stays[0].id);

      const already = db
        ? await db.review.count({ where: { listingId, guestId: req.user.id } })
        : store.data.reviews.filter((r) => r.listingId === listingId && r.guestId === req.user.id).length;
      if (already) return res.status(409).json({ code: 'ALREADY_REVIEWED', error: 'You already reviewed this place.' });
      const rating = Number(req.body?.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ code: 'BAD_RATING', error: 'Choose from 1 to 5 stars.' });
      const comment = text(req.body?.comment, 1000);
      if (!comment || comment.length < 10) return res.status(400).json({ code: 'COMMENT_REQUIRED', error: 'Write a few words (10 characters or more).' });
      const data = { bookingId: null, listingId, unitId: null, guestId: req.user.id, rating, comment, hasIssue: false, issueText: null };
      const review = db ? await db.review.create({ data }) : store.createReview(data);
      return res.status(201).json({ data: { id: review.id, rating, comment, hasIssue: false, verified: false } });
    } catch (error) { return next(error); }
  });

  /* ─── Team: every owner, their hotels and this month's numbers ──────────── */
  app.get('/api/admin/owners', requireAdmin, async (_req, res, next) => {
    try {
      const db = await getPrisma();
      const p = periodOf({});
      const listings = db
        ? await db.listing.findMany({
            where: { purpose: 'STAY' },
            select: { id: true, title: true, status: true, seller: { select: { id: true, name: true, email: true, phone: true, role: true } }, _count: { select: { units: true } } },
            orderBy: { createdAt: 'asc' }
          })
        : store.data.listings.filter((l) => l.purpose === 'STAY').map((l) => {
            const u = store.findUserById(l.sellerId);
            return { id: l.id, title: l.title, status: l.status, seller: u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role }, _count: { units: store.data.units.filter((x) => x.listingId === l.id).length } };
          });
      const ids = listings.map((l) => l.id);
      const month = { gte: utc(p.monthStart), lt: utc(p.nextMonthStart) };
      const [revenue, pending, reviews, problems] = db
        ? await Promise.all([
            db.booking.groupBy({ by: ['listingId'], where: { listingId: { in: ids }, status: 'CONFIRMED', checkIn: month }, _sum: { total: true } }),
            db.booking.groupBy({ by: ['listingId'], where: { listingId: { in: ids }, status: 'PENDING', checkOut: { gt: utc(p.today) } }, _count: { _all: true } }),
            db.review.groupBy({ by: ['listingId'], where: { listingId: { in: ids }, hiddenAt: null }, _count: { _all: true }, _avg: { rating: true } }),
            db.review.groupBy({ by: ['listingId'], where: { listingId: { in: ids }, hasIssue: true, ownerReply: null }, _count: { _all: true } })
          ])
        : (() => {
            const per = (fn) => ids.map((listingId) => ({ listingId, ...fn(listingId) }));
            const bookings = store.data.bookings;
            const shown = (id) => store.data.reviews.filter((r) => r.listingId === id && !r.hiddenAt);
            return [
              per((id) => ({ _sum: { total: bookings.filter((b) => b.listingId === id && b.status === 'CONFIRMED' && day(b.checkIn) >= p.monthStart && day(b.checkIn) < p.nextMonthStart).reduce((s, b) => s + (Number(b.total) || 0), 0) } })),
              per((id) => ({ _count: { _all: bookings.filter((b) => b.listingId === id && b.status === 'PENDING' && day(b.checkOut) > p.today).length } })),
              per((id) => ({ _count: { _all: shown(id).length }, _avg: { rating: shown(id).length ? shown(id).reduce((s, r) => s + r.rating, 0) / shown(id).length : null } })),
              per((id) => ({ _count: { _all: store.data.reviews.filter((r) => r.listingId === id && r.hasIssue && !r.ownerReply).length } }))
            ];
          })();
      const pick = (rows, id) => rows.find((r) => r.listingId === id);
      const owners = new Map();
      for (const l of listings) {
        const seller = l.seller || { id: 0, name: '—', email: '', role: 'ADMIN' };
        if (!owners.has(seller.id)) owners.set(seller.id, { ...seller, team: seller.role === 'ADMIN', places: [] });
        const rv = pick(reviews, l.id);
        owners.get(seller.id).places.push({
          id: l.id, title: l.title, status: l.status, rooms: l._count.units,
          revenueThisMonth: pick(revenue, l.id)?._sum.total || 0,
          pending: pick(pending, l.id)?._count._all || 0,
          reviewCount: rv?._count._all || 0,
          reviewAvg: rv?._count._all ? round(rv._avg.rating, 2) : null,
          openProblems: pick(problems, l.id)?._count._all || 0
        });
      }
      const data = [...owners.values()].map((o) => ({
        ...o,
        revenueThisMonth: o.places.reduce((s, x) => s + x.revenueThisMonth, 0),
        pending: o.places.reduce((s, x) => s + x.pending, 0),
        openProblems: o.places.reduce((s, x) => s + x.openProblems, 0)
      })).sort((a, b) => Number(a.team) - Number(b.team) || b.revenueThisMonth - a.revenueThisMonth);
      return res.json({ data, meta: { month: p.monthStart.slice(0, 7) } });
    } catch (error) { return next(error); }
  });

  /* ─── Team: read and hide reviews ───────────────────────────────────────── */
  app.get('/api/admin/reviews', requireAdmin, async (_req, res, next) => {
    try {
      const db = await getPrisma();
      const rows = db
        ? await db.review.findMany({ include: REVIEW_INCLUDE, orderBy: { createdAt: 'desc' }, take: 500 })
        : [...store.data.reviews].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(withPeople);
      return res.json({ data: rows.map((r) => ({ ...reviewOut(r, { names: 'full', issue: true }), email: r.guest?.email || '', listingTitle: r.listing?.title || '' })) });
    } catch (error) { return next(error); }
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res, next) => {
    try {
      const db = await getPrisma();
      const id = Number(req.params.id);
      const hiddenAt = req.body?.hidden ? new Date() : null;
      const exists = db ? await db.review.findUnique({ where: { id }, select: { id: true } }) : store.data.reviews.find((r) => r.id === id);
      if (!exists) return res.status(404).json({ error: 'Avis introuvable.' });
      if (db) await db.review.update({ where: { id }, data: { hiddenAt } });
      else store.updateReview(id, { hiddenAt: hiddenAt && hiddenAt.toISOString() });
      return res.json({ data: { id, hidden: Boolean(hiddenAt) } });
    } catch (error) { return next(error); }
  });
}
