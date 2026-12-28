// What comes from outside (sleep, body, weather, daylight, mail): the "Your day" bar on the right, the line above the task,
// and cards on the Data page. What is not connected or has no number is simply left out.
import { $, el, button, iconBtn, icon } from '../ui/dom.js';
import { state, onChange } from '../core/state.js';
import { newId, addEntry, updateEntry, deleteEntry, lastEntry, glasses, drink } from '../core/model.js';
import { settings } from '../core/settings.js';
import { todayStr, ymd, lastDays } from '../core/dates.js';
import { FEELINGS, waterGoal } from '../core/brief.js';
import { go } from '../core/router.js';
import { metricFrom } from '../connectors/index.js';
import { helper, onHelperChange } from '../connectors/helper.js';
import { weatherNow, weatherText, daylight, fetchWeather, onWeatherChange } from '../connectors/weather.js';
import { phone } from '../connectors/place.js';
import { small } from './sidebars.js';
import { openSettings } from '../pages/settings.js';
import { sunTimes } from './sky.js';

// The last n days of one metric (null where there is nothing), and small bars for them.
export const trend = (metric, n) => lastDays(n).map((d) => { const m = metricFrom(ymd(d), metric); return m ? m.v : null; });
export function spark(values) {
  const box = el('div', 'spark'), max = Math.max(...values.filter((v) => v != null), 1);
  values.forEach((v) => { const b = el('span', v == null ? 'gap' : ''); b.style.height = v == null ? '3px' : Math.max(6, Math.round((v / max) * 100)) + '%'; if (v != null) b.title = String(v); box.append(b); });
  return box;
}

const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const long = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
const mailCount = () => (settings.now.mail && helper.mail ? helper.mail.reply.length + helper.mail.more : 0);
const pair = (a, b, cls = '') => { const p = el('div', 'pair ' + cls); p.append(el('span', null, a), el('span', null, b)); return p; };
function big(value, unit) { const v = el('div', 'v', String(value)); if (unit) v.append(el('small', null, ' ' + unit)); return v; }

// "Saturday 26 December · 7° · area, city"
export function placeLine() {
  const now = new Date(), parts = [now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })], wx = weatherNow();
  fetchWeather();
  if (wx && settings.now.weather) { parts.push(`${Math.round(wx.temp)}°`); if (settings.weather.place) parts.push(settings.weather.place); }
  const line = el('p', 'when', parts.join(' · '));
  if (settings.weather.auto && settings.weather.place && !phone) line.title = 'Place name © OpenStreetMap contributors';
  return line;
}

// Icon, unit, and the full meaning (shown when you point at it).
const BODY = [['body.now', 'flame', '', 'Body Battery at the last sync, of 100'], ['hr.resting', 'heart', 'bpm', 'Resting heart rate today (not your pulse right now)'], ['steps', 'steps', '', 'Steps today, up to the last update'],
  ['sleep.stress', 'wave', '', 'Average stress while asleep, of 100'], ['spo2', 'drop', '%', 'Average blood oxygen while asleep'], ['breathing', 'wind', '/min', 'Average breaths a minute while asleep'], ['weight.kg', 'scale', 'kg', 'Weight']];

// Today's heartbeats, only in the phone app: [[minute of the day, beats], ...]. Shown, never stored or synced.
let beats = [], beatsDay = '';
export function setBeats(list) { beats = Array.isArray(list) ? list : []; beatsDay = todayStr(); drawDay(); }
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
function beatLine() {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path'), all = beats.map(([, v]) => v), lo = Math.min(...all), hi = Math.max(...all, lo + 1);
  let d = '', last = -99;
  beats.forEach(([m, v]) => { d += `${m - last > 20 ? 'M' : 'L'}${(m / 14.4).toFixed(2)} ${(38 - (v - lo) / (hi - lo) * 36).toFixed(1)}`; last = m; });      // a gap stays a gap
  svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'beats'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `Heart rate today, from ${lo} to ${hi}`);
  path.setAttribute('d', d); svg.append(path);
  return { svg, lo, hi };
}

// Data shows the line; the page draws it when you open it.
export function beatsTile() {
  if (!beats.length || beatsDay !== todayStr()) return null;
  const t = el('div', 'tile'), [m, v] = beats.at(-1), { svg, lo, hi } = beatLine();
  t.append(el('span', 'k', 'Heart rate today'), el('div', 'wbig', `${v} bpm`), el('div', 'src', `measured at ${hhmm(m)}`), svg, el('div', 'src', `${lo} to ${hi} since midnight`));
  return t;
}

