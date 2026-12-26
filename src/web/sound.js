// Every sound is made here from plain waves and noise. There are no audio files.
let ctx = null, out = null, noise = null, muted = false;
export const isMuted = () => muted;
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.8; }
export function wake() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; const stop = ctx.createDynamicsCompressor(); stop.threshold.value = -12; stop.ratio.value = 12; out.connect(stop).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state === "suspended") ctx.resume();
}
function tone(f, loud, long, { type = "sine", to = f, wait = 0 } = {}) {
  const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + long * 0.8);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long);
}
// A light card box landing on a cloth: a short papery click and a soft thud below it.
export function knock(loud = 0.5) {
  if (!ctx || ctx.state !== "running") return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.playbackRate.value = 0.7 + Math.random() * 0.6; f.type = "bandpass"; f.frequency.value = 900 + Math.random() * 1300; f.Q.value = 1.1;
  g.gain.setValueAtTime(0.9 * loud ** 0.7, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05 + loud * 0.05); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.1, 0.12); tone(150 + Math.random() * 60, 0.5 * loud, 0.09, { to: 80 });
}
export function bean(n = 0) { if (ctx) { tone(700 + n * 90, 0.22, 0.12, { type: "triangle" }); tone(1500 + n * 120, 0.07, 0.07, { wait: 0.02 }); } }
export function snip(up = 0) { if (ctx) { knock(0.12); tone(520 + up * 60, 0.09, 0.07, { type: "triangle" }); } }
export function win() { if (ctx) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 0.5, { type: "triangle", wait: i * 0.09 })); }
export function lose() { if (ctx) [392, 370, 349, 262].forEach((f, i) => tone(f, 0.24, i === 3 ? 0.7 : 0.22, { type: "triangle", wait: i * 0.17 })); }
export function bust() { if (ctx) { tone(300, 0.3, 0.5, { to: 70, type: "sawtooth" }); knock(1); } }
