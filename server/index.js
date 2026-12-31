import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import multer from 'multer';
import { store, hashPassword, verifyPassword } from './dataStore.js';
import { domainAcceptsMail, emailEnabled, emailRequired, sendAccountEmail, sendBookingEmail, sendGuestWarning, sendOwnerBookingEmail, notifyTeam } from './email.js';
import { googleClientId, readGoogleToken } from './google.js';
import { previewLink } from './linkPreview.js';
import { registerOwnerRoutes, reviewSummary } from './owner.js';
import { createCalendar, daysToStays } from './calendar.js';
import { createGuests } from './guests.js';
import { registerWeatherRoute } from './weather.js';
import { registerHappyNight } from './happyNight.js';
import { claimPhone, phoneCodesOn, phoneState, registerPhoneCodeRoutes, signupProof } from './phoneCode.js';
import { cleanMediaUrl, parseSocialLink } from '../shared/socialLink.js';
import { cleanPhone } from '../shared/phone.js';
import { cleanPricingRule, needsCall, priceForStay } from '../shared/stayPrice.js';

dotenv.config();

const app = express();
const calendar = createCalendar({ store });
const guests = createGuests({ store });
if (process.env.VERCEL) app.set('trust proxy', 1); // rate limits count each visitor, not Vercel's proxy
const PORT = process.env.PORT || 5000;
const hasDatabase = Boolean(process.env.DATABASE_URL);
let prisma = null;

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@atlassi.ma').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

/** The admin password comes only from ADMIN_PASSWORD. Changing it signs out every admin session. */
async function syncDatabaseAdmin(db) {
  if (!ADMIN_PASSWORD) return;
  const admin = await db.user.findUnique({ where: { email: ADMIN_EMAIL } });
  if (!admin) {
    await db.user.create({
      data: { name: 'Atlassi Admin', email: ADMIN_EMAIL, password: hashPassword(ADMIN_PASSWORD), role: 'ADMIN', emailVerifiedAt: new Date() }
    });
  } else if (admin.role === 'ADMIN' && !verifyPassword(ADMIN_PASSWORD, admin.password)) {
    await db.user.update({ where: { id: admin.id }, data: { password: hashPassword(ADMIN_PASSWORD) } });
    await db.session.deleteMany({ where: { userId: admin.id } });
  }
}

if (ADMIN_PASSWORD && !hasDatabase) {
  const admin = store.data.users.find(u => u.role === 'ADMIN');
  if (admin && (admin.email !== ADMIN_EMAIL || !verifyPassword(ADMIN_PASSWORD, admin.password))) {
    store.updateUser(admin.id, { email: ADMIN_EMAIL, password: hashPassword(ADMIN_PASSWORD) });
    store.deleteUserSessions(admin.id);
  }
}

async function getPrisma() {
  if (!hasDatabase) return null;
  if (prisma) return prisma;
  try {
    const { PrismaClient } = await import('@prisma/client');
    const { PrismaNeon } = await import('@prisma/adapter-neon');
    const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
    const client = new PrismaClient({ adapter });

    try {
      await syncDatabaseAdmin(client);
    } catch (seedErr) {
      console.warn('Admin sync skipped:', seedErr.message);
    }

    prisma = client;
    return prisma;
  } catch (err) {
    console.warn('Prisma initialization skipped:', err.message);
    return null;
  }
}

// Security: Helmet headers
app.use(helmet({
  crossOriginResourcePolicy: false
}));

// CORS Configuration
const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  'http://localhost:5173',
  'http://localhost:3000'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production' || process.env.VERCEL) {
      return callback(null, true);
    }
    return callback(new Error('Blocked by CORS policy'));
  },
  credentials: true
}));

// Rate Limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' }
});

app.use('/api', generalLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/verify-email', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password', authLimiter);
app.use('/api/auth/phone-code', authLimiter);

// Payload size limit — 50mb to accommodate base64 previews
app.use(express.json({ limit: '50mb' }));

const VALID_PROPERTY_TYPES = new Set([
  'APARTMENT', 'HOUSE', 'VILLA', 'STUDIO', 'LAND', 'OFFICE', 'COMMERCIAL', 'RIAD', 'HOTEL', 'ROOM', 'OTHER'
]);

const normalizePropertyType = (raw) => {
  const normalized = String(raw || 'APARTMENT').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const aliases = {
    DUPLEX: 'APARTMENT',
    PENTHOUSE: 'APARTMENT',
    TERRAIN: 'LAND',
    LOCAL: 'COMMERCIAL',
    SHOP: 'COMMERCIAL',
    GUESTHOUSE: 'HOTEL',
    CHAMBRE: 'ROOM'
  };
  const mapped = aliases[normalized] || normalized;
  return VALID_PROPERTY_TYPES.has(mapped) ? mapped : 'OTHER';
};

// Helpers
/** The signed-in person, plus whether they own a stay (the menu then shows their owner space) */
async function userOut(user) {
  const db = await getPrisma();
  const stays = db
    ? await db.listing.count({ where: { sellerId: user.id, purpose: 'STAY' } })
    : store.data.listings.filter((l) => l.sellerId === user.id && l.purpose === 'STAY').length;
  return { ...publicUser(user), ownsStays: stays > 0 };
}

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  phoneVerified: Boolean(user.phoneVerifiedAt),
  role: user.role,
  createdAt: user.createdAt
});

const createSession = async (user) => {
  const db = await getPrisma();
  if (db) {
    try {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
      await db.session.create({
        data: { id: crypto.randomUUID(), tokenHash, userId: user.id, expiresAt }
      });
      return rawToken;
    } catch (err) {
      console.warn('Prisma session creation failed, falling back to dataStore:', err.message);
      return store.createSession(user.id);
    }
  }
  return store.createSession(user.id);
};

const authUser = async (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const rawToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!rawToken) return null;

  const db = await getPrisma();
  if (db) {
    try {
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const session = await db.session.findUnique({
        where: { tokenHash },
        include: { user: true }
      });
      return session && session.expiresAt > new Date() ? session.user : null;
    } catch {
      return store.findUserByToken(rawToken);
    }
  }
  return store.findUserByToken(rawToken);
};

const needsConfirmation = (user) => emailRequired() && user.role !== 'ADMIN' && !user.emailVerifiedAt;

const requireAuth = async (req, res, next) => {
  try {
    const user = await authUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Please log in to continue.' });
    }
    if (needsConfirmation(user)) {
      return res.status(401).json({ code: 'EMAIL_NOT_VERIFIED', error: 'Confirm your email first.' });
    }
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

const VERIFY_MS = 24 * 60 * 60 * 1000;
const RESET_MS = 60 * 60 * 1000;
const INVITE_MS = 7 * 24 * 60 * 60 * 1000;

// An invited owner sets a password through the reset link, so both carry a "reset:" token
const LINK_KINDS = {
  verify: { tokenKind: 'verify', ms: VERIFY_MS },
  reset: { tokenKind: 'reset', ms: RESET_MS },
  invite: { tokenKind: 'reset', ms: INVITE_MS }
};

/** Language of the emails sent to owners of places. Set OWNER_LANG=fr for French. */
const OWNER_LANG = process.env.OWNER_LANG === 'fr' ? 'fr' : 'ar';

// "verify:" and "reset:" keep one kind of link from being used as the other
const storedEmailToken = (kind, raw) => `${kind}:${crypto.createHash('sha256').update(String(raw)).digest('hex')}`;

const updateUser = (db, id, data) => (db
  ? db.user.update({ where: { id }, data })
  : store.updateUser(id, data));

async function mailAccountLink(db, kind, user, lang) {
  const { tokenKind, ms } = LINK_KINDS[kind] || LINK_KINDS.verify;
  const raw = crypto.randomBytes(32).toString('hex');
  await updateUser(db, user.id, {
    emailVerifyToken: storedEmailToken(tokenKind, raw),
    emailVerifyExpiry: new Date(Date.now() + ms)
  });
  await sendAccountEmail(kind, { to: user.email, token: raw, lang });
}

async function userForEmailToken(db, kind, raw) {
  if (!raw || typeof raw !== 'string') return null;
  const emailVerifyToken = storedEmailToken(kind, raw);
  const user = db
    ? await db.user.findUnique({ where: { emailVerifyToken } })
    : store.findUserByEmailToken(emailVerifyToken);
  return user && new Date(user.emailVerifyExpiry) > new Date() ? user : null;
}

// Health Check
registerWeatherRoute(app);
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    environment: hasDatabase && prisma ? 'database' : 'persistent-store',
    timestamp: new Date().toISOString()
  });
});

// AUTHENTICATION
app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { name, email, password, passwordConfirmation, lang } = req.body || {};
    const phone = cleanPhone(req.body?.phone);
    if (String(req.body?.phone || '').trim() && !phone) {
      return res.status(400).json({ code: 'PHONE_BAD', error: 'Enter a valid phone number.' });
    }
    if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return res.status(400).json({ error: 'Valid email is required.' });
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ code: 'PASSWORD_SHORT', error: 'Password must be at least 8 characters.' });
    }
    if (passwordConfirmation && password !== passwordConfirmation) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    if (emailRequired()) {
      if (!emailEnabled()) return res.status(503).json({ code: 'EMAIL_OFF', error: 'Sign-up opens once email is set up.' });
      if (!(await domainAcceptsMail(normalizedEmail))) {
        return res.status(400).json({ code: 'EMAIL_NOT_REAL', error: 'This email address does not exist.' });
      }
    }

    const db = await getPrisma();
    const existing = db
      ? await db.user.findUnique({ where: { email: normalizedEmail } })
      : store.findUserByEmail(normalizedEmail);
    if (existing) return res.status(409).json({ code: 'EMAIL_TAKEN', error: 'An account with this email already exists.' });

    // The code on WhatsApp comes first, before the account
    const proof = phoneCodesOn() ? await signupProof(db, store, phone, req.body?.ticket) : null;
    if (proof?.state === 'needed') return res.status(403).json({ code: 'PHONE_UNVERIFIED', error: 'Confirm your phone number first.' });

    let user;
    if (db) {
      try {
        // Someone who mistyped their email can try again with the same phone number
        if (phone && emailRequired()) {
          await db.user.updateMany({ where: { phone, emailVerifiedAt: null, role: 'USER' }, data: { phone: null } });
        }
        user = await db.user.create({
          data: { name: name.trim(), email: normalizedEmail, phone: proof?.state === 'verified' ? null : phone, password: hashPassword(password) }
        });
      } catch (err) {
        if (err.code !== 'P2002') throw err;
        return res.status(409).json({ code: 'ACCOUNT_TAKEN', error: 'An account with this email or phone already exists.' });
      }
    } else {
      user = store.createUser({ name, email: normalizedEmail, phone, password });
    }
    if (proof?.state === 'verified') user = await claimPhone(db, store, user.id, phone, proof.id);

    if (emailEnabled()) {
      try {
        await mailAccountLink(db, 'verify', user, lang);
      } catch (err) {
        console.error('Verification email failed:', err.message);
        return res.status(502).json({ code: 'EMAIL_FAILED', error: 'The account exists, but the email could not be sent. Sign in to get a new link.' });
      }
      return res.status(201).json({ data: { verificationRequired: true, email: normalizedEmail } });
    }

    // Without an email service, accounts open straight away (local development)
    const token = await createSession(user);
    return res.status(201).json({ data: { user: await userOut(user), token } });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password, lang } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const normalizedEmail = email.trim().toLowerCase();

    const db = await getPrisma();
    const user = db
      ? await db.user.findUnique({ where: { email: normalizedEmail } })
      : store.findUserByEmail(normalizedEmail);

    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({ code: 'BAD_LOGIN', error: 'Email or password is incorrect.' });
    }

    // An old admin password must never work online
    if (user.role === 'ADMIN' && process.env.NODE_ENV === 'production' && !ADMIN_PASSWORD) {
      return res.status(403).json({ code: 'ADMIN_PASSWORD_MISSING', error: 'ADMIN_PASSWORD manque dans les réglages du serveur.' });
    }

    if (needsConfirmation(user)) {
      if (!emailEnabled()) return res.status(503).json({ code: 'EMAIL_OFF', error: 'Sign-in opens once email is set up.' });
      try {
        await mailAccountLink(db, 'verify', user, lang);
      } catch (err) {
        console.error('Verification email failed:', err.message);
        return res.status(502).json({ code: 'EMAIL_FAILED', error: 'The verification email could not be sent. Try again later.' });
      }
      return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', error: 'Confirm your email first. A new link was sent.' });
    }

    const token = await createSession(user);
    return res.json({ data: { user: await userOut(user), token } });
  } catch (error) {
    return next(error);
  }
});

