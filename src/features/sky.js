// The sky behind every page. The real time moves the sun, the moon and the stars; the theme only sets how bright it all is.
// Sunrise and sunset come from the weather connector, and with a location both stand where they really are: low in winter, high in summer.
// The moon only shows when it is really up. Without a location the day runs from 07:00 to 19:00, and both follow a simple arc.
import { $ } from '../ui/dom.js';
import { daylight, weatherReady } from '../connectors/weather.js';
import { settings } from '../core/settings.js';
import { sunAt, moonAt } from '../core/astro.js';

// Colours: top of the sky, horizon, far hills, near hills. Each set is night, twilight, day.
const SKY = {
  light: [[[180, 194, 207], [208, 216, 223], [172, 187, 196], [156, 173, 181]], [[194, 207, 214], [240, 214, 194], [184, 195, 196], [162, 178, 179]], [[186, 210, 216], [224, 234, 230], [178, 201, 198], [156, 183, 179]]],
  dark: [[[18, 26, 36], [34, 45, 57], [29, 40, 50], [20, 29, 37]], [[28, 38, 50], [80, 65, 66], [40, 49, 58], [27, 35, 43]], [[32, 48, 56], [48, 66, 72], [38, 54, 58], [27, 40, 44]]],
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k))})`;
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const svg = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

// The day right now, in minutes after midnight: { now, up, down, day }.
export function sunTimes() {
  const d = new Date(Date.now()), now = d.getHours() * 60 + d.getMinutes(), dl = daylight();
  let up = dl ? minutes(dl.up) : 420, down = dl ? minutes(dl.down) : 1140;
  if (down <= up) { up = 420; down = 1140; }           // sunset after midnight, far north in summer
  return { now, up, down, day: now >= up && now < down };
}

// The lit part of the moon tonight, as a path. Counted from a known new moon.
export function moonPath(r) {
  const phase = ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588) % 1, x = r * Math.cos(2 * Math.PI * phase), growing = phase < 0.5;
  return `M0 ${-r}A${r} ${r} 0 0 ${growing ? 1 : 0} 0 ${r}A${Math.abs(x)} ${r} 0 0 ${(x > 0) === growing ? 0 : 1} 0 ${-r}Z`;
}

export function initSky() {
  for (let i = 0; i < 70; i++) $('stars').append(svg('circle', { cx: (i * 61.8) % 100 + '%', cy: (i * 37.7 + i * i * 3.1) % 34 + '%', r: 0.7 + (i % 3) * 0.35, opacity: 0.35 + (i % 4) * 0.15 }));
}

// The free part of the sky: right of the task, or on a phone between the line with the city and the task.
let free = null;                                          // measured on Today, kept for the other pages
function space() {
  const W = innerWidth, H = innerHeight, view = $('view-today'), r = view.getBoundingClientRect();
  if (W > 800) { const right = (r.width ? r.right : W) - 60; return { left: Math.min(Math.max(r.left + r.width * 0.56, r.left + 640), right - 110), right, high: H * 0.2, low: H * 0.72 }; }
  const when = view.querySelector('.when'), one = view.querySelector('#one');
  if (r.width && when && one && !view.scrollTop) {
    const high = when.getBoundingClientRect().bottom + 44;
    free = { W, H, high, low: Math.max(high + 30, Math.min(one.getBoundingClientRect().top - 42, H * 0.42)) };
  }
  const { high, low } = free && free.W === W && free.H === H ? free : { high: H * 0.2, low: H * 0.34 };
  return { left: W * 0.12, right: W * 0.88, high, low };
}

export function drawSky(dark) {
  const { now, up, down, day } = sunTimes(), set = SKY[dark ? 'dark' : 'light'];
  // light: -1 is night, 0 is sunrise or sunset, 1 is full day
  const near = Math.min(now - up, down - now), light = clamp(near < 0 ? near / 60 : near / 75, -1, 1), other = light < 0 ? set[0] : set[2];
  const [top, low, far, close] = set[1].map((c, i) => mix(c, other[i], Math.abs(light)));
  $('sky-top').setAttribute('stop-color', top); $('sky-low').setAttribute('stop-color', low);
  $('hill-far').setAttribute('fill', far); $('hill-near').setAttribute('fill', close);
  $('stars').style.opacity = clamp(-light) * (dark ? 1 : 0.8);

  const { lat, lon } = settings.weather, real = weatherReady(), t = Date.now(), arc = (k) => ({ height: Math.sin(k * Math.PI) * 45, side: (k - 0.5) * 180 });
  const sun = day && (real ? sunAt(t, lat, lon) : arc((now - up) / (down - up))), moon = !day && (real ? moonAt(t, lat, lon) : arc(((now - down + 1440) % 1440) / (1440 - down + up)));
  const room = space(), put = (id, at) => {
    const show = !!at && (id === 'sun' || at.height > 0), g = $(id);
    g.style.visibility = show ? 'visible' : 'hidden';
    if (!show) return;
    const x = 0.5 + clamp(at.side / 280, -0.5, 0.5) * (real && lat < 0 ? -1 : 1), y = clamp(at.height / 60) ** 0.6;      // south of the equator they cross from right to left
    g.setAttribute('transform', `translate(${(room.left + (room.right - room.left) * x).toFixed(1)} ${(room.low - (room.low - room.high) * y).toFixed(1)})`);
  };
  put('sun', sun); put('moon', moon);
  $('moon-lit').setAttribute('d', moonPath(26));
}
