import crypto from 'node:crypto';

/** Public "Client ID" of the site at Google (not a secret). An empty GOOGLE_CLIENT_ID hides Google sign-in. */
const SITE_CLIENT_ID = '1025967065293-6hck4c18mj1eo219q1etrlopj39rj23q.apps.googleusercontent.com';
export const googleClientId = () => (process.env.GOOGLE_CLIENT_ID ?? SITE_CLIENT_ID).trim();

const KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const CLOCK_SKEW = 60; // seconds
let cache = { keys: [], fetchedAt: 0 };

/** Google changes its keys now and then: an unknown one is looked up again, at most once a minute */
async function googleKey(kid) {
  const age = Date.now() - cache.fetchedAt;
  const known = cache.keys.find((k) => k.kid === kid);
  if (known && age < 60 * 60 * 1000) return known;
  if (age > 60 * 1000) {
    const res = await fetch(KEYS_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Google keys: ${res.status}`);
    cache = { keys: (await res.json()).keys || [], fetchedAt: Date.now() };
  }
  return cache.keys.find((k) => k.kid === kid) || null;
}

const decode = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/** The person in a Google ID token, or null when the token was not made by Google for this site, or is too old */
export async function readGoogleToken(credential) {
  const clientId = googleClientId();
  if (!clientId || typeof credential !== 'string' || credential.length > 5000) return null;
  const parts = credential.split('.');
  if (parts.length !== 3) return null;

  let header;
  let claims;
  try {
    [header, claims] = [decode(parts[0]), decode(parts[1])];
  } catch {
    return null;
  }
  if (header?.alg !== 'RS256' || !header.kid || !claims) return null;

  const jwk = await googleKey(header.kid);
  if (!jwk) return null;
  const signed = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  const now = Date.now() / 1000;
  if (!signed || claims.aud !== clientId || !ISSUERS.has(claims.iss) || !(claims.exp > now - CLOCK_SKEW)) return null;
  if (!claims.sub || !claims.email || claims.email_verified !== true) return null;

  const email = String(claims.email).trim().toLowerCase();
  return {
    googleId: String(claims.sub),
    email,
    name: String(claims.name || email.split('@')[0]).trim().slice(0, 120),
    // Only then is Google itself in charge of the address, so it proves who owns an existing account
    ownsAddress: email.endsWith('@gmail.com') || Boolean(claims.hd)
  };
}
