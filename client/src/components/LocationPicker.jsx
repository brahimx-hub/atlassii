import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { baseMap } from '../lib/map';

const pinIcon = () => L.divIcon({ className: '', html: '<span class="place-pin"></span>', iconSize: [28, 28], iconAnchor: [14, 28] });

/** Tap the map to show where the place is; the pin can be dragged */
export default function LocationPicker({ latitude, longitude, onChange, help, removeLabel }) {
  const box = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const changeRef = useRef(onChange);
  useEffect(() => { changeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    const map = baseMap(box.current);
    mapRef.current = map;
    const report = (ll) => changeRef.current({ latitude: +ll.lat.toFixed(6), longitude: +ll.lng.toFixed(6) });
    map.on('click', (e) => report(e.latlng));
    markerRef.current = L.marker([0, 0], { icon: pinIcon(), draggable: true })
      .on('dragend', (e) => report(e.target.getLatLng()));
    return () => map.remove();
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (latitude == null || longitude == null) { marker.remove(); return; }
    marker.setLatLng([latitude, longitude]);
    if (!map.hasLayer(marker)) { marker.addTo(map); map.setView([latitude, longitude], Math.max(map.getZoom(), 15)); }
  }, [latitude, longitude]);

  return (
    <div>
      <div ref={box} className="relative z-0 h-64 w-full rounded-xl overflow-hidden border border-[#e7e2d8]" />
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-[#55605b]">
        <span>{help}</span>
        {latitude != null && (
          <button type="button" onClick={() => onChange({ latitude: null, longitude: null })} className="font-semibold text-rose-700 hover:underline cursor-pointer">{removeLabel}</button>
        )}
      </div>
    </div>
  );
}