// Your day on a phone: six numbers from today, each with a small picture. The words are on the Data page. metric, unit, picture, words for a screen reader
const NUMBERS = [['sleep.hours', 'h', 'dark', 'Hours slept'], ['hr.resting', '', 'heart', 'Resting heart rate'], ['steps', '', 'steps', 'Steps'], ['kcal', '', 'flame', 'Calories burned'], ['distance', 'km', 'route', 'Distance']];
function numbersCard(today, mark) {
  const box = el('div', 'dcard wide yours'), grid = el('div', 'nums');
  const cell = (name, words, value, unit, where) => {
    const b = button('', () => go(where)), n = el('b', null, value);
    if (unit) n.append(el('small', null, ' ' + unit));
    b.title = words; b.setAttribute('aria-label', `${words}: ${value} ${unit}`.trim()); b.append(icon(name), n); grid.append(b);
  };
  if (settings.now.sleep) NUMBERS.forEach(([metric, unit, name, words]) => {
    const n = metricFrom(today, metric)?.v, text = n == null ? '–' : n.toLocaleString('en');          // a dash: not measured yet today
    cell(name, words, text, n == null ? '' : unit, 'daily');
    if (n != null && ['dark', 'heart', 'steps'].includes(name)) mark(name, words, text + (unit ? ' ' + unit : ''));
  });
  cell('pen', 'Thoughts written today', String(state.journal.filter((e) => e.date === today && e.note).length), '', 'journal');
  box.append(grid, waterRow(mark));
  return box;
}

// One glass that fills up. Press it for every 250 ml you drank.
function waterRow(mark) {
  const n = glasses(), goal = waterGoal(lastDays(8).slice(0, 7).map((d) => metricFrom(ymd(d), 'kcal')?.v ?? 0)), row = el('div', 'water'), glass = button('', () => drink(1), 'glass'), words = el('span'), full = Math.min(1, n / goal);
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), draw = (d, cls) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); svg.append(p); };
  const top = 44 - 36 * full, side = (y) => 4 + (y - 4) * 0.1;         // the glass is a little narrower at the bottom
  svg.setAttribute('viewBox', '0 0 40 48'); svg.setAttribute('aria-hidden', 'true');
  if (n) draw(`M${side(top)} ${top}H${40 - side(top)}L${40 - side(44)} 44H${side(44)}Z`, 'in');
  draw(`M4 4L${side(44)} 44H${40 - side(44)}L36 4`, 'out');
  glass.append(svg); glass.title = 'I drank a glass'; glass.setAttribute('aria-label', `I drank a glass of water. ${n} of ${goal} so far`);
  words.append(el('b', null, String(n)), el('small', null, ` / ${goal}`));
  row.append(glass, words);
  if (n) row.append(iconBtn('−', 'One glass less', () => drink(-1)));
  mark('drop', 'Glasses of water', `${n}/${goal}`);
  return row;
}

