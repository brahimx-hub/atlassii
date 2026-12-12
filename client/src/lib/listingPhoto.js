import { resolveMediaUrl, isImageMedia } from './mediaUrl';

const FALLBACK = 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=85&w=1200';

/** The photo that represents a listing: the primary image, else the first one that is not a video. */
export function listingPhoto(listing) {
  const photos = (listing.images || []).filter((img) => isImageMedia(img.url));
  const photo = photos.find((img) => img.isPrimary) || photos[0];
  return photo ? resolveMediaUrl(photo.url) : FALLBACK;
}
