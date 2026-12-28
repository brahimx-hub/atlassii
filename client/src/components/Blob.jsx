import { AnimatePresence, motion } from 'framer-motion';

/** Organic picture shapes, drawn in a 0-1 box so they stretch with their place */
const SHAPES = {
  wide: 'M.06 .06C.13 0 .2 .07 .32 .055C.46 .035 .56 -.005 .68 .012C.78 .03 .76 .14 .83 .2C.9 .26 .985 .24 .99 .36C.995 .47 .93 .5 .94 .6C.95 .72 1 .78 .985 .88C.97 .98 .87 .96 .78 .965C.66 .97 .6 1 .48 .985C.34 .965 .25 .93 .14 .965C.05 .985 0 .94 .012 .84C.025 .7 .04 .6 .022 .42C.01 .28 -.01 .12 .06 .06Z',
  tall: 'M.08 .03C.2 0 .32 .035 .5 .03C.68 .025 .8 -.005 .92 .03C1.01 .06 .985 .2 .98 .34C.975 .5 1 .62 .99 .8C.985 .95 .94 .99 .82 .975C.66 .955 .56 .96 .42 .985C.28 1 .16 .99 .07 .965C-.01 .94 .015 .8 .02 .64C.025 .48 0 .36 .01 .2C.015 .08 .03 .045 .08 .03Z',
  drop: 'M.5 .01C.75 0 .95 .12 .98 .36C1 .55 .97 .8 .8 .93C.62 1.03 .3 1 .13 .88C-.02 .76 0 .6 .1 .5C.2 .4 .18 .3 .22 .18C.27 .06 .38 .015 .5 .01Z',
};

/** A picture cut to one of the shapes, with a thick white edge. It mirrors with the reading direction; its content does not. */
export function Blob({ shape, id, src, eager = false, imgClass = '', veil = '', className = '', style, children }) {
  return (
    <div className={`relative ${className}`} style={style}>
      <div className="absolute inset-0 rtl:-scale-x-100" aria-hidden="true">
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="blob-frame absolute inset-0 w-full h-full overflow-visible">
          <defs><clipPath id={id} clipPathUnits="objectBoundingBox"><path d={SHAPES[shape]} /></clipPath></defs>
          <path d={SHAPES[shape]} fill="#fffdf9" />
        </svg>
        <div className="absolute inset-2 sm:inset-2.5 overflow-hidden" style={{ clipPath: `url(#${id})` }}>
          {/* A new picture fades in over the one before. Lazy: the shape hidden at this screen size loads nothing. */}
          <AnimatePresence initial={false}>
            <motion.div key={src} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0.99 }} transition={{ duration: 1.1, ease: 'easeInOut' }}>
              <img src={src} alt="" fetchPriority={eager ? 'high' : 'auto'} loading="lazy" className={`drift w-full h-full object-cover ${imgClass}`} />
              {veil && <div className={`absolute inset-0 ${veil}`} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="relative h-full">{children}</div>
    </div>
  );
}

export default Blob;
