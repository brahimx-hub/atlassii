import { isSocialHost, parseSocialLink } from '../shared/socialLink.js';

const get = (url, options = {}) => fetch(url, {
  signal: AbortSignal.timeout(6000),
  headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-preview)' },
  ...options
});

/** Follows a "share" link to the real post. Every hop must stay on a known social network. */
async function followShareLink(url) {
  let current = url;
  for (let hop = 0; hop < 5; hop += 1) {
    const { protocol, hostname, port } = new URL(current);
    if (protocol !== 'https:' || port || !isSocialHost(hostname.toLowerCase())) return null;
    const res = await get(current, { redirect: 'manual' });
    await res.body?.cancel();
    const next = res.headers.get('location');
    if (!next) return null;
    current = new URL(next, current).href;
    const link = parseSocialLink(current);
    if (link && !link.short) return link;
  }
  return null;
}

const OEMBED = {
  youtube: 'https://www.youtube.com/oembed?format=json&url=',
  tiktok: 'https://www.tiktok.com/oembed?url='
};
const COVER_HOSTS = /(^|\.)(ytimg\.com|tiktokcdn(-[a-z]+)?\.com)$/;
const COVER_MAX = 3 * 1024 * 1024;

async function readCover(address) {
  const url = new URL(address);
  if (url.protocol !== 'https:' || !COVER_HOSTS.test(url.hostname)) return null;
  const res = await get(url, { redirect: 'error' });
  const mimetype = (res.headers.get('content-type') || '').split(';')[0];
  if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(mimetype)) return null;
  const buffer = Buffer.from(await res.arrayBuffer());
  return buffer.length && buffer.length <= COVER_MAX ? { buffer, mimetype, size: buffer.length, originalname: `cover.${mimetype.split('/')[1]}` } : null;
}

/** { link, title, cover } or null when the address is not a post we can use. Title and cover are extras: they may be missing. */
export async function previewLink(text) {
  let link = parseSocialLink(text);
  if (link?.short) link = await followShareLink(link.url).catch(() => null) || link;
  if (!link) return null;

  let title = '';
  let cover = null;
  if (OEMBED[link.provider] && !link.short) {
    try {
      const res = await get(OEMBED[link.provider] + encodeURIComponent(link.url));
      if (res.ok) {
        const info = await res.json();
        title = String(info.title || '').trim().slice(0, 300);
        if (info.thumbnail_url) cover = await readCover(info.thumbnail_url);
      }
    } catch {
      // the link still works without them
    }
  }
  return { link, title, cover };
}