/** What the sign-in window needs to know before showing the Google button */
app.get('/api/auth/config', (req, res) => res.json({ data: { googleClientId: googleClientId() || null, phoneCodes: phoneCodesOn() } }));

app.post('/api/auth/google', async (req, res, next) => {
  try {
    if (!googleClientId()) return res.status(503).json({ code: 'GOOGLE_OFF', error: 'Google sign-in is not set up yet.' });
    let person;
    try {
      person = await readGoogleToken(req.body?.credential);
    } catch (err) {
      console.error('Google sign-in check failed:', err.message);
      return res.status(502).json({ code: 'GOOGLE_FAILED', error: 'Google could not be reached. Try again.' });
    }
    if (!person) return res.status(401).json({ code: 'GOOGLE_FAILED', error: 'Google sign-in did not work. Try again.' });

    const { googleId, email, name } = person;
    const db = await getPrisma();
    let user = db ? await db.user.findFirst({ where: { googleId } }) : store.findUserByGoogleId(googleId);
    let isNew = false;
    let askPhone = false;

    if (!user) {
      user = db ? await db.user.findUnique({ where: { email } }) : store.findUserByEmail(email);
      if (user && user.role !== 'ADMIN') {
        // Same address, but Google cannot prove it is still theirs, or another Google account is linked
        if (!person.ownsAddress || user.googleId) {
          return res.status(409).json({ code: 'GOOGLE_USE_PASSWORD', error: 'This email already has an account. Sign in with its password.' });
        }
        const changes = { googleId };
        if (!user.emailVerifiedAt) {
          // Nobody ever confirmed this address: whoever typed it first loses their password and sessions
          Object.assign(changes, {
            emailVerifiedAt: new Date(), emailVerifyToken: null, emailVerifyExpiry: null,
            password: hashPassword(crypto.randomBytes(32).toString('hex'))
          });
          if (db) await db.session.deleteMany({ where: { userId: user.id } });
          else store.deleteUserSessions(user.id);
          askPhone = true;
        }
        user = await updateUser(db, user.id, changes);
      } else if (!user) {
        // No password was chosen: "forgot password" sets one if they ever want it
        const password = crypto.randomBytes(32).toString('hex');
        if (db) {
          try {
            user = await db.user.create({ data: { name, email, googleId, emailVerifiedAt: new Date(), password: hashPassword(password) } });
          } catch (err) {
            if (err.code !== 'P2002') throw err;
            return res.status(409).json({ code: 'GOOGLE_FAILED', error: 'Try again.' });
          }
        } else {
          user = store.createUser({ name, email, phone: null, password });
          user = store.updateUser(user.id, { googleId, emailVerifiedAt: new Date().toISOString() });
        }
        isNew = true;
      }
    }

    // The admin console opens with its password only
    if (user.role === 'ADMIN') return res.status(403).json({ code: 'GOOGLE_ADMIN', error: 'This account signs in with its password.' });

    // The number confirmed just before, in the first step of sign-up
    const phone = cleanPhone(req.body?.phone);
    if (phone && phoneCodesOn() && !user.phoneVerifiedAt) {
      const proof = await signupProof(db, store, phone, req.body?.ticket);
      if (proof.state === 'verified') {
        user = await claimPhone(db, store, user.id, phone, proof.id);
        askPhone = false;
      }
    }

    const token = await createSession(user);
    return res.json({ data: { user: await userOut(user), token, isNew, askPhone: askPhone || !user.phone } });
  } catch (error) {
    return next(error);
  }
});

/** Google does not give a phone number, so it is asked once after signing in */
app.patch('/api/auth/phone', requireAuth, async (req, res, next) => {
  try {
    const phone = cleanPhone(req.body?.phone);
    if (!phone) {
      return res.status(400).json({ code: 'PHONE_BAD', error: 'Enter a valid phone number.' });
    }
    if (phone === req.user.phone) return res.json({ data: { user: await userOut(req.user) } });

    const db = await getPrisma();
    if (!db && store.data.users.some((u) => u.phone === phone && u.id !== req.user.id)) {
      return res.status(409).json({ code: 'PHONE_TAKEN', error: 'This number is already used by another account.' });
    }
    try {
      const user = await updateUser(db, req.user.id, { phone, phoneVerifiedAt: null });
      return res.json({ data: { user: await userOut(user) } });
    } catch (err) {
      if (err.code !== 'P2002') throw err;
      return res.status(409).json({ code: 'PHONE_TAKEN', error: 'This number is already used by another account.' });
    }
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/verify-email', async (req, res, next) => {
  try {
    const db = await getPrisma();
    const user = await userForEmailToken(db, 'verify', req.body?.token);
    if (!user) return res.status(400).json({ code: 'LINK_EXPIRED', error: 'This link is no longer valid.' });

    const verified = await updateUser(db, user.id, { emailVerifiedAt: new Date(), emailVerifyToken: null, emailVerifyExpiry: null });
    const token = await createSession(verified);
    return res.json({ data: { user: await userOut(verified), token } });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/forgot-password', async (req, res, next) => {
  try {
    if (!emailEnabled()) return res.status(503).json({ code: 'EMAIL_OFF', error: 'Email is not set up yet.' });
    const { email, lang } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const db = await getPrisma();
    const user = db
      ? await db.user.findUnique({ where: { email: normalizedEmail } })
      : store.findUserByEmail(normalizedEmail);

    // Same answer either way, so nobody can find out who has an account
    if (user && user.role !== 'ADMIN') {
      try {
        await mailAccountLink(db, 'reset', user, lang);
      } catch (err) {
        console.error('Reset email failed:', err.message);
      }
    }
    return res.json({ data: { sent: true } });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/reset-password', async (req, res, next) => {
  try {
    const { token: rawToken, password } = req.body || {};
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ code: 'PASSWORD_SHORT', error: 'Password must be at least 8 characters.' });
    }
    const db = await getPrisma();
    const user = await userForEmailToken(db, 'reset', rawToken);
    if (!user) return res.status(400).json({ code: 'LINK_EXPIRED', error: 'This link is no longer valid.' });

    // Opening the link proves the address, and old sessions end with the old password
    const updated = await updateUser(db, user.id, {
      password: hashPassword(password),
      emailVerifiedAt: user.emailVerifiedAt || new Date(),
      emailVerifyToken: null,
      emailVerifyExpiry: null
    });
    if (db) await db.session.deleteMany({ where: { userId: user.id } });
    else store.deleteUserSessions(user.id);

    const token = await createSession(updated);
    return res.json({ data: { user: await userOut(updated), token } });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const db = await getPrisma();
  const favorites = db
    ? await db.favorite.findMany({ where: { userId: req.user.id } })
    : store.getUserFavorites(req.user.id);

  return res.json({
    data: {
      user: await userOut(req.user),
      favoritesCount: favorites.length
    }
  });
});

app.post('/api/auth/logout', requireAuth, async (req, res, next) => {
  try {
    const rawToken = req.headers.authorization.replace(/^Bearer\s+/i, '').trim();
    const db = await getPrisma();
    if (db) {
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await db.session.deleteMany({ where: { tokenHash } });
    } else {
      store.deleteSession(rawToken);
    }
    return res.json({ data: { success: true } });
  } catch (error) {
    return next(error);
  }
});

const ATLASSI_PUBLIC_SELLER = {
  id: 0,
  name: 'Équipe Atlassi',
  email: 'contact@atlassi.ma',
  phone: '+212 760 159 454',
  phoneVerified: true
};

// LISTINGS
app.get('/api/listings', async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      const { purpose, city, type, minPrice, maxPrice, minBedrooms, titleStatus, search, sort } = req.query;
      const where = {
        status: 'PUBLISHED',
        ...(purpose && { purpose: purpose.toUpperCase() }),
        ...(city && { city: { contains: city, mode: 'insensitive' } }),
        ...(type && { type: type.toUpperCase() }),
        ...(titleStatus && titleStatus !== 'ALL' && { titleStatus: titleStatus.toLowerCase() }),
        ...(minBedrooms && { bedrooms: { gte: Number(minBedrooms) } }),
        ...((minPrice || maxPrice) && {
          price: {
            ...(minPrice && { gte: Number(minPrice) }),
            ...(maxPrice && { lte: Number(maxPrice) })
          }
        }),
        ...(search && {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
            { neighborhood: { contains: search, mode: 'insensitive' } }
          ]
        })
      };

      const orderBy =
        sort === 'priceAsc' ? { price: 'asc' } :
        sort === 'priceDesc' ? { price: 'desc' } :
        sort === 'surfaceDesc' ? { surface: 'desc' } :
        { createdAt: 'desc' };

      const listings = await db.listing.findMany({
        where,
        include: PUBLIC_LISTING_INCLUDE,
        orderBy
      });

      const reviews = await reviewSummary(db, store, listings.filter(l => l.purpose === 'STAY').map(l => l.id));
      const publicListings = listings.map(l => ({
        ...withRooms(l),
        ...reviews.get(l.id),
        seller: ATLASSI_PUBLIC_SELLER
      }));

      return res.json({ data: publicListings, meta: { total: publicListings.length, mode: 'database' } });
    }

    const listings = store.getListings(req.query);
    const reviews = await reviewSummary(null, store, listings.filter(l => l.purpose === 'STAY').map(l => l.id));
    const publicListings = listings.map(l => ({
      ...withRooms({ ...l, units: store.getUnits(l.id, true) }),
      ...reviews.get(l.id),
      seller: ATLASSI_PUBLIC_SELLER
    }));
    return res.json({ data: publicListings, meta: { total: publicListings.length, mode: 'persistent-store' } });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/listings/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = await getPrisma();
    if (db) {
      const listing = await db.listing.findFirst({
        where: { id, status: 'PUBLISHED' },
        include: PUBLIC_LISTING_INCLUDE
      });
      return listing
        ? res.json({ data: { ...withRooms(listing), ...(await reviewSummary(db, store, [listing.id])).get(listing.id), seller: ATLASSI_PUBLIC_SELLER } })
        : res.status(404).json({ error: 'Listing not found' });
    }

    const listing = store.getListingById(id);
    return listing
      ? res.json({ data: { ...withRooms({ ...listing, units: store.getUnits(listing.id, true) }), ...(await reviewSummary(null, store, [listing.id])).get(listing.id), seller: ATLASSI_PUBLIC_SELLER } })
      : res.status(404).json({ error: 'Listing not found' });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/listings', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = body.title;
    const description = body.description || '';
    const isUserAdmin = req.user?.role === 'ADMIN';
    // 0 means "price on request"; only the team may leave the price out
    const price = isUserAdmin && !body.price ? 0 : body.price;
    const rawPurpose = body.purpose || body.status;
    const purpose = (rawPurpose === 'for_rent' || rawPurpose === 'RENT') ? 'RENT' : (rawPurpose === 'for_stay' || rawPurpose === 'STAY') ? 'STAY' : 'SALE';
    const type = normalizePropertyType(body.type);
    const maxGuests = body.maxGuests ? Math.min(Math.max(Math.round(Number(body.maxGuests)) || 1, 1), 50) : null;
    const { latitude, longitude } = mapPin(body.latitude, body.longitude);
    const stayExtras = purpose === 'STAY' ? stayFields(body) : {};
    const i18n = listingText(body.i18n);
    const city = body.city || body.location || 'Marrakech';
    const location = body.location || body.neighborhood || city;
    const neighborhood = body.neighborhood || null;
    const bedrooms = body.bedrooms ? Number(body.bedrooms) : null;
    const bathrooms = body.bathrooms ? Number(body.bathrooms) : null;
    const livingRooms = body.livingRooms ? Number(body.livingRooms) : null;
    const kitchens = body.kitchens ? Number(body.kitchens) : null;
    const floors = body.floors ? Number(body.floors) : null;
    const propertyFloor = body.propertyFloor ? Number(body.propertyFloor) : null;
    const surface = body.surface ? Number(body.surface) : null;
    const condition = body.condition || null;
    const furnished = Boolean(body.furnished);
    const amenities = Array.isArray(body.amenities) ? body.amenities : (Array.isArray(body.features) ? body.features : []);
    const instagramVideoUrl = parseSocialLink(body.instagramVideoUrl || body.video)?.url || null;
    // The team may leave the title deed unstated: the site must not claim one
    const titleStatus = body.titleStatus === 'untitled' ? 'untitled' : (isUserAdmin && !body.titleStatus ? null : 'titled');
    const images = (Array.isArray(body.images) ? body.images : []).map((img) => cleanMediaUrl(img?.url ?? img)).filter(Boolean).slice(0, 40);
    const listingStatus = isUserAdmin ? 'PUBLISHED' : 'DRAFT'; // the team approves everyone else's

    if (!title || price == null || price === '') {
      return res.status(400).json({ error: 'Title and price are required.' });
    }

    const db = await getPrisma();
    if (db) {
      const listing = await db.listing.create({
        data: {
          title: title.trim(),
          description: description.trim(),
          price: Number(price),
          purpose: purpose,
          type: type,
          city,
          neighborhood: neighborhood || null,
          location: location,
          bedrooms,
          bathrooms,
          livingRooms,
          kitchens,
          floors,
          propertyFloor,
          surface,
          maxGuests,
          ...stayExtras,
          ...(i18n && { i18n }),
          latitude,
          longitude,
          condition,
          furnished,
          amenities,
          instagramVideoUrl,
          titleStatus,
          status: listingStatus,
          sellerId: req.user.id,
          images: {
            create: images.map((url, idx) => ({
              url,
              sortOrder: idx,
              isPrimary: idx === 0
            }))
          }
        },
        include: { images: true }
      });
      if (!isUserAdmin) {
        await notifyTeam({
          subject: `Nouveau bien à valider : ${title.trim()}`,
          replyTo: req.user.email,
          rows: [['Prix', `${Number(price)} MAD`], ['Quartier', neighborhood || city], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
        });
      }
      return res.status(201).json({
        data: { ...listing, seller: ATLASSI_PUBLIC_SELLER },
        message: isUserAdmin
          ? "Votre annonce a été publiée avec succès !"
          : "Votre annonce a été soumise avec succès ! Elle sera examinée et publiée par l'équipe Atlassi."
      });
    }

    const created = store.createListing({
      ...req.body,
      title,
      description,
      price,
      purpose,
      city,
      location,
      type,
      amenities,
      maxGuests,
      ...stayExtras,
      i18n,
      latitude,
      longitude,
      images,
      instagramVideoUrl,
      video: null,
      titleStatus,
      status: listingStatus
    }, req.user.id);

    if (!isUserAdmin) {
      await notifyTeam({
        subject: `Nouveau bien à valider : ${title.trim()}`,
        replyTo: req.user.email,
        rows: [['Prix', `${Number(price)} MAD`], ['Quartier', neighborhood || city], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
      });
    }
    return res.status(201).json({
      data: { ...created, seller: ATLASSI_PUBLIC_SELLER },
      meta: { mode: 'persistent-store' },
      message: isUserAdmin
        ? "Votre annonce a été publiée avec succès !"
        : "Votre annonce a été soumise avec succès ! Elle sera examinée et publiée par l'équipe Atlassi."
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/me/listings', requireAuth, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      const listings = await db.listing.findMany({
        where: { sellerId: req.user.id },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          _count: { select: { offers: true } }
        },
        orderBy: { updatedAt: 'desc' }
      });
      return res.json({ data: listings });
    }
    const listings = store.getUserListings(req.user.id);
    return res.json({ data: listings });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/listings/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'Status is required.' });

    // Only Admin can set status to PUBLISHED
    if ((status === 'PUBLISHED' || status === 'PAUSED') && req.user.role !== 'ADMIN' && status === 'PUBLISHED') {
      return res.status(403).json({ error: "Seule l'équipe d'administration Atlassi peut valider et publier une annonce." });
    }

    let dbStatus = status;
    if (status === 'UNPUBLISHED') dbStatus = 'PAUSED';
    if (status === 'PENDING') dbStatus = 'DRAFT';

    const db = await getPrisma();
    if (db) {
      const listing = await db.listing.findFirst({
        where: { id: Number(req.params.id), sellerId: req.user.id }
      });
      if (!listing) return res.status(404).json({ error: 'Listing not found or unauthorized.' });
      const updated = await db.listing.update({
        where: { id: listing.id },
        data: { status: dbStatus }
      });
      return res.json({ data: updated });
    }

    const updated = store.updateListingStatus(req.params.id, status, req.user.id);
    if (!updated) return res.status(404).json({ error: 'Listing not found or unauthorized.' });
    return res.json({ data: updated });
  } catch (error) {
    return next(error);
  }
});

