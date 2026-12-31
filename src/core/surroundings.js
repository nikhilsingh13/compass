// What the living scene shows, from what Compass already knows: the weather code, the sun and roughly where on earth you are. Worked out here; nothing is asked or sent.
const inside = (lat, lon, [south, north, west, east]) => lat >= south && lat <= north && lon >= west && lon <= east;
const SOUTH_ASIA = [6, 36, 68, 98], HILLS = 1200;      // metres: from there on conifers, not palms, as in the Himalaya

// The land and who may walk by, with how often (a bigger number is more often). Only broad regions, on purpose.
// height: metres above the sea, when known. Where it snows there are conifers too.
export function landOf(lat, lon, snowing = false, height = 0) {
  const known = Number.isFinite(lat) && Number.isFinite(lon), wide = Math.abs(lat), hills = snowing || height >= HILLS;
  if (!known || lat >= 45) return { land: 'north', meet: { deer: 5, hare: 4, fox: 2, dog: 1.5, cat: 1 }, aurora: known && lat >= 55 };
  if (inside(lat, lon, SOUTH_ASIA)) return { land: hills ? 'north' : 'warm', meet: { cow: 5, dog: 4, cat: 2, hare: 0.6 }, aurora: false };
  if (wide <= 30) return { land: hills ? 'north' : 'warm', meet: { dog: 4, cat: 3, hare: 1 }, aurora: false };
  return { land: 'mild', meet: lat > 0 ? { dog: 3, cat: 2, hare: 3, fox: 2, deer: 2 } : { dog: 3, cat: 2, hare: 3 }, aurora: false };
}
// The weather code of Open-Meteo as one of five skies. Unknown is clear.
export function skyOf(code) {
  if (code === 2 || code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return code >= 51 ? 'rain' : 'clear';
}
// All in minutes after midnight: the light is golden for three quarters of an hour around sunrise and sunset.
export function partOfDay(now, up, down, golden = 45) {
  if (Math.abs(now - up) <= golden && now - up <= down - now) return 'dawn';
  if (Math.abs(now - down) <= golden) return 'dusk';
  return now > up && now < down ? 'day' : 'night';
}
