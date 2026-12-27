// The sky behind every page. The real time moves the sun, the moon and the stars; the theme only sets how bright it all is.
// Sunrise and sunset come from the weather connector. Without a location the day runs from 07:00 to 19:00.
import { $ } from '../ui/dom.js';
import { daylight } from '../connectors/weather.js';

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
function moonPath(r) {
  const phase = ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588) % 1, x = r * Math.cos(2 * Math.PI * phase), growing = phase < 0.5;
  return `M0 ${-r}A${r} ${r} 0 0 ${growing ? 1 : 0} 0 ${r}A${Math.abs(x)} ${r} 0 0 ${(x > 0) === growing ? 0 : 1} 0 ${-r}Z`;
}

export function initSky() {
  for (let i = 0; i < 70; i++) $('stars').append(svg('circle', { cx: (i * 61.8) % 100 + '%', cy: (i * 37.7 + i * i * 3.1) % 34 + '%', r: 0.7 + (i % 3) * 0.35, opacity: 0.35 + (i % 4) * 0.15 }));
}

export function drawSky(dark) {
  const { now, up, down, day } = sunTimes(), set = SKY[dark ? 'dark' : 'light'];
  // light: -1 is night, 0 is sunrise or sunset, 1 is full day
  const near = Math.min(now - up, down - now), light = clamp(near < 0 ? near / 60 : near / 75, -1, 1), other = light < 0 ? set[0] : set[2];
  const [top, low, far, close] = set[1].map((c, i) => mix(c, other[i], Math.abs(light)));
  $('sky-top').setAttribute('stop-color', top); $('sky-low').setAttribute('stop-color', low);
  $('hill-far').setAttribute('fill', far); $('hill-near').setAttribute('fill', close);
  $('stars').style.opacity = clamp(-light) * (dark ? 1 : 0.8);

  // Both rise from behind the hills and set behind them, to the right of the task.
  const W = innerWidth, H = innerHeight, phone = W <= 800, r = $('view-today').getBoundingClientRect();
  const right = phone ? W * 0.88 : (r.width ? r.right : W) - 60, left = phone ? W * 0.62 : Math.min(Math.max(r.left + r.width * 0.56, r.left + 640), right - 110);
  const put = (id, k) => {
    const y = phone ? H * (0.26 - Math.sin(clamp(k) * Math.PI) * 0.12) : H * 0.72 - Math.sin(clamp(k, -0.06, 1.06) * Math.PI) * H * 0.52;
    $(id).style.visibility = k >= 0 && k <= 1 ? 'visible' : 'hidden';
    $(id).setAttribute('transform', `translate(${left + (right - left) * k} ${y})`);
  };
  put('sun', day ? (now - up) / (down - up) : -1);
  put('moon', day ? -1 : ((now - down + 1440) % 1440) / (1440 - down + up));
  $('moon-lit').setAttribute('d', moonPath(26));
}
