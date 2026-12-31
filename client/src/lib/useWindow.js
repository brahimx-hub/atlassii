import { useEffect } from 'react';

/** What every window over the page does: the page behind stays still, Escape closes, Tab stays inside. */
export function useWindow(box, onClose, paused = false) {
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; before?.focus?.({ preventScroll: true }); };
  }, [box]);

  useEffect(() => {
    if (paused) return undefined;
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const stops = [...box.current.querySelectorAll('a[href], button:not(:disabled), input, select, textarea')].filter((el) => el.offsetParent);
      const edge = e.shiftKey ? stops[0] : stops.at(-1);
      if (document.activeElement === edge || !box.current.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [box, paused, onClose]);
}