export function drawDay() {
  const today = todayStr(), show = settings.now, cards = [], strip = [];
  // After midnight, and until the watch has synced, there is nothing for today yet: then yesterday's numbers stay, and say so.
  const yesterday = ymd(lastDays(2)[0]), on = (day) => (metric) => metricFrom(day, metric)?.v ?? null;
  const dayWith = (metrics) => [today, yesterday].find((d) => metrics.some((m) => on(d)(m) != null)) || today;
  const card = (cls, onClick, ...parts) => { const c = el('div', 'dcard ' + cls); c.append(...parts); if (onClick) { c.classList.add('click'); c.onclick = onClick; } cards.push(c); };
  const mark = (name, title, text) => { const b = button('', () => $('bar-right').querySelector('[data-bar]').click()); b.title = title; b.setAttribute('aria-label', `Open Your day: ${title} ${text}`); b.append(icon(name), el('small', null, text)); strip.push(b); };
  fetchWeather();
  if (small()) {
    cards.push(numbersCard(today, mark));
    finish(cards, strip, mark);
    return;
  }

  const wx = show.weather && weatherNow(), dl = show.daylight && daylight();
  if (wx) {
    card('wide', () => openSettings('weather'), pair('Weather', `${Math.round(wx.lo)}° to ${Math.round(wx.hi)}°`, 'k'), big(`${Math.round(wx.temp)}°`, weatherText(wx.code)));
    mark('cloud', 'Weather', `${Math.round(wx.temp)}°`);
  }
  if (dl) {
    const s = sunTimes(), line = el('div', 'dline'), fill = el('i');
    fill.style.width = Math.max(0, Math.min(1, (s.now - s.up) / (s.down - s.up))) * 100 + '%'; line.append(fill);
    card('wide', null, pair('Daylight', s.day ? long(s.down - s.now) + ' left' : s.now < s.up ? `Sunrise in ${long(s.up - s.now)}` : 'After sunset', 'k'), line, pair(dl.up, dl.down, 'k'));
  }
  if (show.sleep) {
    const night = dayWith(['sleep.hours']), old = night !== today, v = on(night), hours = v('sleep.hours'), score = v('sleep.score'), from = v('sleep.start'), to = v('sleep.end'), deep = v('sleep.deep'), rem = v('sleep.rem');
    if (hours != null) {
      const top = el('div', 'pair'); top.append(big(hours, 'h'), el('span', 'k', score != null ? `Score ${score}` : ''));
      const bars = spark(trend('sleep.hours', 14)); bars.setAttribute('role', 'img'); bars.setAttribute('aria-label', 'Hours slept, last 14 nights');
      const parts = [pair(old ? 'Sleep, yesterday' : 'Sleep', from != null && to != null ? `${clock(from)} to ${clock(to)}` : '', 'k'), top, bars];
      if (deep != null && rem != null) parts.push(pair(`Deep ${long(deep)}`, `REM ${long(rem)}`, 'k'));
      card('wide', () => go('daily'), ...parts);
      mark('dark', old ? 'Sleep, yesterday' : 'Sleep', `${hours} h`);
    }
  }
  if (show.sleep) {
    const day = dayWith(BODY.map(([m]) => m)), old = day !== today, v = on(day), body = el('div', 'body');
    BODY.forEach(([metric, name, unit, meaning]) => {
      const n = v(metric);
      if (n == null) return;
      const one = el('span'), number = el('b', null, n.toLocaleString('en'));
      one.title = meaning; one.setAttribute('role', 'img'); one.setAttribute('aria-label', `${meaning}: ${n} ${unit}`);
      if (unit) number.append(el('small', null, unit));
      if (metric === 'body.now' && v('synced')) number.append(el('small', null, 'at ' + new Date(v('synced') * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })));
      one.append(icon(name), number); body.append(one);
      if (metric === 'body.now') { const woke = v('body.battery'); if (woke != null) one.title += `. You woke up with ${woke}`; mark(name, old ? 'Body Battery, yesterday' : 'Body Battery', String(n)); }
    });
    if (body.childElementCount) {
      const at = helper.at.garmin, synced = v('synced'), parts = [body];
      const time = (s) => new Date(s * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      if (synced || at || old) { const line = el('div', 'k', [old && 'Yesterday', synced ? `Watch synced ${time(synced)}` : at && `Garmin, updated ${time(at)}`].filter(Boolean).join(' · ')); if (at) line.title = `Compass last asked Garmin at ${time(at)}`; parts.push(line); }
      card('wide', () => go('daily'), ...parts);
    }
  }
  const mails = mailCount();
  if (mails) { card('wide', () => openSettings('mail'), el('span', 'k', 'Mail'), el('div', null, `${mails} mail${mails > 1 ? 's' : ''} may need a reply`)); mark('mail', 'Mail', String(mails)); }
  if (!cards.length) card('wide', () => openSettings('weather'), el('span', 'k', 'Connect weather, Garmin or Withings in Settings, and they appear here.'));
  finish(cards, strip, mark);
}
function finish(cards, strip, mark) {
  $('day-cards').replaceChildren(...cards);
  if (drawCheckIn()) mark('feel3', 'How do you feel?', '');
  $('day-strip').replaceChildren($('day-strip').firstElementChild, ...strip);
}
function fit(area) { area.style.height = 'auto'; if (area.scrollHeight) area.style.height = area.scrollHeight + 'px'; }     // as tall as its text