// OFFERS
app.post('/api/listings/:id/offers', requireAuth, async (req, res, next) => {
  try {
    const { amount, message, conditions, contactPreference } = req.body || {};
    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Please enter a valid offer amount.' });
    }

    const db = await getPrisma();
    if (db) {
      const listing = await db.listing.findFirst({
        where: { id: Number(req.params.id), status: 'PUBLISHED' }
      });
      if (!listing || listing.sellerId === req.user.id) {
        return res.status(400).json({ error: 'Listing is not eligible for your offer.' });
      }
      const offer = await db.offer.create({
        data: {
          listingId: listing.id,
          buyerId: req.user.id,
          amount: parsedAmount,
          message: message || '',
          conditions: conditions || '',
          contactPreference: contactPreference || 'phone'
        }
      });
      await notifyTeam({
        subject: `Nouvelle offre : ${listing.title}`,
        replyTo: req.user.email,
        rows: [['Offre', `${parsedAmount} MAD`], ['Prix affiché', `${listing.price} MAD`], ['Conditions', conditions], ['Message', message], ['Contact préféré', contactPreference], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
      });
      return res.status(201).json({ data: offer });
    }

    const listing = store.getListingById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.sellerId === req.user.id) {
      return res.status(400).json({ error: 'You cannot submit an offer on your own listing.' });
    }

    const offer = store.createOffer({
      listingId: req.params.id,
      buyerId: req.user.id,
      amount: parsedAmount,
      message,
      conditions,
      contactPreference
    });
    await notifyTeam({
      subject: `Nouvelle offre : ${listing.title}`,
      replyTo: req.user.email,
      rows: [['Offre', `${parsedAmount} MAD`], ['Prix affiché', `${listing.price} MAD`], ['Conditions', conditions], ['Message', message], ['Contact préféré', contactPreference], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
    });
    return res.status(201).json({ data: offer });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/me/offers', requireAuth, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      const offers = await db.offer.findMany({
        where: { buyerId: req.user.id },
        include: {
          listing: {
            include: { images: { where: { isPrimary: true } } }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      return res.json({ data: offers });
    }
    const offers = store.getUserOffers(req.user.id);
    return res.json({ data: offers });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/me/received-offers', requireAuth, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      const offers = await db.offer.findMany({
        where: { listing: { sellerId: req.user.id } },
        include: {
          buyer: { select: { id: true, name: true, email: true, phone: true } },
          listing: true
        },
        orderBy: { createdAt: 'desc' }
      });
      return res.json({ data: offers });
    }
    const offers = store.getReceivedOffers(req.user.id);
    return res.json({ data: offers });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/offers/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status, ownerResponse } = req.body || {};
    if (!status) return res.status(400).json({ error: 'Status is required.' });

    const db = await getPrisma();
    if (db) {
      const offer = await db.offer.findFirst({
        where: { id: Number(req.params.id), listing: { sellerId: req.user.id } }
      });
      if (!offer) return res.status(404).json({ error: 'Offer not found or unauthorized.' });
      const updated = await db.offer.update({
        where: { id: offer.id },
        data: { status, ownerResponse }
      });
      return res.json({ data: updated });
    }

    const updated = store.updateOfferStatus(req.params.id, status, ownerResponse, req.user.id);
    if (!updated) return res.status(404).json({ error: 'Offer not found or unauthorized.' });
    return res.json({ data: updated });
  } catch (error) {
    return next(error);
  }
});

