import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { baseMap } from '../lib/map';

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Every stay with a pin, shown as its price; a tap opens the place */
export default function StayMap({ stays, onOpen, priceOf, label }) {
  const box = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const openRef = useRef(onOpen);
  useEffect(() => { openRef.current = onOpen; }, [onOpen]);

  useEffect(() => {
    const map = baseMap(box.current);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    return () => map.remove();
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    layer.clearLayers();
    const pinned = stays.filter((s) => s.latitude != null && s.longitude != null);
    pinned.forEach((stay) => {
      const icon = L.divIcon({
        className: '',
        html: `<span class="stay-pin">${escapeHtml(priceOf(stay))}</span>`,
        iconSize: null,
      });
      L.marker([stay.latitude, stay.longitude], { icon, title: stay.title, keyboard: true })
        .on('click', () => openRef.current(stay))
        .addTo(layer);
    });
    if (pinned.length === 1) map.setView([pinned[0].latitude, pinned[0].longitude], 15);
    else if (pinned.length > 1) map.fitBounds(pinned.map((s) => [s.latitude, s.longitude]), { padding: [48, 48], maxZoom: 16 });
  }, [stays, priceOf]);

  return <div ref={box} role="region" aria-label={label} className="relative z-0 h-[60vh] min-h-80 w-full rounded-3xl overflow-hidden border border-line" />;
}