// "How do you feel?" comes up after each successful Garmin update (about hourly; without Garmin: once an hour) and is one way into the journal.
// Every answer is an entry of its own. Pick a face, add a few words if you like, and ten quiet seconds later the card leaves.
const LEAVE = 10000, HOUR = 3600000;
let entryId = null, leaving = null;
function due() {
  if (!helper.ready) return false;
  const last = state.journal.reduce((m, e) => (e.mood == null || e.id.startsWith('day-') ? m : Math.max(m, Date.parse(e.at))), 0), at = helper.at.garmin;
  if (at) return at * 1000 - last > HOUR / 2;              // answered less than half an hour before this update: skip one
  return (!helper.sources.garmin || !!helper.errors.garmin) && Date.now() - last > HOUR;
}
function drawCheckIn() {
  const feel = $('feel'), entry = state.journal.find((e) => e.id === entryId), show = small() || !!entry || due();       // on a phone the question is always in Your day
  $('checkin').hidden = !show;
  $('feel-faces').querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-pressed', String(i + 1 === entry?.mood)); b.classList.toggle('last', small() && !entry && lastEntry(todayStr())?.mood === i + 1); });
  $('feel-word').textContent = FEELINGS[(entry || (small() && lastEntry(todayStr())))?.mood - 1] || '';
  feel.hidden = !entry;                                     // the words come after the face
  if (document.activeElement !== feel) { feel.value = entry?.note || ''; fit(feel); }       // never overwritten while you type
  return show && !entry && !small();
}
function keepWords() { const e = state.journal.find((x) => x.id === entryId), note = $('feel').value.trim() || null; if (e && e.note !== note) updateEntry(entryId, { note }); }
function leave() { clearTimeout(leaving); keepWords(); entryId = null; $('feel').blur(); drawDay(); }
function leaveSoon() {
  clearTimeout(leaving);
  leaving = setTimeout(() => { if (document.activeElement === $('feel') && $('feel').value.trim()) leaveSoon(); else leave(); }, LEAVE);     // not while you are writing
}
function pressFace(mood) {
  const entry = state.journal.find((e) => e.id === entryId);
  if (entry?.mood === mood) { clearTimeout(leaving); entryId = null; deleteEntry(entry.id); return; }      // the same face again takes it back
  if (entry) updateEntry(entry.id, { mood });
  else { entryId = newId(); addEntry({ id: entryId, mood, battery: metricFrom(todayStr(), 'body.now')?.v ?? null }); }
  leaveSoon();
}

export function initConditions() {
  const feel = $('feel');
  $('feel-faces').append(...FEELINGS.map((word, i) => {
    const b = button('', () => pressFace(i + 1));
    b.title = word; b.setAttribute('aria-label', word); b.append(icon('feel' + (i + 1)));
    return b;
  }));
  feel.oninput = () => { fit(feel); leaveSoon(); };
  feel.onchange = () => { keepWords(); if (entryId) leaveSoon(); };
  feel.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); leave(); } };
  window.addEventListener('pagehide', keepWords);
  window.addEventListener('resize', () => fit(feel));       // also after the bar unfolds
  onChange(drawDay); onHelperChange(drawDay); onWeatherChange(drawDay);
  setInterval(drawDay, 60000);
  drawDay();
}

// Weather and mail cards for the Data page. add(source, card) puts a card under the heading of its source.
export function conditionCards(add) {
  const card = (source, tab, ...parts) => { const c = el('div', 'tile click'); c.append(...parts); c.onclick = () => openSettings(tab); add(source, c); };
  const wx = weatherNow(), dl = daylight(), mail = helper.mail;
  if (wx) {
    card('Weather, from Open-Meteo', 'weather', el('span', 'k', 'Outside now'), el('div', 'wbig', `${Math.round(wx.temp)}°${settings.weather.units}`), el('div', 'src', `${weatherText(wx.code)}, ${Math.round(wx.lo)}° to ${Math.round(wx.hi)}°`));
    if (dl) card('Weather, from Open-Meteo', 'weather', el('span', 'k', 'Daylight'), el('div', 'wbig', dl.text), el('div', 'src', `${dl.up} to ${dl.down}`));
  }
  if (mail) card('Mail, read on this computer', 'mail', ...(mail.reply.length ? mail.reply.map((m) => el('div', null, `${m.who}: ${m.subject}`)) : [el('div', null, 'Nothing seems to need a reply.')]));
}
