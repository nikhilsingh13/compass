// One shared browser audio engine for the beep and the focus music.
let ctx = null;
export function audio() { ctx = ctx || new AudioContext(); return ctx; }
