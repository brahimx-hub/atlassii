import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Laâyoune city centre, used when no place has a pin yet
export const LAAYOUNE = [27.1536, -13.2033];
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export function baseMap(element, options = {}) {
  const map = L.map(element, { scrollWheelZoom: false, ...options }).setView(LAAYOUNE, 13);
  L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
  return map;
}
