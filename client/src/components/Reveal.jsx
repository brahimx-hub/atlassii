import { useEffect, useRef, useState } from 'react';

/** Its content rises softly into place the first time it comes on screen */
export function Reveal({ delay = 0, className = '', children }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen) return undefined;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setSeen(true); }, { rootMargin: '0px 0px -7% 0px' });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [seen]);
  return <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`reveal ${seen ? 'reveal-in' : ''} ${className}`}>{children}</div>;
}

export default Reveal;
