// Where the sun and the moon stand for a place and a moment, worked out here (nothing is asked online). Good to about a degree.
// Both give { height: degrees above the horizon, side: degrees before (-) or after (+) their highest point of the day }.
const RAD = Math.PI / 180, sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD);
const days = (ms) => ms / 864e5 - 10957.5;                 // since noon on 1 January 2000

function seen(long, wide, d, lat, lon) {                   // from a place among the stars to a place in your sky
  const tilt = 23.4397, up = Math.asin(sin(wide) * cos(tilt) + cos(wide) * sin(tilt) * sin(long)) / RAD;
  const across = Math.atan2(sin(long) * cos(tilt) - Math.tan(wide * RAD) * sin(tilt), cos(long)) / RAD;
  const side = ((280.46 + 360.9856474 * d + lon - across) % 360 + 540) % 360 - 180;
  return { height: Math.asin(sin(lat) * sin(up) + cos(lat) * cos(up) * cos(side)) / RAD, side };
}
export function sunAt(ms, lat, lon) {
  const d = days(ms), m = 357.529 + 0.98560028 * d;
  return seen(280.459 + 0.98564736 * d + 1.915 * sin(m) + 0.02 * sin(2 * m), 0, d, lat, lon);
}
export function moonAt(ms, lat, lon) {
  const d = days(ms), l = 218.316 + 13.176396 * d, m = 134.963 + 13.064993 * d, f = 93.272 + 13.22935 * d, e = 297.85 + 12.190749 * d, s = 357.529 + 0.98560028 * d;
  const at = seen(l + 6.289 * sin(m) + 1.274 * sin(2 * e - m) + 0.658 * sin(2 * e) + 0.214 * sin(2 * m) - 0.186 * sin(s), 5.128 * sin(f), d, lat, lon);
  return { height: at.height - 0.95 * cos(at.height), side: at.side };      // the moon is near: seen from the ground it stands a little lower
}
