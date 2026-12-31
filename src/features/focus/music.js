// Focus music: brown, pink or rain noise, generated in the browser (works offline, no files).
import { $ } from '../../ui/dom.js';
import { audio } from './audio.js';

let source = null, gain = null, playing = null, focusing = false, chosen = 'off';

function stop() { if (source) { source.stop(); source.disconnect(); source = null; } }

function makeNoise(kind) {
  const ctx = audio(), len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0, b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
  }
  return buf;
}

function start(kind) {
  const ctx = audio();
  if (ctx.state === 'suspended') ctx.resume();
  source = ctx.createBufferSource(); source.buffer = makeNoise(kind === 'brown' ? 'brown' : 'pink'); source.loop = true;
  gain = ctx.createGain(); gain.gain.value = Number($('vol').value);
  let node = source;
  if (kind === 'rain') {                 // pink noise with the low rumble taken out sounds like steady rain
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    node.connect(hp); node = hp;
  }
  node.connect(gain).connect(ctx.destination); source.start();
}

// Make the sound match the controls. isFocusing: the timer is running a focus session (given by the timer).
export function syncMusic(isFocusing = focusing) {
  focusing = isFocusing;
  const kind = chosen;
  const want = kind !== 'off' && (!$('music-focus').checked || focusing);
  if (!want) { stop(); playing = null; return; }
  if (playing === kind) return;
  stop(); start(kind); playing = kind;
}

// For the living scene: what is chosen and whether you hear it; and one press for off, or back to the last sound (rain at first).
let lastSound = 'rain';
export const musicNow = () => ({ chosen, on: !!playing });
export function toggleMusic() { if (chosen !== 'off') lastSound = chosen; $('sounds').querySelector(`[data-sound="${chosen === 'off' ? lastSound : 'off'}"]`)?.click(); }

export function initMusic() {
  const buttons = [...$('sounds').querySelectorAll('button')];
  buttons.forEach((b) => { b.onclick = () => { chosen = b.dataset.sound; buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); syncMusic(); }; });
  $('music-focus').onchange = () => syncMusic();
  $('vol').oninput = () => { if (gain) gain.gain.value = Number($('vol').value); };
}
