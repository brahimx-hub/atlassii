import crypto from 'node:crypto';
import { cleanPhone } from '../shared/phone.js';

/**
 * A 6-digit code on WhatsApp shows that people really have the number they give.
 * It is the first step of sign-up. Older accounts, and new numbers, are asked when they book.
 * It starts working once WHATSAPP_TOKEN and WHATSAPP_PHONE_ID are set; without them sign-up and bookings work as before.
 */
const MINUTE = 60000;
const DAY = 24 * 60 * MINUTE;
export const CODE_LIFE = 10 * MINUTE;
export const RESEND_AFTER = MINUTE;
const TRIES = 5;
const PER_PERSON = 5; // codes a day for one account, and for one number
const PER_ADDRESS = 20; // people behind one mobile network can share an address
const PER_SITE = 150; // codes a day in all: each one is paid
const OUTAGE = 30 * MINUTE;
const PROOF_LIFE = 2 * 60 * MINUTE; // time to finish signing up after the code

const env = (key) => (process.env[key] || '').trim();
export const phoneCodesOn = () => Boolean(env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_ID'));

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const hashOf = (row, phone, code) => sha(`${row.userId ?? row.ticket}:${phone}:${code}`);
const ticketHash = (raw) => (typeof raw === 'string' && /^[a-f0-9]{64}$/.test(raw) ? sha(raw) : null);
const abroad = (phone) => (phone.startsWith('0') ? `212${phone.slice(1)}` : phone.slice(1));

// Meta's answers that are about the guest's number, not about our account
const NUMBER_ERRORS = new Set([131021, 131026, 131030, 131045, 131052]);

/** 'sent', 'number' when WhatsApp refuses this number, 'down' when the service itself does not work */
async function sendCode(phone, code, lang) {
  const parameters = [{ type: 'text', text: code }];
  try {
    const res = await fetch(`https://graph.facebook.com/${env('WHATSAPP_API_VERSION') || 'v27.0'}/${env('WHATSAPP_PHONE_ID')}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('WHATSAPP_TOKEN')}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: abroad(phone),
        type: 'template',
        template: {
          name: env('WHATSAPP_TEMPLATE') || 'code_atlassi',
          language: { code: lang },
          components: [{ type: 'body', parameters }, { type: 'button', sub_type: 'url', index: '0', parameters }],
        },
      }),
    });
    if (res.ok) return 'sent';
    const { error = {} } = await res.json().catch(() => ({}));
    console.error('WhatsApp code not sent:', res.status, error.code, error.message);
    return NUMBER_ERRORS.has(error.code) ? 'number' : 'down';
  } catch (err) {
    console.error('WhatsApp code not sent:', err.message);
    return 'down';
  }
}

/** The same few questions, asked to the database or to the local test store */
function codesIn(db, store) {
  if (db) {
    return {
      last: (where) => db.phoneCode.findFirst({ where, orderBy: { id: 'desc' } }),
      count: (where, since) => db.phoneCode.count({ where: { ...where, createdAt: { gte: since } } }),
      add: (data) => db.phoneCode.create({ data }),
      set: (id, data) => db.phoneCode.update({ where: { id }, data }),
      // Counted in one step, so many guesses at the same moment cannot pass the limit
      tryOnce: async (id) => (await db.phoneCode.updateMany({ where: { id, tries: { lt: TRIES } }, data: { tries: { increment: 1 } } })).count === 1,
    };
  }
  const rows = (store.data.phoneCodes ||= []);
  const fits = (where) => (row) => Object.entries(where).every(([k, v]) => row[k] === v);
  return {
    last: async (where) => rows.filter(fits(where)).at(-1) || null,
    count: async (where, since) => rows.filter(fits(where)).filter((r) => r.createdAt >= since).length,
    add: async (data) => { const row = { id: rows.length + 1, userId: null, ticket: null, source: null, tries: 0, verifiedAt: null, failedAt: null, createdAt: new Date(), ...data }; rows.push(row); return row; },
    set: async (id, data) => Object.assign(rows.find((r) => r.id === id), data),
    tryOnce: async (id) => { const row = rows.find((r) => r.id === id); if (row.tries >= TRIES) return false; row.tries += 1; return true; },
  };
}

/**
 * Whether a booking with this number may be sent: 'off', 'verified', 'down' (WhatsApp did not work
 * a moment ago, so the guest is let through and the team is told), or 'needed'.
 */
export async function phoneState(db, store, user, phone) {
  if (!phoneCodesOn()) return 'off';
  const last = await codesIn(db, store).last({ userId: user.id, phone });
  if (user.phoneVerifiedAt && cleanPhone(user.phone) === phone && last?.verifiedAt) return 'verified';
  if (last?.failedAt && Date.now() - new Date(last.failedAt).getTime() < OUTAGE) return 'down';
  return 'needed';
}

/** What a browser proved before its account existed: { state: 'verified' | 'down' | 'needed', id } */
export async function signupProof(db, store, phone, rawTicket) {
  const ticket = ticketHash(rawTicket);
  const row = phone && ticket && await codesIn(db, store).last({ ticket, phone });
  const fresh = (date, life) => date && Date.now() - new Date(date).getTime() < life;
  if (row && row.userId === null) {
    if (fresh(row.verifiedAt, PROOF_LIFE)) return { state: 'verified', id: row.id };
    if (fresh(row.failedAt, OUTAGE)) return { state: 'down', id: row.id };
  }
  return { state: 'needed' };
}

/** Someone else's finished account with this number confirmed */
const ownerOf = async (db, store, phone, notId = 0) => (db
  ? db.user.findFirst({ where: { phone, id: { not: notId }, phoneVerifiedAt: { not: null }, emailVerifiedAt: { not: null } } })
  : store.data.users.find((u) => u.phone === phone && u.id !== notId && u.phoneVerifiedAt && u.emailVerifiedAt) || null);

/** Gives a proven number to an account. Whoever read the code has it: an older account that only wrote it down lets it go. */
export async function claimPhone(db, store, userId, phone, codeId) {
  const now = new Date();
  if (db) {
    const [, user] = await db.$transaction([
      db.user.updateMany({ where: { phone, id: { not: userId } }, data: { phone: null, phoneVerifiedAt: null } }),
      db.user.update({ where: { id: userId }, data: { phone, phoneVerifiedAt: now } }),
      db.phoneCode.update({ where: { id: codeId }, data: { userId, verifiedAt: now } }),
    ]);
    return user;
  }
  for (const u of store.data.users) if (u.phone === phone && u.id !== userId) store.updateUser(u.id, { phone: null, phoneVerifiedAt: null });
  await codesIn(db, store).set(codeId, { userId, verifiedAt: now });
  return store.updateUser(userId, { phone, phoneVerifiedAt: now.toISOString() });
}

export function registerPhoneCodeRoutes(app, { getPrisma, store, signedInUser, notifyTeam }) {
  app.post('/api/auth/phone-code', async (req, res, next) => {
    try {
      if (!phoneCodesOn()) return res.status(404).json({ code: 'CODE_OFF', error: 'Phone codes are not in use.' });
      const phone = cleanPhone(req.body?.phone);
      if (!phone) return res.status(400).json({ code: 'PHONE_BAD', error: 'Enter a valid phone number.' });
      const db = await getPrisma();
      const codes = codesIn(db, store);
      const user = await signedInUser(req);
      // Nobody signed in: the browser keeps a secret that ties the code to the account it will create
      const rawTicket = user ? undefined : (ticketHash(req.body?.ticket) ? req.body.ticket : crypto.randomBytes(32).toString('hex'));
      const who = user ? { userId: user.id } : { ticket: ticketHash(rawTicket) };
      const source = user ? null : sha(`address:${req.ip}`);
      const answer = (data) => res.json({ data: { ...data, ticket: rawTicket } });

      const now = Date.now();
      const last = await codes.last({ ...who, phone });
      if (last && !last.verifiedAt && last.tries < TRIES) {
        const wait = Math.max(0, Math.ceil((RESEND_AFTER - (now - new Date(last.createdAt).getTime())) / 1000));
        if (last.failedAt && wait) return answer({ sent: false });
        // The code already sent still works, for example when the page reopens after a look at WhatsApp
        if (!last.failedAt && new Date(last.expiresAt).getTime() > now && (wait || !req.body?.again)) return answer({ sent: true, wait });
      }
      const since = new Date(now - DAY);
      const [mine, theirs, all] = await Promise.all([codes.count(user ? who : { source }, since), codes.count({ phone }, since), codes.count({}, since)]);
      if (mine >= (user ? PER_PERSON : PER_ADDRESS) || theirs >= PER_PERSON || all >= PER_SITE) {
        return res.status(429).json({ code: 'CODE_LIMIT', error: 'Too many codes today. Try tomorrow or call us.' });
      }
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
      const row = await codes.add({ ...who, source, phone, codeHash: hashOf(who, phone, code), expiresAt: new Date(now + CODE_LIFE) });
      const result = await sendCode(phone, code, req.body?.lang === 'ar' ? 'ar' : 'fr');
      if (result === 'number') {
        await codes.set(row.id, { expiresAt: new Date(now) });
        return res.status(400).json({ code: 'NOT_ON_WHATSAPP', error: 'WhatsApp cannot reach this number.' });
      }
      if (result === 'down') {
        await codes.set(row.id, { failedAt: new Date() });
        await notifyTeam({ subject: 'Les codes WhatsApp ne partent plus', rows: [['À savoir', 'Les clients peuvent s’inscrire et réserver sans code pour le moment. Vérifiez votre compte WhatsApp chez Meta : moyen de paiement, modèle de message et clé d’accès.']] });
        return answer({ sent: false });
      }
      return answer({ sent: true, wait: RESEND_AFTER / 1000 });
    } catch (error) { return next(error); }
  });

  app.post('/api/auth/phone-code/check', async (req, res, next) => {
    try {
      const phone = cleanPhone(req.body?.phone);
      const code = String(req.body?.code ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/\s/g, '');
      const db = await getPrisma();
      const codes = codesIn(db, store);
      const user = await signedInUser(req);
      const ticket = ticketHash(req.body?.ticket);
      if (!user && !ticket) return res.status(400).json({ code: 'CODE_OLD', error: 'This code is no longer valid. Ask for a new one.' });
      const who = user ? { userId: user.id } : { ticket };
      const row = phone && await codes.last({ ...who, phone });
      if (!row || row.verifiedAt || row.failedAt || new Date(row.expiresAt) < new Date()) {
        return res.status(400).json({ code: 'CODE_OLD', error: 'This code is no longer valid. Ask for a new one.' });
      }
      if (!(await codes.tryOnce(row.id))) return res.status(429).json({ code: 'CODE_TRIES', error: 'Too many tries. Ask for a new code.' });
      if (hashOf(who, phone, code) !== row.codeHash) return res.status(400).json({ code: 'CODE_WRONG', error: 'This is not the right code.' });

      if (user) await claimPhone(db, store, user.id, phone, row.id);
      else if (await ownerOf(db, store, phone)) {
        // Said only to someone who holds the number
        return res.status(409).json({ code: 'PHONE_HAS_ACCOUNT', error: 'This number already has an account. Sign in.' });
      } else await codes.set(row.id, { verifiedAt: new Date() });
      return res.json({ data: { verified: true, phone } });
    } catch (error) { return next(error); }
  });
}
