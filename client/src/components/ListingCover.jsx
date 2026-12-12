/** The picture of a listing, with its tall version on phones when there is one. Without one it shows the Atlassi doorway, never a photo of another home. */
export function ListingCover({ cover, tall = '', className = '' }) {
  if (tall) {
    return (
      <picture>
        <source media="(max-width: 639px)" srcSet={tall} />
        <img src={cover.src} alt="" loading="lazy" className={`object-cover ${className}`} />
      </picture>
    );
  }
  if (cover?.kind === 'photo') return <img src={cover.src} alt="" loading="lazy" className={`object-cover ${className}`} />;
  if (cover?.kind === 'video') {
    return <video src={cover.src} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" className={`object-cover pointer-events-none ${className}`} />;
  }
  return (
    <span className={`flex items-end justify-center bg-brand ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 60" className="h-3/5 text-brand-soft">
        <path d="M4 60V32a28 28 0 0 1 56 0v28H46V34a14 14 0 0 0-28 0v26H4Z" fill="currentColor" />
        <circle cx="32" cy="43" r="7" className="fill-saffron" />
      </svg>
    </span>
  );
}

export default ListingCover;