// FAVORITES
app.post('/api/favorites/:listingId', requireAuth, async (req, res, next) => {
  try {
    const listingId = Number(req.params.listingId);
    const db = await getPrisma();
    if (db) {
      await db.favorite.upsert({
        where: { userId_listingId: { userId: req.user.id, listingId } },
        create: { userId: req.user.id, listingId },
        update: {}
      });
      return res.status(201).json({ data: { listingId, saved: true } });
    }
    const result = store.toggleFavorite(req.user.id, listingId);
    return res.status(201).json({ data: result });
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/favorites/:listingId', requireAuth, async (req, res, next) => {
  try {
    const listingId = Number(req.params.listingId);
    const db = await getPrisma();
    if (db) {
      await db.favorite.deleteMany({
        where: { userId: req.user.id, listingId }
      });
      return res.json({ data: { listingId, saved: false } });
    }
    const result = store.toggleFavorite(req.user.id, listingId);
    return res.json({ data: { listingId, saved: false } });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/me/favorites', requireAuth, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      const favorites = await db.favorite.findMany({
        where: { userId: req.user.id },
        include: {
          listing: {
            include: { images: { where: { isPrimary: true } } }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      return res.json({ data: favorites });
    }
    const favorites = store.getUserFavorites(req.user.id);
    return res.json({ data: favorites });
  } catch (error) {
    return next(error);
  }
});

// REQUESTS
app.post('/api/requests', requireAuth, async (req, res, next) => {
  try {
    const { purpose, city, description } = req.body || {};
    if (!purpose || !city || !description) {
      return res.status(400).json({ error: 'Purpose, city, and description are required.' });
    }

    const db = await getPrisma();
    if (db) {
      const request = await db.propertyRequest.create({
        data: {
          purpose: purpose.toUpperCase(),
          type: req.body.type ? req.body.type.toUpperCase() : null,
          city: req.body.city,
          neighborhood: req.body.neighborhood || null,
          maxBudget: req.body.maxBudget ? Number(req.body.maxBudget) : null,
          minBedrooms: req.body.minBedrooms ? Number(req.body.minBedrooms) : null,
          minBathrooms: req.body.minBathrooms ? Number(req.body.minBathrooms) : null,
          minSurface: req.body.minSurface ? Number(req.body.minSurface) : null,
          amenities: Array.isArray(req.body.amenities) ? req.body.amenities : [],
          description: req.body.description.trim(),
          requesterId: req.user.id
        }
      });
      await notifyTeam({
        subject: 'Nouvelle recherche d’un client',
        replyTo: req.user.email,
        rows: [['Projet', purpose], ['Type', req.body.type], ['Ville', city], ['Quartier', req.body.neighborhood], ['Budget maximum', req.body.maxBudget], ['Recherche', description], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
      });
      return res.status(201).json({ data: request });
    }

    const created = store.createRequest(req.body, req.user.id);
    await notifyTeam({
      subject: 'Nouvelle recherche d’un client',
      replyTo: req.user.email,
      rows: [['Projet', purpose], ['Type', req.body.type], ['Ville', city], ['Quartier', req.body.neighborhood], ['Budget maximum', req.body.maxBudget], ['Recherche', description], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
    });
    return res.status(201).json({ data: created });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/requests', requireAuth, async (req, res, next) => {
  try {
    // Only admins can read the requests feed
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const db = await getPrisma();
    if (db) {
      const requests = await db.propertyRequest.findMany({
        where: {
          status: 'ACTIVE',
          ...(req.query.city && { city: { contains: req.query.city, mode: 'insensitive' } }),
          ...(req.query.purpose && { purpose: req.query.purpose.toUpperCase() })
        },
        orderBy: { createdAt: 'desc' },
        include: {
          requester: { select: { id: true, name: true } }
        }
      });
      return res.json({ data: requests, meta: { total: requests.length, mode: 'database' } });
    }

    const requests = store.getRequests(req.query);
    return res.json({ data: requests, meta: { total: requests.length, mode: 'persistent-store' } });
  } catch (error) {
    return next(error);
  }
});

// DIRECT INQUIRIES / CONTACT
app.post('/api/listings/:id/inquire', requireAuth, async (req, res, next) => {
  try {
    const { message } = req.body || {};
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a message for the property owner.' });
    }

    const listingId = Number(req.params.id);
    const db = await getPrisma();
    if (db) {
      const listing = await db.listing.findUnique({ where: { id: listingId } });
      if (!listing) return res.status(404).json({ error: 'Listing not found' });

      const contact = await db.contactRequest.create({
        data: {
          senderId: req.user.id,
          recipientId: listing.sellerId,
          listingId,
          message: message.trim()
        }
      });
      await notifyTeam({
        subject: `Nouveau message : ${listing.title}`,
        replyTo: req.user.email,
        rows: [['Message', message.trim()], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
      });
      return res.status(201).json({ data: contact });
    }

    const contact = store.createContact({
      senderId: req.user.id,
      listingId,
      message
    });
    await notifyTeam({
      subject: `Nouveau message : ${store.getListingById(listingId)?.title || 'bien'}`,
      replyTo: req.user.email,
      rows: [['Message', message.trim()], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', req.user.phone]]
    });
    return res.status(201).json({ data: contact });
  } catch (error) {
    return next(error);
  }
});

// ─── STAYS: booking requests ──────────────────────────────────────────────────
// Days are kept as UTC midnight. A stay from the 3rd to the 5th is two nights; the 5th is free for the next guest.
const DAY = 86400000;
const MAX_NIGHTS = 60;
const parseDay = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return null;
  const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return date.getUTCDate() === +m[3] ? date : null;
};
/** A map pin, kept only when both numbers are real coordinates */
function mapPin(lat, lng) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  const valid = lat !== '' && lat != null && lng !== '' && lng != null
    && Number.isFinite(latitude) && Number.isFinite(longitude)
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  return valid
    ? { latitude: Math.round(latitude * 1e6) / 1e6, longitude: Math.round(longitude * 1e6) / 1e6 }
    : { latitude: null, longitude: null };
}

const dayString = (date) => new Date(date).toISOString().slice(0, 10);

/** The pin of a Google Maps link: the exact place (!3d…!4d…) first, then @lat,lng or q=lat,lng */
function coordsFromMapsUrl(url) {
  const text = decodeURIComponent(String(url || ''));
  const m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(text)
    || /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(text)
    || /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(text)
    || /^\s*(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)\s*$/.exec(text);
  if (!m) return null;
  const pin = mapPin(m[1], m[2]);
  return pin.latitude === null ? null : pin;
}
const MAPS_HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|(www\.)?google\.[a-z.]+|maps\.google\.[a-z.]+)$/;
/** Follows a short Google Maps link (only Google's own addresses) to read the pin */
async function resolveMapsLink(link) {
  let url = String(link || '').trim();
  for (let hop = 0; hop < 4; hop++) {
    const found = coordsFromMapsUrl(url);
    if (found) return found;
    let parsed;
    try { parsed = new URL(url); } catch { return null; }
    if (parsed.protocol !== 'https:' || !MAPS_HOSTS.test(parsed.hostname)) return null;
    const res = await fetch(parsed, { redirect: 'manual', signal: AbortSignal.timeout(6000) }).catch(() => null);
    const next = res?.headers.get('location');
    if (!next) {
      const body = res ? await res.text().catch(() => '') : '';
      return coordsFromMapsUrl(body.slice(0, 200000));
    }
    url = new URL(next, parsed).href;
  }
  return null;
}

/** Prices of the same place on other sites, as the team checked them */
function cleanPriceCompare(list) {
  if (!Array.isArray(list)) return null;
  const rows = list.slice(0, 30).map((r) => ({
    site: String(r?.site || '').trim().slice(0, 40),
    room: String(r?.room || '').trim().slice(0, 80) || null,
    price: clampNumber(r?.price, 1, 10000000, true),
    checkedOn: parseDay(r?.checkedOn) ? String(r.checkedOn) : null
  })).filter((r) => r.site && r.price && r.checkedOn);
  return rows;
}
const overlaps = (a, b) => new Date(a.checkIn) < new Date(b.checkOut) && new Date(b.checkIn) < new Date(a.checkOut);

const STAY_AMENITIES = ['wifi', 'ac', 'parking', 'kitchen', 'elevator', 'balcony', 'tv', 'washer', 'workspace', 'heating', 'pool', 'seaView', 'selfCheckIn', 'luggage', 'fridge', 'hotWater'];
const clampNumber = (value, min, max, round = false) => {
  if (value === '' || value == null) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const v = Math.min(Math.max(n, min), max);
  return round ? Math.round(v) : Math.round(v * 100) / 100;
};
/** The title, description and place in each language: { ar: {...}, fr: {...} } */
function listingText(value) {
  if (!value || typeof value !== 'object') return null;
  const out = {};
  for (const lang of ['ar', 'fr']) {
    const src = value[lang];
    if (!src || typeof src !== 'object') continue;
    const entry = {};
    for (const [key, max] of [['title', 140], ['description', 3000], ['location', 140]]) {
      const text = String(src[key] || '').trim().slice(0, max);
      if (text) entry[key] = text;
    }
    if (Object.keys(entry).length) out[lang] = entry;
  }
  return Object.keys(out).length ? out : null;
}
const clockTime = (value) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || '')) ? String(value) : null);

/** The extra details of a stay: times, rules and equipment */
function stayFields(body, { replaceAmenities = false } = {}) {
  const fields = {
    checkInTime: clockTime(body.checkInTime),
    checkOutTime: clockTime(body.checkOutTime),
    houseRules: String(body.houseRules || '').trim().slice(0, 2000) || null
  };
  // A new listing keeps its other equipment when no stay equipment is ticked; an edit replaces the list
  if (Array.isArray(body.stayAmenities) && (replaceAmenities || body.stayAmenities.length)) fields.amenities = [...new Set(body.stayAmenities.filter((a) => STAY_AMENITIES.includes(a)))];
  return fields;
}

// What a stay costs lives in shared/stayPrice.js (priceForStay): nights × the nightly price, with an
// optional long-stay price per room and, from a set length, "call us to agree the price".

// ─── RESIDENCES: rooms inside a stay ─────────────────────────────────────────
const UNIT_KINDS = new Set(['ROOM', 'APARTMENT', 'SUITE', 'STUDIO']);
const UNIT_STATUSES = new Set(['ACTIVE', 'PAUSED']);

const PUBLIC_LISTING_INCLUDE = {
  images: { where: { unitId: null }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
  units: { where: { status: 'ACTIVE' }, select: { basePrice: true, maxGuests: true } }
};

/** Adds what a card needs about the rooms: how many, the lowest nightly price, the most guests */
function withRooms(listing) {
  const { units = [], ...rest } = listing;
  if (!units.length) return { ...rest, unitCount: 0 };
  const prices = units.map(u => Number(u.basePrice) || 0).filter(p => p > 0);
  return {
    ...rest,
    unitCount: units.length,
    // A residence is shown, filtered and sorted by its cheapest room
    price: prices.length ? Math.min(...prices) : 0,
    maxGuests: rest.maxGuests || Math.max(...units.map(u => u.maxGuests || 1))
  };
}

/** Checks the fields of a room. `partial` leaves out what is not sent, for an edit. */
function unitFields(body, partial = false) {
  const out = {};
  const has = (k) => !partial || body[k] !== undefined;
  if (has('name')) {
    const name = String(body.name || '').trim().slice(0, 80);
    if (!name) return { error: 'Le nom de la chambre est obligatoire.' };
    out.name = name;
  }
  if (has('kind')) out.kind = UNIT_KINDS.has(body.kind) ? body.kind : 'ROOM';
  if (has('maxGuests')) out.maxGuests = clampNumber(body.maxGuests, 1, 50, true) || 1;
  if (has('basePrice')) out.basePrice = clampNumber(body.basePrice, 0, 10000000) || 0;
  if (has('bedrooms')) out.bedrooms = clampNumber(body.bedrooms, 0, 50, true);
  if (has('bathrooms')) out.bathrooms = clampNumber(body.bathrooms, 0, 50, true);
  if (has('amenities')) out.amenities = [...new Set((Array.isArray(body.amenities) ? body.amenities : []).filter(a => STAY_AMENITIES.includes(a)))];
  if (has('status')) out.status = UNIT_STATUSES.has(body.status) ? body.status : 'ACTIVE';
  if (has('sortOrder')) out.sortOrder = clampNumber(body.sortOrder, 0, 10000, true) || 0;
  // {} when cleared: a Json column takes no plain null
  if (has('pricingRule')) out.pricingRule = cleanPricingRule(body.pricingRule) || {};
  return { data: out };
}

/** The rooms of a residence, with their own photos, in display order */
async function unitsOf(db, listingId, activeOnly = false) {
  return db
    ? db.unit.findMany({
        where: { listingId, ...(activeOnly && { status: 'ACTIVE' }) },
        include: { images: { orderBy: { sortOrder: 'asc' } } },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }]
      })
    : store.getUnits(listingId, activeOnly);
}

/** Room ids of this residence that are booked or closed on some of these nights */
async function busyUnitIds(db, listingId, checkIn, checkOut) {
  const rows = db
    ? await db.booking.findMany({ where: { listingId, unitId: { not: null }, status: 'CONFIRMED', checkIn: { lt: checkOut }, checkOut: { gt: checkIn } }, select: { unitId: true } })
    : store.getBookings(listingId, ['CONFIRMED']).filter(b => b.unitId && overlaps(b, { checkIn, checkOut }));
  const closed = await calendar.closedNights(db, { listingId, from: checkIn, to: checkOut });
  return new Set([...rows, ...closed].map(b => b.unitId).filter(Boolean));
}

/** What a guest may see of a room */
const publicUnit = (u) => ({
  id: u.id, name: u.name, kind: u.kind, maxGuests: u.maxGuests, basePrice: u.basePrice, pricingRule: cleanPricingRule(u.pricingRule),
  bedrooms: u.bedrooms, bathrooms: u.bathrooms, amenities: u.amenities || [],
  images: (u.images || []).map(i => ({ id: i.id, url: i.url }))
});

async function findStay(db, id) {
  const listing = db
    ? await db.listing.findFirst({ where: { id, status: 'PUBLISHED' } })
    : store.data.listings.find(l => l.id === id && l.status === 'PUBLISHED');
  return listing?.purpose === 'STAY' ? listing : null;
}

/** Nights taken in a place, or in one room when unitId is given: confirmed stays and closed nights, without anything about the guests */
async function takenStays(db, listingId, unitId) {
  const rows = db
    ? await db.booking.findMany({ where: { listingId, ...(unitId && { unitId }), status: 'CONFIRMED', checkOut: { gt: new Date() } }, select: { checkIn: true, checkOut: true }, orderBy: { checkIn: 'asc' } })
    : store.getBookings(listingId, ['CONFIRMED']).filter(b => (!unitId || b.unitId === unitId) && new Date(b.checkOut) > new Date());
  const closed = await calendar.closedNights(db, { listingId, unitId: unitId ?? null, from: parseDay(dayString(new Date())) });
  return [...rows.map(b => ({ checkIn: dayString(b.checkIn), checkOut: dayString(b.checkOut) })), ...daysToStays(closed.map(c => dayString(c.day)))];
}

