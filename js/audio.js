// Every sound is synthesised, so there are no audio files to load.
{
let ctx, out, noise, loop, loopKind = '';
const S = BHS.sound = { muted: false };
S.start = () => {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = S.muted ? 0 : 0.5; out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
};
S.pause = p => { if (ctx) (p ? ctx.suspend() : ctx.resume()).catch(() => {}); };
S.mute = m => { S.muted = m; if (ctx) out.gain.value = m ? 0 : 0.5; };
function tone(f, t, d, type = 'sine', g = 0.25, f2) {
  if (!ctx) return; const o = ctx.createOscillator(), a = ctx.createGain(), s = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  a.gain.setValueAtTime(0.0001, s); a.gain.exponentialRampToValueAtTime(g, s + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(a).connect(out); o.start(s); o.stop(s + d + 0.02);
}
function hiss(t, d, f, g = 0.3, q = 1) {
  if (!ctx) return; const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain(), s = ctx.currentTime + t;
  n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(0.0001, s + d);
  n.connect(b).connect(a).connect(out); n.start(s, Math.random() * 0.5, d);
}
S.snip = () => { hiss(0, 0.05, 5200, 0.5, 3); hiss(0.06, 0.04, 7600, 0.45, 4); };
S.pop = () => tone(420, 0, 0.12, 'sine', 0.3, 900);
S.click = () => tone(620, 0, 0.06, 'triangle', 0.18);
S.shutter = () => { hiss(0, 0.04, 3200, 0.5, 2); hiss(0.09, 0.06, 1800, 0.45, 2); };
S.weave = n => tone(330 * Math.pow(1.0595, [0, 4, 7, 12, 16, 19][n % 6]), 0, 0.13, 'triangle', 0.2);
S.bell = () => { tone(1320, 0, 0.7, 'sine', 0.2); tone(1050, 0.16, 0.9, 'sine', 0.2); };
S.coin = () => { tone(988, 0, 0.09, 'square', 0.08); tone(1319, 0.09, 0.35, 'square', 0.08); };
S.happy = () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.3, 'triangle', 0.24));
S.ding = () => [784, 988, 1319].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.24));
S.meh = () => { tone(440, 0, 0.2, 'triangle', 0.22); tone(415, 0.22, 0.35, 'triangle', 0.22); };
S.sad = () => [392, 370, 349, 294].forEach((f, i) => tone(f, i * 0.24, 0.32, 'triangle', 0.22, f * 0.94));
S.hop = () => tone(220, 0, 0.14, 'sine', 0.2, 420);
S.drum = () => { for (let i = 0; i < 18; i++) hiss(i * 0.06, 0.05, 260, 0.12 + i * 0.015, 1); };
S.babble = (text, pitch = 1) => { const n = Math.min(22, Math.ceil(text.length / 3)); for (let i = 0; i < n; i++) { const c = text.charCodeAt(i * 3) || 97; tone((230 + (c % 12) * 22) * pitch, i * 0.065, 0.075, 'triangle', 0.13, (250 + (c % 7) * 30) * pitch); } };
// Steady tool noise while the pointer is held.
const LOOPS = { clip: ['sawtooth', 118, 900, 0.14], mow: ['sawtooth', 62, 500, 0.24], air: ['noise', 0, 1100, 0.22], spray: ['noise', 0, 5200, 0.12], fizz: ['noise', 0, 2600, 0.12], ray: ['sine', 520, 4000, 0.1], hum: ['triangle', 180, 1200, 0.12] };
S.loop = kind => {
  if (kind === loopKind) return; loopKind = kind || '';
  if (loop) { const l = loop; loop = null; l.a.gain.setTargetAtTime(0, ctx.currentTime, 0.04); l.n.stop(ctx.currentTime + 0.25); }
  if (!ctx || !LOOPS[kind]) return;
  const [type, f, cut, g] = LOOPS[kind], a = ctx.createGain(), b = ctx.createBiquadFilter(); let n;
  if (type === 'noise') { n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.Q.value = 0.7; } else { n = ctx.createOscillator(); n.type = type; n.frequency.value = f; }
  b.frequency.value = cut; a.gain.value = 0; a.gain.setTargetAtTime(g, ctx.currentTime, 0.03); n.connect(b).connect(a).connect(out); n.start(); loop = { n, a };
};
}
