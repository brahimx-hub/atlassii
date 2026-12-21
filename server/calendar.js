// The calendar of every apartment on one page: nights closed by hand or taken on another booking site,
// prices for single days (team only), and the calendars shared with those other sites (iCalendar links).
import crypto from 'node:crypto';
import { cleanPricingRule } from '../shared/stayPrice.js';
import { todayInMorocco } from './owner.js';

const DAY = 86400000;
const MINUTE = 60000;
const AHEAD = 400; // days kept in the calendar after today
const BEHIND = 62;
const MAX_FEEDS = 5; // per apartment
const MAX_BYTES = 2_000_000;

const day = (value) => new Date(value).toISOString().slice(0, 10);
const utc = (dayString) => new Date(`${dayString}T00:00:00Z`);
const addDays = (dayString, n) => day(utc(dayString).getTime() + n * DAY);
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v)) && day(utc(v)) === v;
const daysOf = (from, to) => { const out = []; for (let d = from; d < to; d = addDays(d, 1)) out.push(d); return out; };

/** Days become stays: [{ checkIn, checkOut }] */
export function daysToStays(days) {
  const out = [];
  for (const d of [...new Set(days)].sort()) {
    const last = out[out.length - 1];
    if (last?.checkOut === d) last.checkOut = addDays(d, 1);
    else out.push({ checkIn: d, checkOut: addDays(d, 1) });
  }
  return out;
}

/* ─── Reading another site's calendar ──────────────────────────────────────── */

// Only booking sites and calendars we know: the server never opens an address made up by a visitor
const FEED_HOSTS = [
  /(^|\.)airbnb\.(com|[a-z]{2}|com?\.[a-z]{2})$/, /(^|\.)booking\.com$/, /(^|\.)agoda\.(com|net)$/, /(^|\.)vrbo\.com$/,
  /(^|\.)expedia\.com$/, /(^|\.)tripadvisor\.com$/, /^calendar\.google\.com$/, /^outlook\.(live|office365)\.com$/
];

export function feedUrl(value) {
  try {
    const url = new URL(String(value || '').trim().replace(/^webcal:/i, 'https:'));
    const known = url.protocol === 'https:' && !url.port && !url.username && FEED_HOSTS.some((h) => h.test(url.hostname));
    return known && url.href.length <= 1000 ? url.href : null;
  } catch { return null; }
}

const icsDay = (value) => {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z?))?/.exec(value || '');
  const plain = m && `${m[1]}-${m[2]}-${m[3]}`;
  if (!isDay(plain)) return null;
  // A time in UTC is read on Morocco's clock
  return m[6] === 'Z' ? new Date(`${plain}T${m[4]}:${m[5]}:00Z`).toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' }) : plain;
};

/** The nights taken in an iCalendar file, from `from` until `to` (excluded) */
export function readCalendar(text, from, to) {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('NOT_A_CALENDAR');
  const nights = new Set();
  let event = null;
  for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (/^BEGIN:VEVENT/i.test(line)) event = {};
    else if (/^END:VEVENT/i.test(line)) {
      const start = icsDay(event?.DTSTART);
      if (start && !/CANCELLED/i.test(event.STATUS || '')) {
        const end = icsDay(event.DTEND);
        const until = end && end > start ? end : addDays(start, 1);
        for (const d of daysOf(start > from ? start : from, until < to ? until : to)) nights.add(d);
      }
      event = null;
    } else if (event) {
      const m = /^(DTSTART|DTEND|STATUS)(?:;[^:]*)?:(.*)$/i.exec(line);
      if (m) event[m[1].toUpperCase()] = m[2].trim();
    }
  }
  return [...nights].sort();
}

async function download(address) {
  let url = feedUrl(address);
  for (let hop = 0; url && hop < 4; hop++) {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CalendarSync/1.0)', Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5' } });
    if (res.status >= 300 && res.status < 400) {
      // Every step of a redirect must stay on a site we know
      url = feedUrl(new URL(res.headers.get('location') || '', url).href);
      continue;
    }
    if (!res.ok) throw new Error('UNREACHABLE');
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > MAX_BYTES) throw new Error('NOT_A_CALENDAR');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw new Error('UNREACHABLE');
}