// Stays that are already booked or closed on some of these nights
app.get('/api/stays/busy', async (req, res, next) => {
  try {
    const checkIn = parseDay(req.query.checkIn);
    const checkOut = parseDay(req.query.checkOut);
    if (!checkIn || !checkOut || checkOut <= checkIn) return res.status(400).json({ error: 'Invalid dates.', code: 'BAD_DATES' });
    const db = await getPrisma();
    const rows = db
      ? await db.booking.findMany({ where: { status: 'CONFIRMED', checkIn: { lt: checkOut }, checkOut: { gt: checkIn } }, select: { listingId: true, unitId: true } })
      : store.data.bookings.filter(b => b.status === 'CONFIRMED' && overlaps(b, { checkIn, checkOut }));
    const closed = await calendar.closedNights(db, { from: checkIn, to: checkOut });
    const taken = new Map(); // listingId -> ids of its rooms taken those nights
    for (const b of [...rows, ...closed]) {
      if (!taken.has(b.listingId)) taken.set(b.listingId, new Set());
      if (b.unitId) taken.get(b.listingId).add(b.unitId);
    }
    const ids = [...taken.keys()];
    const rooms = ids.length
      ? (db
          ? await db.unit.findMany({ where: { listingId: { in: ids }, status: 'ACTIVE' }, select: { id: true, listingId: true } })
          : ids.flatMap(id => store.getUnits(id, true)))
      : [];
    const busy = ids.filter((id) => {
      const own = rooms.filter(u => u.listingId === id);
      // A place without rooms is busy as soon as it is booked; a residence only when every room is
      return own.length === 0 || own.every(u => taken.get(id).has(u.id));
    });
    return res.json({ data: busy });
  } catch (error) { return next(error); }
});

app.get('/api/listings/:id/booked', async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    if (!await findStay(db, id)) return res.status(404).json({ error: 'Stay not found.' });
    const rooms = await unitsOf(db, id);
    const answer = async (unitId) => {
      await calendar.refresh(db, { listingIds: [id], unitId: unitId ?? null, minutes: 10 });
      return res.json({ data: await takenStays(db, id, unitId), prices: await calendar.dayPrices(db, id, unitId, parseDay(dayString(new Date()))) });
    };
    if (!rooms.length) return await answer();
    // A residence: the nights of one room, chosen with ?unitId=
    const unitId = Number(req.query.unitId);
    if (!rooms.some(u => u.id === unitId)) return res.json({ data: [] });
    return await answer(unitId);
  } catch (error) { return next(error); }
});

// The rooms of a residence. With dates, only the rooms free on every one of those nights.
app.get('/api/listings/:id/units', async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    if (!await findStay(db, id)) return res.status(404).json({ error: 'Stay not found.' });
    let rooms = await unitsOf(db, id, true);
    if (req.query.checkIn || req.query.checkOut) {
      const checkIn = parseDay(req.query.checkIn);
      const checkOut = parseDay(req.query.checkOut);
      if (!checkIn || !checkOut || checkOut <= checkIn) return res.status(400).json({ error: 'Invalid dates.', code: 'BAD_DATES' });
      await calendar.refresh(db, { listingIds: [id], minutes: 10 });
      const busy = await busyUnitIds(db, id, checkIn, checkOut);
      rooms = rooms.filter(u => !busy.has(u.id));
    }
    return res.json({ data: rooms.map(publicUnit) });
  } catch (error) { return next(error); }
});

app.post('/api/listings/:id/bookings', requireAuth, async (req, res, next) => {
  try {
    const db = await getPrisma();
    const listingId = Number(req.params.id);
    const listing = await findStay(db, listingId);
    if (!listing) return res.status(404).json({ error: 'Stay not found.' });

    // The team has stopped this account from booking
    if (req.user.blockedAt) return res.status(403).json({ code: 'ACCOUNT_BLOCKED', error: 'This account cannot book. Contact the Atlassi team.' });
    const body = req.body || {};
    const checkIn = parseDay(body.checkIn);
    const checkOut = parseDay(body.checkOut);
    const today = parseDay(new Date().toISOString().slice(0, 10));
    const nights = checkIn && checkOut ? Math.round((checkOut - checkIn) / DAY) : 0;
    if (!checkIn || !checkOut || checkIn < today || nights < 1) {
      return res.status(400).json({ code: 'BAD_DATES', error: 'Choose an arrival date and a later departure date.' });
    }
    if (nights > MAX_NIGHTS || checkIn - today > 366 * DAY) {
      return res.status(400).json({ code: 'TOO_LONG', error: 'Stays are limited to 60 nights, within the next year.' });
    }
    // A residence is booked room by room; a place without rooms is booked whole, as before
    const rooms = await unitsOf(db, listingId);
    let unit = null;
    if (rooms.length) {
      unit = rooms.find(u => u.id === Number(body.unitId));
      if (!body.unitId) return res.status(400).json({ code: 'UNIT_REQUIRED', error: 'Choose a room.' });
      if (!unit || unit.status !== 'ACTIVE') return res.status(400).json({ code: 'UNIT_UNAVAILABLE', error: 'This room cannot be booked.' });
    }
    const capacity = unit ? unit.maxGuests : listing.maxGuests;
    const guests = Math.round(Number(body.guests));
    if (!(guests >= 1) || (capacity && guests > capacity) || guests > 50) {
      return res.status(400).json({ code: 'TOO_MANY_GUESTS', error: 'Too many guests for this place.' });
    }
    const typedPhone = String(body.phone || req.user.phone || '').trim();
    if (!typedPhone) {
      return res.status(400).json({ code: 'PHONE_REQUIRED', error: 'Enter a phone number so the team can call you.' });
    }
    const phone = cleanPhone(typedPhone);
    if (!phone) return res.status(400).json({ code: 'PHONE_BAD', error: 'Enter a valid phone number.' });
    const message = String(body.message || '').trim().slice(0, 1000) || null;
    const stay = { checkIn, checkOut };
    await calendar.refresh(db, { listingIds: [listingId], unitId: unit?.id ?? null, minutes: 2 });
    if ((await takenStays(db, listingId, unit?.id)).some((b) => overlaps(b, stay))) {
      return res.status(409).json({ code: 'DATES_TAKEN', error: 'These dates are already booked.' });
    }

    const priced = unit || { basePrice: listing.price };
    if (needsCall(priced, nights)) {
      return res.status(400).json({ code: 'CALL_TO_BOOK', error: 'For a stay this long, call us to agree on the price.' });
    }
    // Asked last, so a code is only sent for a booking that can go through
    const checked = await phoneState(db, store, req.user, phone);
    if (checked === 'needed') return res.status(403).json({ code: 'PHONE_UNVERIFIED', error: 'Confirm your phone number first.' });
    const lang = body.lang === 'ar' ? 'ar' : 'fr'; // emails to the guest use the language they booked in
    const total = priceForStay(priced, dayString(checkIn), nights, await calendar.dayPrices(db, listingId, unit?.id, checkIn, checkOut));
    const data = { listingId, unitId: unit?.id ?? null, guestId: req.user.id, checkIn, checkOut, guests, phone, message, lang, total };
    const booking = db
      ? await db.booking.create({ data })
      : store.createBooking({ ...data, checkIn: checkIn.toISOString(), checkOut: checkOut.toISOString() });
    await notifyTeam({
      subject: `Nouvelle réservation : ${listing.title}`,
      replyTo: req.user.email,
      rows: [['Arrivée', dayString(checkIn)], ['Départ', dayString(checkOut)], ['Chambre', unit?.name], ['Nuits', nights], ['Personnes', guests], ['Total', `${data.total} MAD`], ['Message', message], ['De', req.user.name], ['E-mail', req.user.email], ['Téléphone', `${phone}${{ verified: ' (vérifié par WhatsApp)', down: ' (non vérifié : le code n’a pas pu partir)' }[checked] || ''}`]]
    });
    await notifyListingOwner(db, listing, booking, {
      kind: 'NEW',
      nights,
      guest: { name: req.user.name, email: req.user.email, phone }
    });
    return res.status(201).json({ data: { id: booking.id, status: booking.status, nights, total, unitId: data.unitId } });
  } catch (error) { return next(error); }
});

/* ─── BOOKINGS: shared by the team's admin page and the owner's own page ──── */
const BOOKING_STATUSES = new Set(['PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED']);
const CONFLICT = {
  booked: { code: 'DATES_TAKEN', error: 'Ces dates sont déjà confirmées pour un autre client.' },
  closed: { code: 'DATES_CLOSED', error: 'Ces dates sont fermées dans le calendrier. Ouvrez-les d’abord.' }
};

/** The owner of a place, unless the place is still on the team's own account. */
async function listingOwner(db, listing) {
  if (!listing?.sellerId) return null;
  const owner = db
    ? await db.user.findUnique({ where: { id: listing.sellerId }, select: { id: true, name: true, email: true, role: true } })
    : store.findUserById(listing.sellerId);
  // The team already hears about everything through notifyTeam, so no second email
  return owner && owner.role !== 'ADMIN' && owner.email ? owner : null;
}

/** Emails the owner of a place about a booking on it. A failure never breaks the request. */
async function notifyListingOwner(db, listing, booking, { kind, nights, guest }) {
  try {
    const owner = await listingOwner(db, listing);
    if (!owner) return;
    const span = nights ?? Math.round((new Date(booking.checkOut) - new Date(booking.checkIn)) / DAY);
    const room = booking.unitId
      ? (db ? await db.unit.findUnique({ where: { id: booking.unitId }, select: { name: true } }) : store.data.units.find((u) => u.id === booking.unitId))?.name
      : null;
    await sendOwnerBookingEmail({
      to: owner.email,
      lang: OWNER_LANG,
      kind,
      title: `${listing.title || ''}${room ? ` · ${room}` : ''}`,
      from: dayString(booking.checkIn),
      until: dayString(booking.checkOut),
      nights: span,
      guests: booking.guests,
      total: booking.total,
      guestName: guest?.name || '',
      guestPhone: booking.phone || guest?.phone || '',
      guestEmail: guest?.email || '',
      message: booking.message || ''
    });
  } catch (err) {
    console.error('Owner notification failed:', err.message);
  }
}

/**
 * Confirms, declines, cancels or re-opens a booking, and tells the guest.
 * `by` is 'team' when the admin page did it and 'owner' when the owner did:
 * the other side is then told, so nobody answers the same request twice.
 * Returns { conflict: true } when another confirmed stay already holds those nights,
 * and { conflict: true, closed: true } when they are closed in the calendar.
 */
