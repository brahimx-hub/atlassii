/**
 * Reads a link to a post on Instagram, TikTok, YouTube or Facebook.
 * Used by the server (what gets saved) and the site (how it plays), so only known
 * addresses are ever stored or framed. Pasted embed codes work too: the link inside is used.
 */

const is = (host, domain) => host === domain || host.endsWith(`.${domain}`);

export const SOCIAL_HOSTS = ['instagram.com', 'instagr.am', 'tiktok.com', 'youtube.com', 'youtu.be', 'youtube-nocookie.com', 'facebook.com', 'fb.watch'];

export const isSocialHost = (host) => SOCIAL_HOSTS.some((domain) => is(host, domain));

function readUrl(url) {
  const host = url.hostname.toLowerCase();
  const path = url.pathname;
  const short = (provider) => ({ provider, url: `https://${host}${path}${url.search}`, embedUrl: null, short: true });

  if (is(host, 'instagram.com') || is(host, 'instagr.am')) {
    if (path.startsWith('/share/')) return short('instagram');
    const post = path.match(/\/(p|reels?|tv)\/([\w-]{5,})/);
    if (!post) return null;
    const link = `https://www.instagram.com/${post[1] === 'p' ? 'p' : 'reel'}/${post[2]}/`;
    return { provider: 'instagram', url: link, embedUrl: `${link}embed/`, vertical: true };
  }

  if (is(host, 'tiktok.com')) {
    const post = path.match(/\/(@[\w.-]+)\/(video|photo)\/(\d{8,})/);
    if (post) {
      return {
        provider: 'tiktok',
        url: `https://www.tiktok.com/${post[1]}/${post[2]}/${post[3]}`,
        embedUrl: post[2] === 'photo' ? `https://www.tiktok.com/embed/v2/${post[3]}` : `https://www.tiktok.com/player/v1/${post[3]}?autoplay=1&muted=1&loop=1&rel=0`,
        vertical: true
      };
    }
    return /^(vm|vt)\./.test(host) || path.startsWith('/t/') ? short('tiktok') : null;
  }

  if (is(host, 'youtube.com') || is(host, 'youtu.be') || is(host, 'youtube-nocookie.com')) {
    const found = is(host, 'youtu.be') ? path.slice(1) : url.searchParams.get('v') || path.match(/\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    const id = found?.match(/^[\w-]{11}/)?.[0];
    if (!id) return null;
    const vertical = path.startsWith('/shorts/');
    return {
      provider: 'youtube',
      url: vertical ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1&rel=0`,
      vertical
    };
  }

  if (is(host, 'fb.watch')) return short('facebook');
  if (is(host, 'facebook.com')) {
    if (path.startsWith('/share/')) return short('facebook');
    const id = path.match(/\/(?:reel|videos)\/(?:[^/]+\/)?(\d{6,})/)?.[1] || (path.startsWith('/watch') && url.searchParams.get('v')?.match(/^\d{6,}$/)?.[0]);
    if (id) {
      const vertical = path.includes('/reel/');
      const link = vertical ? `https://www.facebook.com/reel/${id}` : `https://www.facebook.com/watch/?v=${id}`;
      return { provider: 'facebook', url: link, embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(link)}&show_text=false&autoplay=true&mute=1`, vertical };
    }
    // Other posts open on Facebook itself
    return /\/(posts|permalink|photo|groups)/.test(path) || path.startsWith('/story.php')
      ? { provider: 'facebook', url: `https://www.facebook.com${path}${url.search}`, embedUrl: null }
      : null;
  }
  return null;
}

/** Returns { provider, url, embedUrl, vertical, short } or null. */
export function parseSocialLink(text) {
  const value = String(text || '').slice(0, 20000);
  if (!value || value.startsWith('data:')) return null;
  const links = value.match(/(?:https?:\/\/|(?<![\w.@-]))(?:[\w-]+\.)*(?:instagram\.com|instagr\.am|tiktok\.com|youtube\.com|youtube-nocookie\.com|youtu\.be|facebook\.com|fb\.watch)\/[^\s"'<>\\]+/gi) || [];
  for (const link of links) {
    try {
      const found = readUrl(new URL(link.replace(/^(?!https?:\/\/)/i, 'https://').replace(/&amp;/g, '&')));
      if (found) return found;
    } catch {
      // not a usable address, try the next one
    }
  }
  return null;
}

/** What may be saved in a gallery: a known social link, or an uploaded photo or video. Anything else is dropped. */
export function cleanMediaUrl(value) {
  const url = String(value || '').trim();
  if (/^data:(image|video)\/[\w.+-]+;base64,/.test(url) || /^\/(uploads|media\/homes)\/[\w.-]+$/.test(url)) return url;
  const social = parseSocialLink(url);
  if (social) return social.url;
  return /^https:\/\/[^\s"'<>]+$/.test(url) ? url : '';
}
