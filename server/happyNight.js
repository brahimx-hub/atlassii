// "Happy Night": a residence decorates the apartment for an engagement, a birthday…
// The guest leaves what they want and their budget; the team calls to agree on it. No account is needed.
import crypto from 'node:crypto';
import { cleanPhone } from '../shared/phone.js';
import { HAPPY_EVENTS, HAPPY_STATUS } from '../shared/happyNight.js';
import { todayInMorocco } from './owner.js';

const DAY = 24 * 60 * 60 * 1000;
const PER_ADDRESS = 8; // requests a day; people behind one mobile network can share an address
const PER_PHONE = 3;
const EVENT_FR = { PROPOSAL: 'Demande en mariage', ENGAGEMENT: 'Fiançailles', BIRTHDAY: 'Anniversaire', ANNIVERSARY: 'Anniversaire de mariage', HONEYMOON: 'Lune de miel', OTHER: 'Autre' };
const text = (value, max) => String(value ?? '').trim().slice(0, max);
const whole = (value, max) => {
  const n = Number(String(value ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/\s/g, ''));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};

export function registerHappyNight(app, { getPrisma, store, requireAdmin, notifyTeam }) {
  const table = (db) => (db ? db.happyNight : store.table('happyNight'));
  const route = (handler) => async (req, res, next) => {
    try { return await handler(req, res, await getPrisma()); } catch (error) { return next(error); }
  };

  app.post('/api/listings/:id/happy-night', route(async (req, res, db) => {
    const id = Number(req.params.id);
    const listing = db ? await db.listing.findFirst({ where: { id, status: 'PUBLISHED' } }) : store.getListingById(id);
    if (!listing?.happyNight) return res.status(404).json({ code: 'HAPPY_OFF', error: 'This service is not available here.' });

    const body = req.body || {};
    const bad = (code) => res.status(400).json({ code, error: 'Please check the form.' });
    const name = text(body.name, 80);
    if (name.length < 2) return bad('NAME');
    const phone = cleanPhone(body.phone);
    if (!phone) return bad('PHONE');
    if (!HAPPY_EVENTS.includes(body.event)) return bad('EVENT');
    const date = text(body.date, 10);
    const when = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!when || Number.isNaN(+when) || when.toISOString().slice(0, 10) !== date || date < todayInMorocco() || +when > Date.now() + 550 * DAY) return bad('DATE');
    const guests = whole(body.guests, 50);
    if (!guests) return bad('GUESTS');
    const budget = whole(body.budget, 1000000);
    if (!budget) return bad('BUDGET');
    const message = text(body.message, 1000) || null;

    const source = crypto.createHash('sha256').update(`address:${req.ip}`).digest('hex');
    const since = Date.now() - DAY;
    const recent = (rows) => rows.filter((r) => +new Date(r.createdAt) >= since);
    const [byAddress, byPhone] = await Promise.all([table(db).findMany({ where: { source } }), table(db).findMany({ where: { phone } })]);
    const sameDay = recent(byPhone);
    // Sent twice by mistake: one request is enough
    if (sameDay.some((r) => r.listingId === id && r.event === body.event && +new Date(r.eventDate) === +when && r.budget === budget && r.message === message)) return res.status(201).json({ data: { sent: true } });
    if (recent(byAddress).length >= PER_ADDRESS || sameDay.length >= PER_PHONE) return res.status(429).json({ code: 'LIMIT', error: 'Too many requests today. Call us.' });

    const lang = body.lang === 'ar' ? 'ar' : 'fr';
    await table(db).create({ data: { listingId: id, name, phone, event: body.event, eventDate: when, guests, budget, message, lang, source, status: 'NEW', createdAt: new Date() } });
    await notifyTeam({
      subject: `Happy Night : ${EVENT_FR[body.event]}, ${listing.title}`,
      rows: [['À faire', 'Appelez le client pour confirmer la décoration et le prix.'], ['Client', name], ['Téléphone', phone], ['Événement', EVENT_FR[body.event]], ['Date', date.split('-').reverse().join('/')], ['Personnes', guests], ['Budget', `${budget} MAD`], ['Ce qu’il souhaite', message], ['Langue', lang === 'ar' ? 'Arabe' : 'Français']]
    });
    return res.status(201).json({ data: { sent: true } });
  }));

  app.get('/api/admin/happy-nights', requireAdmin, route(async (_req, res, db) => {
    const rows = await table(db).findMany({ where: {} });
    const ids = [...new Set(rows.map((r) => r.listingId))];
    const places = db ? await db.listing.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } }) : ids.map((id) => store.getListingById(id)).filter(Boolean);
    const data = rows.sort((a, b) => b.id - a.id).map(({ source, ...r }) => ({ ...r, place: places.find((p) => p.id === r.listingId)?.title || '' }));
    return res.json({ data });
  }));

  app.patch('/api/admin/happy-nights/:id', requireAdmin, route(async (req, res, db) => {
    const status = req.body?.status;
    if (!HAPPY_STATUS.includes(status)) return res.status(400).json({ error: 'Statut inconnu.' });
    const { count } = await table(db).updateMany({ where: { id: Number(req.params.id) }, data: { status } });
    return count ? res.json({ data: { status } }) : res.status(404).json({ error: 'Demande introuvable.' });
  }));
}