async function changeBookingStatus(db, booking, { status, note, noteField, by }) {
  if (status === 'CONFIRMED' && booking.status !== 'CONFIRMED') {
    // Rooms of a residence are checked one by one; a place without rooms as a whole
    const sameRoom = booking.unitId ? { unitId: booking.unitId } : {};
    const others = db
      ? await db.booking.findMany({ where: { listingId: booking.listingId, ...sameRoom, status: 'CONFIRMED', id: { not: booking.id } } })
      : store.getBookings(booking.listingId, ['CONFIRMED']).filter((b) => b.id !== booking.id && (!booking.unitId || b.unitId === booking.unitId));
    if (others.some((b) => overlaps(b, booking))) return { conflict: true };
    await calendar.refresh(db, { listingIds: [booking.listingId], unitId: booking.unitId ?? null, minutes: 2 });
    const closed = await calendar.closedNights(db, { listingId: booking.listingId, unitId: booking.unitId ?? null, from: booking.checkIn, to: booking.checkOut });
    if (closed.length) return { conflict: true, closed: true };
  }

  const changes = { status, ...(note !== undefined && noteField && { [noteField]: String(note).slice(0, 1000) }) };
  const updated = db ? await db.booking.update({ where: { id: booking.id }, data: changes }) : store.updateBooking(booking.id, changes);

  const listing = db ? booking.listing : store.getListingById(booking.listingId);
  const guest = db ? booking.guest : store.findUserById(booking.guestId);
  const answered = status !== booking.status;

  if (answered && (status === 'CONFIRMED' || status === 'DECLINED')) {
    await sendBookingEmail(status, {
      to: guest?.email,
      lang: booking.lang === 'ar' ? 'ar' : 'fr',
      title: listing?.title || '',
      from: dayString(booking.checkIn),
      until: dayString(booking.checkOut),
      guests: booking.guests,
      total: booking.total
    }).catch(() => {});
  }

  if (answered && by === 'team') {
    await notifyListingOwner(db, listing, { ...booking, status }, { kind: status, guest });
  }
  if (answered && by === 'owner') {
    await notifyTeam({
      subject: `Le propriétaire a répondu : ${listing?.title || ''}`,
      rows: [
        ['Réponse', status],
        ['Bien', listing?.title],
        ['Arrivée', dayString(booking.checkIn)],
        ['Départ', dayString(booking.checkOut)],
        ['Client', guest?.name],
        ['Téléphone', booking.phone || guest?.phone],
        ['Note du propriétaire', changes.ownerNote]
      ]
    });
  }
  return { updated, listing, guest };
}

// The owner of a place sees the booking requests for their own places
app.get('/api/me/received-bookings', requireAuth, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (!db) return res.json({ data: await guests.withScores(db, store.getReceivedBookings(req.user.id)) });
    const bookings = await db.booking.findMany({
      where: { listing: { sellerId: req.user.id } },
      include: {
        guest: { select: { id: true, name: true, email: true, phone: true } },
        listing: { select: { id: true, title: true, city: true, price: true, images: { take: 1, orderBy: { sortOrder: 'asc' } } } },
        unit: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    return res.json({ data: await guests.withScores(db, bookings) });
  } catch (error) { return next(error); }
});

// The owner confirms or declines a booking on their own place, without waiting for the team
app.patch('/api/bookings/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status, ownerNote } = req.body || {};
    if (!BOOKING_STATUSES.has(status)) return res.status(400).json({ error: 'Unknown status.' });
    const id = Number(req.params.id);
    const db = await getPrisma();
    const booking = db
      ? await db.booking.findFirst({ where: { id, listing: { sellerId: req.user.id } }, include: { guest: true, listing: true } })
      : store.findOwnedBooking(id, req.user.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found or unauthorized.' });

    const result = await changeBookingStatus(db, booking, { status, note: ownerNote, noteField: 'ownerNote', by: 'owner' });
    if (result.conflict) return res.status(409).json(CONFLICT[result.closed ? 'closed' : 'booked']);
    return res.json({ data: result.updated });
  } catch (error) { return next(error); }
});

// ─── ADMIN MIDDLEWARE ────────────────────────────────────────────────────────
const requireAdmin = async (req, res, next) => {
  try {
    const user = await authUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    if (user.role !== 'ADMIN') return res.status(403).json({ error: 'Admin access required.' });
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

// Owner space, reviews and the room check after a stay (owner.js)
registerPhoneCodeRoutes(app, {
  getPrisma, store, notifyTeam,
  signedInUser: async (req) => { const user = await authUser(req); return user && !needsConfirmation(user) ? user : null; }
});
// Decorated evenings asked for on a stay page (happyNight.js)
registerHappyNight(app, { getPrisma, store, requireAdmin, notifyTeam });
registerOwnerRoutes(app, { getPrisma, store, requireAuth, requireAdmin, notifyTeam });
// The calendar of every apartment, for the team and the owners (calendar.js)
calendar.register(app, { getPrisma, requireAuth, requireAdmin, ownStay });
// What owners think of their guests, and the team's warnings and blocks (guests.js)
guests.register(app, { getPrisma, requireAuth, requireAdmin, notifyTeam, sendGuestWarning });

// ─── ADMIN ROUTES ─────────────────────────────────────────────────────────────
// All routes under /api/admin require ADMIN role.
// These are the ONLY routes that expose owner/buyer contact details.

app.get('/api/admin/stats', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const [totalListings, publishedListings, pendingListings,
               totalRequests, activeRequests,
               totalOffers, pendingOffers,
               totalContacts, unreadContacts,
               totalUsers, totalBookings, pendingBookings, newHappyNights] = await Promise.all([
          db.listing.count(),
          db.listing.count({ where: { status: 'PUBLISHED' } }),
          db.listing.count({ where: { status: 'DRAFT' } }),
          db.propertyRequest.count(),
          db.propertyRequest.count({ where: { status: 'ACTIVE' } }),
          db.offer.count(),
          db.offer.count({ where: { status: 'PENDING' } }),
          db.contactRequest.count(),
          db.contactRequest.count({ where: { status: 'UNREAD' } }),
          db.user.count({ where: { role: { not: 'ADMIN' } } }),
          db.booking.count(),
          db.booking.count({ where: { status: 'PENDING' } }),
          db.happyNight.count({ where: { status: 'NEW' } })
        ]);
        return res.json({ data: { totalListings, publishedListings, pendingListings, totalRequests, activeRequests, totalOffers, pendingOffers, totalContacts, unreadContacts, totalUsers, totalBookings, pendingBookings, newHappyNights } });
      } catch (dbErr) {
        console.warn('Admin stats Prisma error, falling back to store:', dbErr.message);
      }
    }
    const stats = store.getAdminStats();
    return res.json({ data: stats });
  } catch (error) { return next(error); }
});

app.get('/api/admin/listings', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const listings = await db.listing.findMany({
          include: {
            images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
            seller: { select: { id: true, name: true, email: true, phone: true, phoneVerifiedAt: true } },
            _count: { select: { offers: true, contacts: true, units: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        const data = listings.map(l => {
          let displayStatus = l.status;
          if (l.status === 'PAUSED') displayStatus = 'UNPUBLISHED';
          if (l.status === 'DRAFT') displayStatus = 'PENDING';
          return {
            ...l,
            status: displayStatus,
            owner: l.seller ? { id: l.seller.id, name: l.seller.name, email: l.seller.email, phone: l.seller.phone, phoneVerified: Boolean(l.seller.phoneVerifiedAt) } : null,
            _count: { offers: l._count.offers, inquiries: l._count.contacts },
            unitCount: l._count.units
          };
        });
        return res.json({ data });
      } catch (dbErr) {
        console.warn('Admin listings Prisma error, falling back to store:', dbErr.message);
      }
    }
    const listings = store.getAllListingsAdmin().map(l => {
      let displayStatus = l.status;
      if (l.status === 'PAUSED') displayStatus = 'UNPUBLISHED';
      if (l.status === 'DRAFT') displayStatus = 'PENDING';
      return { ...l, status: displayStatus };
    });
    return res.json({ data: listings });
  } catch (error) { return next(error); }
});

app.patch('/api/admin/listings/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;
    let dbStatus = status;
    if (status === 'UNPUBLISHED') dbStatus = 'PAUSED';
    if (status === 'PENDING') dbStatus = 'DRAFT';

    const db = await getPrisma();
    if (db) {
      try {
        const listing = await db.listing.update({
          where: { id: Number(req.params.id) },
          data: { status: dbStatus }
        });
        let displayStatus = listing.status;
        if (listing.status === 'PAUSED') displayStatus = 'UNPUBLISHED';
        if (listing.status === 'DRAFT') displayStatus = 'PENDING';
        return res.json({ data: { ...listing, status: displayStatus } });
      } catch (dbErr) {
        console.warn('Admin listing status Prisma error, falling back to store:', dbErr.message);
      }
    }
    const listing = store.adminUpdateListingStatus(req.params.id, status);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    return res.json({ data: listing });
  } catch (error) { return next(error); }
});

// ─── EDITING A PLACE: the team edits any listing, an owner edits their own stays ─────
// Prices belong to the team: whatever an owner sends about them is dropped here, before any handler.
const TEAM_ONLY_FIELDS = ['price', 'basePrice', 'pricingRule', 'priceCompare', 'happyNight'];

/** Lets the owner of this stay through; for anyone else the place does not exist */
async function ownStay(req, res, next) {
  try {
    const id = Number(req.params.id);
    const db = await getPrisma();
    const listing = !Number.isInteger(id) ? null
      : db ? await db.listing.findFirst({ where: { id, sellerId: req.user.id, purpose: 'STAY' }, select: { id: true, title: true } })
        : store.data.listings.find((l) => l.id === id && l.sellerId === req.user.id && l.purpose === 'STAY');
    if (!listing) return res.status(404).json({ error: 'Séjour introuvable.' });
    if (req.body && typeof req.body === 'object') for (const key of TEAM_ONLY_FIELDS) delete req.body[key];
    req.ownPlace = { id: listing.id, title: listing.title };
    return next();
  } catch (error) { return next(error); }
}

/** Everything the owner can edit about one of their places */
app.get('/api/me/owner/listings/:id', requireAuth, ownStay, async (req, res, next) => {
  try {
    const db = await getPrisma();
    const { id } = req.ownPlace;
    const listing = db
      ? await db.listing.findUnique({ where: { id }, include: { images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] } } })
      : store.data.listings.find((l) => l.id === id);
    return res.json({ data: { ...listing, unitCount: (await unitsOf(db, id)).length } });
  } catch (error) { return next(error); }
});

// Change the title, description and price of any listing (the photos have their own route below)
const editListing = async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    const listing = db ? await db.listing.findUnique({ where: { id } }) : store.getListingById(id);
    if (!listing) return res.status(404).json({ error: 'Annonce introuvable.' });
    const body = req.body || {};
    const changes = {};
    if (body.title !== undefined) {
      const title = String(body.title || '').trim().slice(0, 140);
      if (!title) return res.status(400).json({ code: 'TITLE_REQUIRED', error: 'Le titre ne peut pas être vide.' });
      changes.title = title;
    }
    if (body.description !== undefined) changes.description = String(body.description || '').trim().slice(0, 5000);
    if (body.price !== undefined) changes.price = clampNumber(body.price, 0, 10000000000) || 0;
    if (body.i18n && typeof body.i18n === 'object') {
      // Only the fields sent change; an empty field falls back to the main text
      const old = listing.i18n && typeof listing.i18n === 'object' ? listing.i18n : {};
      const merged = {};
      for (const lang of ['ar', 'fr']) {
        const entry = { ...(old[lang] || {}) };
        const src = body.i18n[lang];
        if (src && typeof src === 'object') {
          for (const key of ['title', 'description']) {
            if (!(key in src)) continue;
            const text = String(src[key] || '').trim();
            if (text) entry[key] = text; else delete entry[key];
          }
        }
        merged[lang] = entry;
      }
      changes.i18n = listingText(merged) || {};
    }
    const updated = db ? await db.listing.update({ where: { id }, data: changes }) : store.updateListing(id, changes);
    return res.json({ data: updated });
  } catch (error) { return next(error); }
};
app.patch('/api/admin/listings/:id', requireAdmin, editListing);
app.patch('/api/me/owner/listings/:id', requireAuth, ownStay, editListing);

// Replaces the photos, videos and links of a listing, in the order given
const editListingImages = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const urls = (Array.isArray(req.body.images) ? req.body.images : []).map((img) => cleanMediaUrl(img?.url ?? img)).filter(Boolean).slice(0, 40);
    if (!urls.length) return res.status(400).json({ error: 'Ajoutez au moins une photo, une vidéo ou un lien.' });
    const images = urls.map((url, index) => ({ url, sortOrder: index, isPrimary: index === 0 }));

    const db = await getPrisma();
    if (db) {
      if (!await db.listing.findUnique({ where: { id }, select: { id: true } })) return res.status(404).json({ error: 'Listing not found.' });
      const listing = await db.listing.update({
        where: { id },
        data: { images: { deleteMany: { unitId: null }, create: images } },
        include: { images: { orderBy: { sortOrder: 'asc' } } }
      });
      return res.json({ data: listing });
    }
    const listing = store.updateListingImages(id, images);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    return res.json({ data: listing });
  } catch (error) { return next(error); }
};
app.put('/api/admin/listings/:id/images', requireAdmin, editListingImages);
app.put('/api/me/owner/listings/:id/images', requireAuth, ownStay, editListingImages);

