import { AirVent, ArrowUpDown, Car, CookingPot, Flame, KeyRound, Laptop, Luggage, Refrigerator, ShowerHead, Sun, Sunset, Tv, WashingMachine, Waves, Wifi } from 'lucide-react';

/** The equipment a stay can have, each with its icon. Labels live in translations: stay.amenity.<key> */
export const STAY_AMENITIES = [
  ['wifi', Wifi], ['ac', AirVent], ['parking', Car], ['kitchen', CookingPot], ['elevator', ArrowUpDown], ['balcony', Sun],
  ['tv', Tv], ['washer', WashingMachine], ['workspace', Laptop], ['heating', Flame], ['pool', Waves], ['seaView', Sunset],
  ['selfCheckIn', KeyRound], ['luggage', Luggage], ['fridge', Refrigerator], ['hotWater', ShowerHead],
];
export const STAY_AMENITY_KEYS = STAY_AMENITIES.map(([key]) => key);
export const amenityIcon = (key) => STAY_AMENITIES.find(([k]) => k === key)?.[1] || null;