/* ─── The calendar itself ──────────────────────────────────────────────────── */

export function createCalendar({ store }) {
  const table = (db, name) => (db ? db[name] : store.table(name));
  const room = (listingId, unitId) => ({ listingId, unitId: unitId ?? null });

  /** Closed nights between two dates: of one apartment, or of every one when unitId is left out */
  const closedNights = (db, { listingId, unitId, from, to }) => table(db, 'closedNight').findMany({
    where: { ...(listingId && { listingId }), ...(unitId !== undefined && { unitId }), day: { gte: new Date(from), ...(to && { lt: new Date(to) }) } }
  });

  /** { '2026-12-31': 900 } for the days with their own price */
  async function dayPrices(db, listingId, unitId, from, to) {
    const rows = await table(db, 'dayPrice').findMany({ where: { ...room(listingId, unitId), day: { gte: new Date(from), ...(to && { lt: new Date(to) }) } } });
    return Object.fromEntries(rows.map((r) => [day(r.day), r.price]));
  }

  async function syncFeed(db, feed) {
    const feeds = table(db, 'calendarFeed');
    const today = todayInMorocco();
    let nights;
    try {
      nights = readCalendar(await download(feed.url), today, addDays(today, AHEAD));
    } catch (err) {
      // The nights already known stay closed: a site that is down must not reopen them
      const error = err.message === 'NOT_A_CALENDAR' ? 'NOT_A_CALENDAR' : 'UNREACHABLE';
      await feeds.updateMany({ where: { id: feed.id }, data: { triedAt: new Date(), error } });
      return { error };
    }
    const closed = table(db, 'closedNight');
    const steps = [
      () => closed.deleteMany({ where: { feedId: feed.id } }),
      () => closed.createMany({ data: nights.map((d) => ({ ...room(feed.listingId, feed.unitId), day: utc(d), feedId: feed.id })) }),
      () => feeds.updateMany({ where: { id: feed.id }, data: { triedAt: new Date(), syncedAt: new Date(), error: null } })
    ];
    await together(db, steps);
    return { nights: nights.length };
  }

  /** All of these changes or none of them */
  async function together(db, steps) {
    if (db) await db.$transaction(steps.map((run) => run()));
    else for (const run of steps) await run();
  }

  /** Reads the other sites again when the last reading is older than `minutes`. Never fails the request. */
  async function refresh(db, { listingIds, unitId, minutes }) {
    try {
      const feeds = await table(db, 'calendarFeed').findMany({ where: { listingId: { in: listingIds }, ...(unitId !== undefined && { unitId }) } });
      const now = Date.now();
      await Promise.all(feeds.filter((f) => !f.triedAt || now - new Date(f.triedAt) > minutes * MINUTE).map(async (feed) => {
        // Only one visitor at a time reads a calendar
        const { count } = await table(db, 'calendarFeed').updateMany({ where: { id: feed.id, triedAt: feed.triedAt && new Date(feed.triedAt) }, data: { triedAt: new Date() } });
        if (count) await syncFeed(db, feed);
      }));
    } catch (err) {
      console.error('Calendar refresh failed:', err.message);
    }
  }

  // The address of another site's calendar is private: it is never sent back
  const feedOut = (f) => ({ id: f.id, name: f.name, syncedAt: f.syncedAt || null, error: f.error || null });

  /** The apartments of these places with everything their calendar shows */
  async function board(db, where) {
    const today = todayInMorocco();
    const from = `${addDays(today, -BEHIND).slice(0, 7)}-01`;
    const to = addDays(today, AHEAD);
    const places = db
      ? await db.listing.findMany({
          where: { ...where, purpose: 'STAY' },
          select: {
            id: true, title: true, i18n: true, price: true, status: true,
            images: { where: { unitId: null }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { url: true } },
            units: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], include: { images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } } } }
          },
          orderBy: { createdAt: 'asc' }
        })
      : store.data.listings.filter((l) => l.purpose === 'STAY' && (!where.sellerId || l.sellerId === where.sellerId))
          .map((l) => ({ ...l, images: (l.images || []).filter((i) => !i.unitId), units: store.getUnits(l.id) }));
    const listingIds = places.map((p) => p.id);
    await refresh(db, { listingIds, minutes: 10 });
    const inPlaces = { listingId: { in: listingIds } };
    const span = { gte: utc(from), lt: utc(to) };
    const active = ['PENDING', 'CONFIRMED'];
    const [bookings, closed, prices, feeds] = await Promise.all([
      db
        ? db.booking.findMany({ where: { ...inPlaces, status: { in: active }, checkIn: { lt: utc(to) }, checkOut: { gt: utc(from) } }, include: { guest: { select: { name: true, phone: true } } }, orderBy: { checkIn: 'asc' } })
        : store.data.bookings.filter((b) => listingIds.includes(b.listingId) && active.includes(b.status) && day(b.checkOut) > from).map((b) => ({ ...b, guest: store.findUserById(b.guestId) })),
      table(db, 'closedNight').findMany({ where: { ...inPlaces, day: span } }),
      table(db, 'dayPrice').findMany({ where: { ...inPlaces, day: span } }),
      table(db, 'calendarFeed').findMany({ where: inPlaces })
    ]);
    const rooms = places.flatMap((p) => (p.units.length ? p.units : [null]).map((u) => {
      const own = (row) => row.listingId === p.id && (row.unitId ?? null) === (u?.id ?? null);
      const nights = {};
      for (const c of closed.filter(own)) {
        const entry = nights[day(c.day)] ||= {};
        if (c.feedId) entry.feedId = c.feedId;
        else Object.assign(entry, { hand: true, note: c.note || '' });
      }
      return {
        key: u ? `u${u.id}` : `l${p.id}`,
        listingId: p.id,
        unitId: u?.id ?? null,
        name: u?.name || null,
        place: { title: p.title, i18n: p.i18n || null },
        cover: u?.images?.[0]?.url || p.images?.[0]?.url || null,
        active: p.status === 'PUBLISHED' && (!u || u.status === 'ACTIVE'),
        basePrice: (u ? u.basePrice : p.price) || 0,
        pricingRule: u ? cleanPricingRule(u.pricingRule) : null,
        prices: Object.fromEntries(prices.filter(own).map((r) => [day(r.day), r.price])),
        closed: nights,
        feeds: feeds.filter(own).map(feedOut),
        bookings: bookings.filter(own).map((b) => ({
          id: b.id, status: b.status, checkIn: day(b.checkIn), checkOut: day(b.checkOut), guests: b.guests, total: b.total,
          guestName: b.guest?.name || '', phone: b.phone || b.guest?.phone || '', message: b.message || ''
        }))
      };
    }));
    return { today, from, to, rooms };
  }

  /* ─── Routes ───────────────────────────────────────────────────────────────── */
  function register(app, { getPrisma, requireAuth, requireAdmin, ownStay }) {
    const route = (handler) => async (req, res, next) => {
      try { return await handler(req, res, await getPrisma()); } catch (error) { return next(error); }
    };
    /** The same page for the team (any stay) and for an owner (their own stays) */
    const both = (method, path, handler) => {
      app[method](`/api/admin/listings/:id${path}`, requireAdmin, route(handler));
      app[method](`/api/me/owner/listings/:id${path}`, requireAuth, ownStay, route(handler));
    };

    app.get('/api/admin/board', requireAdmin, route(async (_req, res, db) => res.json({ data: await board(db, {}) })));
    app.get('/api/me/owner/board', requireAuth, route(async (req, res, db) => res.json({ data: await board(db, { sellerId: req.user.id }) })));

    /** The apartments named in a request ([null] for a place booked as a whole), or null when one is not in this place */
    async function roomsAsked(db, listingId, ids) {
      const listing = db
        ? await db.listing.findUnique({ where: { id: listingId }, select: { purpose: true, units: { select: { id: true } } } })
        : store.data.listings.filter((l) => l.id === listingId).map((l) => ({ purpose: l.purpose, units: store.getUnits(l.id) }))[0];
      if (listing?.purpose !== 'STAY') return null;
      if (!listing.units.length) return [null];
      const asked = [...new Set((Array.isArray(ids) ? ids : [ids]).map(Number))];
      return asked.length && asked.every((id) => listing.units.some((u) => u.id === id)) ? asked : null;
    }

    // Close or open nights, and (team only) give them a price: { unitIds, from, to, closed, note, price }
    both('post', '/nights', async (req, res, db) => {
      const listingId = Number(req.params.id);
      const body = req.body || {};
      const units = await roomsAsked(db, listingId, body.unitIds);
      if (!units) return res.status(404).json({ error: 'Logement introuvable.' });
      const today = todayInMorocco();
      const { from, to } = body;
      if (!isDay(from) || !isDay(to) || to <= from || from < today || to > addDays(today, AHEAD)) {
        return res.status(400).json({ code: 'BAD_DATES', error: 'Choisissez des dates à partir d’aujourd’hui.' });
      }
      // ownStay has already removed `price` from what an owner sends
      const setsPrice = body.price !== undefined;
      const price = body.price === null ? null : Math.round(Number(body.price));
      if (setsPrice && price !== null && !(price >= 1 && price <= 1000000)) return res.status(400).json({ code: 'BAD_PRICE', error: 'Indiquez un prix en dirhams.' });
      const setsClosed = typeof body.closed === 'boolean';
      if (!setsPrice && !setsClosed) return res.status(400).json({ error: 'Rien à modifier.' });

      const nights = daysOf(from, to);
      const where = { listingId, ...(units[0] === null ? { unitId: null } : { unitId: { in: units } }), day: { gte: utc(from), lt: utc(to) } };
      const steps = [];
      let skipped = 0;
      if (setsPrice) {
        const prices = table(db, 'dayPrice');
        steps.push(() => prices.deleteMany({ where }));
        if (price !== null) steps.push(() => prices.createMany({ data: units.flatMap((unitId) => nights.map((d) => ({ ...room(listingId, unitId), day: utc(d), price }))) }));
      }
      if (setsClosed) {
        const closed = table(db, 'closedNight');
        steps.push(() => closed.deleteMany({ where: { ...where, feedId: null } }));
        if (body.closed) {
          const note = String(body.note || '').trim().slice(0, 80) || null;
          const stays = db
            ? await db.booking.findMany({ where: { listingId, status: 'CONFIRMED', checkIn: { lt: utc(to) }, checkOut: { gt: utc(from) } }, select: { unitId: true, checkIn: true, checkOut: true } })
            : store.getBookings(listingId, ['CONFIRMED']);
          const rows = units.flatMap((unitId) => nights
            .filter((d) => !stays.some((b) => (b.unitId ?? null) === unitId && day(b.checkIn) <= d && d < day(b.checkOut)))
            .map((d) => ({ ...room(listingId, unitId), day: utc(d), note })));
          skipped = units.length * nights.length - rows.length; // nights a guest has already booked
          steps.push(() => closed.createMany({ data: rows }));
        }
      }
      await together(db, steps);
      // Nights taken on another site only open again there
      const elsewhere = setsClosed && !body.closed
        ? (await table(db, 'closedNight').findMany({ where })).filter((n) => n.feedId).length
        : 0;
      return res.json({ data: { skipped, elsewhere } });
    });

    both('get', '/calendars', async (req, res, db) => {
      const listingId = Number(req.params.id);
      const units = await roomsAsked(db, listingId, req.query.unitId);
      if (!units) return res.status(404).json({ error: 'Logement introuvable.' });
      const own = room(listingId, units[0]);
      const shares = table(db, 'calendarShare');
      const share = (await shares.findMany({ where: own }))[0] || await shares.create({ data: { ...own, token: crypto.randomBytes(24).toString('hex') } });
      const feeds = await table(db, 'calendarFeed').findMany({ where: own });
      return res.json({ data: { path: `/api/calendar/${share.token}.ics`, feeds: feeds.map(feedOut) } });
    });

    both('post', '/calendars', async (req, res, db) => {
      const listingId = Number(req.params.id);
      const units = await roomsAsked(db, listingId, req.body?.unitId);
      if (!units) return res.status(404).json({ error: 'Logement introuvable.' });
      const url = feedUrl(req.body?.url);
      if (!url) return res.status(400).json({ code: 'BAD_LINK', error: 'Ce n’est pas un lien de calendrier que nous connaissons.' });
      const own = room(listingId, units[0]);
      const feeds = table(db, 'calendarFeed');
      const existing = await feeds.findMany({ where: { listingId } });
      // The same link on two apartments would close the wrong one
      if (existing.some((f) => f.url === url)) return res.status(409).json({ code: 'LINK_USED', error: 'Ce lien est déjà utilisé pour un logement.' });
      if (existing.filter((f) => (f.unitId ?? null) === own.unitId).length >= MAX_FEEDS) return res.status(409).json({ code: 'TOO_MANY_LINKS', error: 'Cinq liens au plus par logement.' });
      const feed = await feeds.create({ data: { ...own, url, name: String(req.body?.name || '').trim().slice(0, 40), triedAt: new Date() } });
      const result = await syncFeed(db, feed);
      if (result.error) {
        // Kept only when it works, so nobody believes a wrong link protects their dates
        await feeds.deleteMany({ where: { id: feed.id } });
        return res.status(400).json({ code: result.error, error: 'Ce lien ne donne pas de calendrier.' });
      }
      return res.status(201).json({ data: { id: feed.id, nights: result.nights } });
    });

    /** One calendar of this place, or undefined */
    const feedAsked = async (req, db) => (await table(db, 'calendarFeed').findMany({ where: { id: Number(req.params.feedId) || 0, listingId: Number(req.params.id) } }))[0];

    both('post', '/calendars/:feedId/sync', async (req, res, db) => {
      const feed = await feedAsked(req, db);
      if (!feed) return res.status(404).json({ error: 'Calendrier introuvable.' });
      const result = await syncFeed(db, feed);
      if (result.error) return res.status(502).json({ code: result.error, error: 'Ce lien ne donne pas de calendrier.' });
      return res.json({ data: result });
    });

    // Its nights open again with it
    both('delete', '/calendars/:feedId', async (req, res, db) => {
      const feed = await feedAsked(req, db);
      if (!feed) return res.status(404).json({ error: 'Calendrier introuvable.' });
      await together(db, [
        () => table(db, 'closedNight').deleteMany({ where: { feedId: feed.id } }),
        () => table(db, 'calendarFeed').deleteMany({ where: { id: feed.id } })
      ]);
      return res.json({ data: { id: feed.id } });
    });

    // What the other sites read: dates only, never a guest's name. Nights that came from them are left out.
    app.get('/api/calendar/:file', route(async (req, res, db) => {
      const token = /^([0-9a-f]{48})\.ics$/.exec(req.params.file)?.[1];
      const share = token && (await table(db, 'calendarShare').findMany({ where: { token } }))[0];
      if (!share) return res.status(404).json({ error: 'Not found.' });
      const own = room(share.listingId, share.unitId);
      const today = todayInMorocco();
      const [stays, closed] = await Promise.all([
        db
          ? db.booking.findMany({ where: { ...own, status: 'CONFIRMED', checkOut: { gt: utc(today) } }, select: { id: true, checkIn: true, checkOut: true } })
          : store.getBookings(own.listingId, ['CONFIRMED']).filter((b) => (b.unitId ?? null) === own.unitId && day(b.checkOut) > today),
        closedNights(db, { ...own, from: utc(today) })
      ]);
      const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
      const compact = (d) => d.replace(/-/g, '');
      const event = (uid, from, to, summary) => ['BEGIN:VEVENT', `UID:${uid}@atlassii.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(from)}`, `DTEND;VALUE=DATE:${compact(to)}`, `SUMMARY:${summary}`, 'END:VEVENT'];
      const byHand = daysToStays(closed.filter((c) => !c.feedId).map((c) => day(c.day)));
      const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atlassi//Calendar//FR', 'CALSCALE:GREGORIAN',
        ...stays.flatMap((b) => event(`stay-${b.id}`, day(b.checkIn), day(b.checkOut), 'Atlassi - Reserved')),
        ...byHand.flatMap((s) => event(`closed-${own.listingId}-${own.unitId || 0}-${s.checkIn}`, s.checkIn, s.checkOut, 'Atlassi - Closed')),
        'END:VCALENDAR', ''
      ];
      res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.send(lines.join('\r\n'));
    }));
  }

  return { closedNights, dayPrices, refresh, register };
}