// Change the price, guests, discounts, times, rules and equipment of a stay
const editStay = async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    const listing = db ? await db.listing.findUnique({ where: { id } }) : store.getListingById(id);
    if (!listing || listing.purpose !== 'STAY') return res.status(404).json({ error: 'Stay not found.' });
    const body = req.body || {};
    const changes = stayFields(body, { replaceAmenities: true });
    if (body.price !== undefined) changes.price = clampNumber(body.price, 0, 10000000) || 0;
    if (body.maxGuests !== undefined) changes.maxGuests = clampNumber(body.maxGuests, 1, 50, true);
    if (body.priceCompare !== undefined) changes.priceCompare = cleanPriceCompare(body.priceCompare) || [];
    if (body.happyNight !== undefined) changes.happyNight = body.happyNight === true;
    if (body.mapsLink !== undefined) {
      if (!String(body.mapsLink || '').trim()) Object.assign(changes, { latitude: null, longitude: null });
      else {
        const pin = await resolveMapsLink(body.mapsLink);
        if (!pin) return res.status(400).json({ code: 'MAP_LINK', error: 'Lien Google Maps non reconnu : ouvrez le lieu dans Google Maps, touchez « Partager » et collez le lien.' });
        Object.assign(changes, pin);
      }
    }
    const updated = db ? await db.listing.update({ where: { id }, data: changes }) : store.updateListing(id, changes);
    return res.json({ data: updated });
  } catch (error) { return next(error); }
};
app.patch('/api/admin/listings/:id/stay', requireAdmin, editStay);
app.patch('/api/me/owner/listings/:id/stay', requireAuth, ownStay, editStay);

// ─── ADMIN: rooms of a residence ─────────────────────────────────────────────
/** Takes photos off a room (all but those in keep). One that is still shown elsewhere is dropped, the others go back to the residence. */
async function releaseUnitImages(db, listingId, unitId, keep = []) {
  const gone = await db.listingImage.findMany({ where: { unitId, url: { notIn: keep } }, select: { id: true, url: true } });
  for (const { id, url } of gone) {
    const elsewhere = await db.listingImage.findFirst({ where: { listingId, url, id: { not: id } }, select: { id: true } });
    if (elsewhere) await db.listingImage.delete({ where: { id } });
    else await db.listingImage.update({ where: { id }, data: { unitId: null } });
  }
}

/** Puts these photos on a room: a residence photo with the same address moves to the room; a new address is added. */
async function setUnitImages(db, listingId, unitId, urls) {
  const clean = [...new Set(urls.map(u => cleanMediaUrl(u?.url ?? u)).filter(Boolean))].slice(0, 30);
  if (!db) return store.setUnitImages(listingId, unitId, clean);
  // Photos the room no longer uses go back to the residence, unless it already shows them
  await releaseUnitImages(db, listingId, unitId, clean);
  for (const [sortOrder, url] of clean.entries()) {
    // Its own copy first: the same photo may also be on the residence or on another room
    const found = await db.listingImage.findFirst({ where: { listingId, url, unitId }, select: { id: true } })
      || await db.listingImage.findFirst({ where: { listingId, url, unitId: null }, select: { id: true } });
    if (found) await db.listingImage.update({ where: { id: found.id }, data: { unitId, sortOrder, isPrimary: false } });
    else await db.listingImage.create({ data: { listingId, unitId, url, sortOrder } });
  }
  // The residence keeps a cover even when its first photo moved to a room
  if (!await db.listingImage.findFirst({ where: { listingId, unitId: null, isPrimary: true }, select: { id: true } })) {
    const first = await db.listingImage.findFirst({ where: { listingId, unitId: null }, orderBy: { sortOrder: 'asc' }, select: { id: true } });
    if (first) await db.listingImage.update({ where: { id: first.id }, data: { isPrimary: true } });
  }
}

async function adminStay(db, id) {
  const listing = db ? await db.listing.findUnique({ where: { id } }) : store.getListingById(id);
  return listing?.purpose === 'STAY' ? listing : null;
}

const listUnits = async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    if (!await adminStay(db, id)) return res.status(404).json({ error: 'Séjour introuvable.' });
    const rooms = await unitsOf(db, id);
    const counts = db
      ? await db.booking.groupBy({ by: ['unitId'], where: { listingId: id, unitId: { not: null } }, _count: { _all: true } })
      : store.unitBookingCounts(id);
    const byUnit = new Map(counts.map(c => [c.unitId, c._count._all]));
    return res.json({ data: rooms.map(u => ({ ...u, bookingCount: byUnit.get(u.id) || 0 })) });
  } catch (error) { return next(error); }
};
app.get('/api/admin/listings/:id/units', requireAdmin, listUnits);
app.get('/api/me/owner/listings/:id/units', requireAuth, ownStay, listUnits);

const addUnit = async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    if (!await adminStay(db, id)) return res.status(404).json({ error: 'Séjour introuvable.' });
    // Without rooms the place is booked whole: its first room changes how it is sold and priced
    if (req.ownPlace && !(await unitsOf(db, id)).length) return res.status(409).json({ code: 'FIRST_UNIT', error: 'Ce bien se réserve en entier. Contactez l’équipe Atlassi pour le diviser en chambres.' });
    const { data, error } = unitFields(req.body || {});
    if (error) return res.status(400).json({ error });
    const unit = db ? await db.unit.create({ data: { ...data, listingId: id } }) : store.createUnit(id, data);
    if (Array.isArray(req.body?.images)) await setUnitImages(db, id, unit.id, req.body.images);
    const [saved] = (await unitsOf(db, id)).filter(u => u.id === unit.id);
    if (req.ownPlace) {
      await notifyTeam({
        subject: `Nouveau logement à tarifer : ${req.ownPlace.title}`,
        replyTo: req.user.email,
        rows: [['Logement', saved.name], ['Personnes', saved.maxGuests], ['Ajouté par', req.user.name], ['À faire', 'Fixer son prix dans l’administration. En attendant, il s’affiche « prix sur demande ».']]
      });
    }
    return res.status(201).json({ data: saved });
  } catch (error) { return next(error); }
};
app.post('/api/admin/listings/:id/units', requireAdmin, addUnit);
app.post('/api/me/owner/listings/:id/units', requireAuth, ownStay, addUnit);

const editUnit = async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    const unitId = Number(req.params.unitId);
    const rooms = await unitsOf(db, id);
    if (!rooms.some(u => u.id === unitId)) return res.status(404).json({ error: 'Chambre introuvable.' });
    const { data, error } = unitFields(req.body || {}, true);
    if (error) return res.status(400).json({ error });
    if (Object.keys(data).length) {
      if (db) await db.unit.update({ where: { id: unitId }, data });
      else store.updateUnit(unitId, data);
    }
    if (Array.isArray(req.body?.images)) await setUnitImages(db, id, unitId, req.body.images);
    const [saved] = (await unitsOf(db, id)).filter(u => u.id === unitId);
    return res.json({ data: saved });
  } catch (error) { return next(error); }
};
app.patch('/api/admin/listings/:id/units/:unitId', requireAdmin, editUnit);
app.patch('/api/me/owner/listings/:id/units/:unitId', requireAuth, ownStay, editUnit);

// A room with bookings is paused, not deleted, so past stays keep their room
const removeUnit = async (req, res, next) => {
  try {
    const db = await getPrisma();
    const id = Number(req.params.id);
    const unitId = Number(req.params.unitId);
    const rooms = await unitsOf(db, id);
    if (!rooms.some(u => u.id === unitId)) return res.status(404).json({ error: 'Chambre introuvable.' });
    if (req.ownPlace && rooms.length === 1) return res.status(409).json({ code: 'LAST_UNIT', error: 'C’est le dernier logement : mettez-le en pause au lieu de le supprimer.' });
    const used = db ? await db.booking.count({ where: { unitId } }) : store.unitBookingCounts(id).find(c => c.unitId === unitId)?._count._all || 0;
    if (used) return res.status(409).json({ code: 'UNIT_HAS_BOOKINGS', error: 'Cette chambre a des réservations : mettez-la en pause au lieu de la supprimer.' });
    if (db) {
      await releaseUnitImages(db, id, unitId);
      await db.unit.delete({ where: { id: unitId } });
    }
    else store.deleteUnit(unitId);
    return res.json({ data: { id: unitId } });
  } catch (error) { return next(error); }
};
app.delete('/api/admin/listings/:id/units/:unitId', requireAdmin, removeUnit);
app.delete('/api/me/owner/listings/:id/units/:unitId', requireAuth, ownStay, removeUnit);

app.patch('/api/admin/listings/:id/featured', requireAdmin, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const existing = await db.listing.findUnique({ where: { id: Number(req.params.id) } });
        if (!existing) return res.status(404).json({ error: 'Listing not found.' });
        const listing = await db.listing.update({
          where: { id: existing.id },
          data: { isFeatured: !existing.isFeatured }
        });
        return res.json({ data: listing });
      } catch (dbErr) {
        console.warn('Admin listing featured Prisma error, falling back to store:', dbErr.message);
      }
    }
    const listing = store.adminToggleListingFeatured(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    return res.json({ data: listing });
  } catch (error) { return next(error); }
});

// Hands a listing over to its real owner, so bookings and offers reach them directly.
// An owner without an account gets one, plus an invitation to set their own password.
app.post('/api/admin/listings/:id/owner', requireAdmin, async (req, res, next) => {
  try {
    const { name, email, phone, lang } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Adresse e-mail du propriétaire invalide.' });
    }
    if (normalizedEmail === ADMIN_EMAIL) {
      return res.status(400).json({ error: 'Indiquez l’adresse du propriétaire, pas celle de l’équipe.' });
    }

    const id = Number(req.params.id);
    const db = await getPrisma();
    const listing = db ? await db.listing.findUnique({ where: { id } }) : store.getListingById(id);
    if (!listing) return res.status(404).json({ error: 'Annonce introuvable.' });

    let owner = db
      ? await db.user.findUnique({ where: { email: normalizedEmail } })
      : store.findUserByEmail(normalizedEmail);
    let invited = false;

    if (!owner) {
      if (!String(name || '').trim()) {
        return res.status(400).json({ code: 'NAME_REQUIRED', error: 'Le nom du propriétaire est nécessaire pour ouvrir son compte.' });
      }
      if (!emailEnabled()) {
        return res.status(503).json({ code: 'EMAIL_OFF', error: 'L’invitation passe par e-mail : réglez RESEND_API_KEY ou GMAIL_USER.' });
      }
      // A password nobody knows: the owner chooses their own through the invitation link
      const placeholder = crypto.randomBytes(24).toString('hex');
      owner = db
        ? await db.user.create({
            data: {
              name: String(name).trim(),
              email: normalizedEmail,
              phone: String(phone || '').trim() || null,
              password: hashPassword(placeholder),
              emailVerifiedAt: new Date()
            }
          })
        : store.updateUser(
            store.createUser({ name: String(name).trim(), email: normalizedEmail, phone, password: placeholder }).id,
            { emailVerifiedAt: new Date().toISOString() }
          );
      invited = true;
    }
    if (owner.role === 'ADMIN') return res.status(400).json({ error: 'Ce compte est celui de l’équipe.' });

    const updated = db
      ? await db.listing.update({ where: { id }, data: { sellerId: owner.id } })
      : store.setListingOwner(id, owner.id);
    if (!updated) return res.status(404).json({ error: 'Annonce introuvable.' });

    if (invited) {
      try {
        await mailAccountLink(db, 'invite', owner, lang === 'fr' ? 'fr' : OWNER_LANG);
      } catch (err) {
        console.error('Owner invitation failed:', err.message);
        return res.status(502).json({
          code: 'INVITE_EMAIL_FAILED',
          error: 'Le propriétaire est enregistré, mais l’invitation n’est pas partie. Utilisez « mot de passe oublié » depuis son adresse.'
        });
      }
    }

    return res.json({
      data: { listingId: id, owner: { id: owner.id, name: owner.name, email: owner.email, phone: owner.phone }, invited }
    });
  } catch (error) { return next(error); }
});

