import { resolveMediaUrl, isImageMedia, isSocialMedia, isVideoFile } from './mediaUrl';

/** Designed covers come as a pair: name-wide.jpg for computers and name-tall.jpg for phones. */
export const tallCover = (src) => (/\/media\/homes\/[\w.-]+-wide\.jpg$/.test(src || '') ? src.replace(/-wide\.jpg$/, '-tall.jpg') : '');

/** What represents a listing: its main photo, else its own video, else null (a link has no picture of its own). */
export function listingCover(listing) {
  const media = listing.images || [];
  const photos = media.filter((item) => isImageMedia(item.url));
  const photo = photos.find((item) => item.isPrimary) || photos[0];
  if (photo) return { kind: 'photo', src: resolveMediaUrl(photo.url) };
  const video = media.find((item) => isVideoFile(item.url));
  // #t shows a frame of the video instead of a black box
  return video ? { kind: 'video', src: `${resolveMediaUrl(video.url)}#t=0.5` } : null;
}

export function listingHasVideo(listing) {
  return Boolean(listing.instagramVideoUrl) || (listing.images || []).some((item) => isVideoFile(item.url) || isSocialMedia(item.url));
}

/** The first video file uploaded for a listing: it plays on the site itself, unlike a link. */
export function listingVideoSrc(listing) {
  const video = (listing.images || []).find((item) => isVideoFile(item.url));
  return video ? resolveMediaUrl(video.url) : '';
}