app.delete('/api/admin/listings/:id', requireAdmin, async (req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        await db.listing.delete({ where: { id: Number(req.params.id) } });
        return res.json({ data: { success: true } });
      } catch (dbErr) {
        console.warn('Admin listing delete Prisma error, falling back to store:', dbErr.message);
      }
    }
    const success = store.adminDeleteListing(req.params.id);
    if (!success) return res.status(404).json({ error: 'Listing not found.' });
    return res.json({ data: { success: true } });
  } catch (error) { return next(error); }
});

app.get('/api/admin/requests', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const requests = await db.propertyRequest.findMany({
          include: {
            requester: { select: { id: true, name: true, email: true, phone: true, phoneVerifiedAt: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        const data = requests.map(r => ({
          ...r,
          requester: r.requester ? { id: r.requester.id, name: r.requester.name, email: r.requester.email, phone: r.requester.phone, phoneVerified: Boolean(r.requester.phoneVerifiedAt) } : null
        }));
        return res.json({ data });
      } catch (dbErr) {
        console.warn('Admin requests Prisma error, falling back to store:', dbErr.message);
      }
    }
    const requests = store.getAllRequestsAdmin();
    return res.json({ data: requests });
  } catch (error) { return next(error); }
});

app.patch('/api/admin/requests/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;
    const db = await getPrisma();
    if (db) {
      try {
        const request = await db.propertyRequest.update({
          where: { id: Number(req.params.id) },
          data: { status }
        });
        return res.json({ data: request });
      } catch (dbErr) {
        console.warn('Admin request status Prisma error, falling back to store:', dbErr.message);
      }
    }
    const request = store.adminUpdateRequestStatus(req.params.id, status);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    return res.json({ data: request });
  } catch (error) { return next(error); }
});

app.get('/api/admin/offers', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const offers = await db.offer.findMany({
          include: {
            buyer: { select: { id: true, name: true, email: true, phone: true } },
            listing: {
              include: {
                images: { where: { isPrimary: true }, take: 1 },
                seller: { select: { id: true, name: true, email: true, phone: true } }
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        });
        const data = offers.map(o => ({
          ...o,
          buyer: o.buyer,
          listing: o.listing ? {
            id: o.listing.id,
            title: o.listing.title,
            city: o.listing.city,
            price: o.listing.price,
            purpose: o.listing.purpose,
            images: o.listing.images
          } : null,
          owner: o.listing?.seller || null
        }));
        return res.json({ data });
      } catch (dbErr) {
        console.warn('Admin offers Prisma error, falling back to store:', dbErr.message);
      }
    }
    const offers = store.getAllOffersAdmin();
    return res.json({ data: offers });
  } catch (error) { return next(error); }
});

app.patch('/api/admin/offers/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status, adminNote } = req.body;
    const db = await getPrisma();
    if (db) {
      try {
        const offer = await db.offer.update({
          where: { id: Number(req.params.id) },
          data: { status, ...(adminNote !== undefined && { ownerResponse: adminNote }) }
        });
        return res.json({ data: offer });
      } catch (dbErr) {
        console.warn('Admin offer status Prisma error, falling back to store:', dbErr.message);
      }
    }
    const offer = store.adminUpdateOfferStatus(req.params.id, status, adminNote);
    if (!offer) return res.status(404).json({ error: 'Offer not found.' });
    return res.json({ data: offer });
  } catch (error) { return next(error); }
});

app.get('/api/admin/bookings', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (!db) return res.json({ data: store.getAllBookingsAdmin() });
    const bookings = await db.booking.findMany({
      include: {
        guest: { select: { id: true, name: true, email: true, phone: true } },
        listing: { select: { id: true, title: true, city: true, price: true, images: { where: { isPrimary: true }, take: 1 } } },
        unit: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    return res.json({ data: bookings });
  } catch (error) { return next(error); }
});

app.patch('/api/admin/bookings/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status, adminNote } = req.body || {};
    if (!BOOKING_STATUSES.has(status)) return res.status(400).json({ error: 'Unknown status.' });
    const id = Number(req.params.id);
    const db = await getPrisma();
    const booking = db
      ? await db.booking.findUnique({ where: { id }, include: { guest: true, listing: true } })
      : store.findBooking(id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const result = await changeBookingStatus(db, booking, { status, note: adminNote, noteField: 'adminNote', by: 'team' });
    if (result.conflict) return res.status(409).json(CONFLICT[result.closed ? 'closed' : 'booked']);
    return res.json({ data: result.updated });
  } catch (error) { return next(error); }
});

app.get('/api/admin/contacts', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const contacts = await db.contactRequest.findMany({
          include: {
            sender: { select: { id: true, name: true, email: true, phone: true } },
            recipient: { select: { id: true, name: true, email: true, phone: true } },
            listing: { include: { images: { where: { isPrimary: true }, take: 1 } } }
          },
          orderBy: { createdAt: 'desc' }
        });
        const data = contacts.map(c => ({
          ...c,
          sender: c.sender,
          recipient: c.recipient,
          listing: c.listing ? { id: c.listing.id, title: c.listing.title, city: c.listing.city, images: c.listing.images } : null
        }));
        return res.json({ data });
      } catch (dbErr) {
        console.warn('Admin contacts Prisma error, falling back to store:', dbErr.message);
      }
    }
    const contacts = store.getAllContactsAdmin();
    return res.json({ data: contacts });
  } catch (error) { return next(error); }
});

app.patch('/api/admin/contacts/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status, adminNote } = req.body;
    const db = await getPrisma();
    if (db) {
      try {
        const contact = await db.contactRequest.update({
          where: { id: Number(req.params.id) },
          data: { status }
        });
        return res.json({ data: contact });
      } catch (dbErr) {
        console.warn('Admin contact status Prisma error, falling back to store:', dbErr.message);
      }
    }
    const contact = store.adminUpdateContactStatus(req.params.id, status, adminNote);
    if (!contact) return res.status(404).json({ error: 'Contact not found.' });
    return res.json({ data: contact });
  } catch (error) { return next(error); }
});

app.get('/api/admin/users', requireAdmin, async (_req, res, next) => {
  try {
    const db = await getPrisma();
    if (db) {
      try {
        const users = await db.user.findMany({
          where: { role: { not: 'ADMIN' } },
          include: {
            _count: { select: { listings: true, offers: true, requests: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        const data = users.map(u => ({
          id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
          phoneVerified: Boolean(u.phoneVerifiedAt),
          listingsCount: u._count.listings,
          offersCount: u._count.offers,
          requestsCount: u._count.requests,
          createdAt: u.createdAt
        }));
        return res.json({ data });
      } catch (dbErr) {
        console.warn('Admin users Prisma error, falling back to store:', dbErr.message);
      }
    }
    const users = store.getAllUsersAdmin();
    return res.json({ data: users });
  } catch (error) { return next(error); }
});

/* ─── File Upload Route ──────────────────────────────────── */
(function setupUpload() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const uploadsDir = isServerless ? path.join('/tmp', 'atlassi-uploads') : path.join(__dirname, 'uploads');
  try {
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  } catch (err) {
    console.warn('Could not create uploads directory:', err.message);
  }

  // Serve uploaded files statically
  app.use('/uploads', express.static(uploadsDir));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: isServerless ? 8 * 1024 * 1024 : 50 * 1024 * 1024
    },
    fileFilter: (_req, file, cb) => {
      const allowed = /^(image|video)\//;
      if (allowed.test(file.mimetype)) return cb(null, true);
      cb(new Error('Only images and videos are allowed'));
    }
  });

  const persistUploadedFile = async (file) => {
    if (!file?.buffer?.length) return '';

    const ext = path.extname(file.originalname || '').toLowerCase();
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

    // Preferred: Vercel Blob (persistent, CDN-served, works across all instances).
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const { put } = await import('@vercel/blob');
      const blob = await put(filename, file.buffer, {
        access: 'public',
        contentType: file.mimetype,
        token: process.env.BLOB_READ_WRITE_TOKEN
      });
      return blob.url;
    }

    // No object storage configured (e.g. Vercel without Blob, or a local server
    // sharing the same database as production). Embed the bytes directly so the
    // image works no matter which host reads the record — serverless disk is
    // ephemeral, so a /uploads path would 404 on the deployed site.
    const isVideo = (file.mimetype || '').startsWith('video/');
    const limit = (isVideo ? 7 : 6) * 1024 * 1024;
    if (file.size > limit) {
      throw new Error(
        isVideo
          ? 'Vidéo trop volumineuse. Utilisez une vidéo plus courte ou activez le stockage Vercel Blob.'
          : 'Photo trop volumineuse. Réduisez la taille de l’image ou activez le stockage Vercel Blob.'
      );
    }
    return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
  };

  // Paste a link: the real post behind it, plus its title and cover when the network shares them
  app.post('/api/admin/link-preview', requireAdmin, async (req, res, next) => {
    try {
      const preview = await previewLink(req.body?.url);
      if (!preview) return res.status(400).json({ error: 'Lien non reconnu. Collez le lien d’une publication Instagram, TikTok, YouTube ou Facebook.' });
      const coverUrl = preview.cover ? await persistUploadedFile(preview.cover) : '';
      return res.json({ data: { ...preview.link, title: preview.title, coverUrl } });
    } catch (error) {
      return next(error);
    }
  });

  // Large videos go straight from the phone to Vercel Blob: requests through the site stop at about 4 MB
  app.get('/api/upload/direct', requireAdmin, (_req, res) => res.json({ data: { enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN) } }));

  app.post('/api/upload/direct', async (req, res) => {
    try {
      const { handleUpload } = await import('@vercel/blob/client');
      const result = await handleUpload({
        request: req,
        body: req.body,
        token: process.env.BLOB_READ_WRITE_TOKEN,
        onBeforeGenerateToken: async (_pathname, clientPayload) => {
          const user = await authUser({ headers: { authorization: `Bearer ${clientPayload || ''}` } });
          if (user?.role !== 'ADMIN') throw new Error('Admin access required.');
          return { allowedContentTypes: ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'], maximumSizeInBytes: 300 * 1024 * 1024, addRandomSuffix: true, tokenPayload: '' };
        },
        onUploadCompleted: async () => {}
      });
      return res.json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  });

  app.post('/api/upload', requireAuth, (req, res, next) => {
    upload.any()(req, res, async (err) => {
      if (err) {
        console.error('Upload Error:', err);
        return res.status(400).json({ error: err.message || 'Error uploading file' });
      }
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
      }
      try {
        const relativeUrls = (await Promise.all(req.files.map((f) => persistUploadedFile(f)))).filter(Boolean);

        return res.json({
          url: relativeUrls[0],
          urls: relativeUrls,
          data: relativeUrls.map((u) => ({ url: u }))
        });
      } catch (uploadErr) {
        console.error('Upload persist error:', uploadErr);
        return res.status(400).json({ error: uploadErr.message || 'Error saving uploaded file' });
      }
    });
  });
})();

// Error handling middleware
app.use((error, _req, res, _next) => {
  console.error('API Error:', error);
  const isProd = process.env.NODE_ENV === 'production';
  const status = error.status || error.statusCode || 500;
  res.status(status).json({
    error: isProd && status === 500
      ? 'An unexpected server error occurred. Please try again.'
      : (error.message || 'Something went wrong while processing your request.')
  });
});

export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Atlassi API running on port ${PORT} (${hasDatabase ? 'database' : 'persistent store'} mode)`);
  });
}
