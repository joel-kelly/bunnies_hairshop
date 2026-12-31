// Dev mode: backtick freezes the game so you can draw on the picture and leave a note.
// Notes go to the artifact's `feedback` collection, with a screenshot in its assets.
{
const G = BHS.game, errors = [], KEY = 'bunnies-hair-shop-notes';
addEventListener('error', e => errors.push(String(e.message).slice(0, 300)));
addEventListener('unhandledrejection', e => errors.push(String(e.reason && e.reason.message || e.reason).slice(0, 300)));

const root = document.createElement('div'); root.id = 'dev'; root.hidden = true;
root.innerHTML = `<canvas aria-label="Draw on the frozen game"></canvas>
<form class="card"><h2>Paused for feedback</h2><p>Draw on the game to point at things. <span id="dev-speed"></span></p>
<label for="dev-note" hidden>Your note</label><textarea id="dev-note" placeholder="What should change?" aria-label="Your note"></textarea>
<div class="row"><button class="go">Save note</button><button type="button" class="pill" data-d="clear">Clear drawing</button><button type="button" class="pill" data-d="step">Next frame</button><button type="button" class="pill" data-d="copy">Copy notes</button><button type="button" class="pill" data-d="quality">Quality: auto</button><button type="button" class="pill" data-d="play">Play</button></div>
<p id="dev-msg" role="status"></p></form>`;
document.body.append(root);
const cv = root.querySelector('canvas'), x = cv.getContext('2d'), note = root.querySelector('textarea'), saveBtn = root.querySelector('.go');
const msg = t => { root.querySelector('#dev-msg').textContent = t; };
let marks = [], line = null, saving = false;
let notes = []; try { notes = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { }

const paint = (c, k) => { c.lineCap = c.lineJoin = 'round'; for (const [w, s] of [[9, '#fff'], [5, '#e3123f']]) { c.lineWidth = w * k; c.strokeStyle = s; for (const m of marks) { c.beginPath(); m.pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a * k, b * k)); if (m.pts.length === 1) c.lineTo(m.pts[0][0] * k + .1, m.pts[0][1] * k); c.stroke(); } } };
const draw = () => { const k = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * k; cv.height = innerHeight * k; paint(x, k); };
addEventListener('resize', () => { if (G.frozen) draw(); });
// What the drawing points at: a button or card, or else the 3D scene.
const under = (a, b) => { const e = document.elementsFromPoint(a, b).find(e => !root.contains(e)); if (!e || e.id === 'view') return '3D scene'; const n = e.closest('button,[id]') || e; return (n.getAttribute('aria-label') || n.id || n.textContent.trim()).slice(0, 80); };
cv.addEventListener('pointerdown', e => { line = { over: under(e.clientX, e.clientY), pts: [[e.clientX, e.clientY]] }; marks.push(line); try { cv.setPointerCapture(e.pointerId); } catch { } draw(); });
cv.addEventListener('pointermove', e => { if (line) { line.pts.push([e.clientX, e.clientY]); draw(); } });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => line = null);

const showSpeed = () => { const q = G.speed; root.querySelector('#dev-speed').textContent = (q.ms ? `Running at ${Math.round(1000 / q.ms)} frames a second, ` : 'Speed not measured yet, ') + `quality step ${q.level} (0 is best, 4 is fastest).`; root.querySelector('[data-d=quality]').textContent = 'Quality: ' + (q.locked ? q.level : 'auto'); };
const cycle = () => { const q = G.speed; if (!q.locked) G.setQuality(0, true); else if (q.level < 4) G.setQuality(q.level + 1, true); else G.setQuality(q.level, false); q.ms = 0; G.redraw(); showSpeed(); };
// No keyboard? Hold the sound button for a second and a half.
{ const b = document.getElementById('mute'); let t = 0, held = false; const stop = () => clearTimeout(t); b.addEventListener('pointerdown', () => { held = false; t = setTimeout(() => { held = true; toggle(); }, 1500); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, stop); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); } }, true); }
function toggle() {
  const on = !G.frozen; G.freeze(on); root.hidden = !on;
  if (on) { showSpeed(); marks = []; draw(); msg(''); note.focus({ preventScroll: true }); } else if (document.activeElement) document.activeElement.blur();
}
// While frozen, no key reaches the game.
addEventListener('keydown', e => {
  if (e.code === 'Backquote' || e.key === '`') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) toggle(); return; }
  if (!G.frozen) return; e.stopImmediatePropagation();
  if (e.key === 'Escape') toggle(); else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
}, true);

const chip = () => { try { const gl = G.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 120); } catch { return null; } };
function state() {
  const c = G.client, h = c && c.hair, avg = a => { let s = 0; for (const v of a) s += v; return +(s / a.length).toFixed(3); }, ch = G.chair;
  return {
    mode: G.mode, phase: G.phase, tool: G.tool && G.tool.id, brush: G.size, request: G.req ? G.req.id : null, asked: document.getElementById('say').textContent, lastRating: G.last || null,
    client: c && c.sp, hair: h && { start: h.start, ...Object.fromEntries(['len', 'curl', 'lift', 'fluff', 'swirl', 'frizz', 'wet', 'dirt'].map(a => [a, avg(h[a])])), braids: h.braids.map(b => ({ locks: b.mem.length, len: +b.len.toFixed(2), woven: +b.woven.toFixed(2) })), wearing: Object.values(h.wear).filter(Boolean).map(({ type, size, turn }) => ({ type, size, turn: +turn.toFixed(2) })), clips: h.acc.map(a => a.type), glitter: h.glit.length },
    chair: { turn: +ch.rot.toFixed(2), height: +ch.h.toFixed(2), lean: +ch.tilt.toFixed(2) }, zoom: +G.zoom.toFixed(2),
    speed: { fps: G.speed.ms ? Math.round(1000 / G.speed.ms) : null, quality: G.speed.level, auto: !G.speed.locked, chip: chip() },
    money: +document.getElementById('cash').textContent, screen: [innerWidth, innerHeight, devicePixelRatio], browser: navigator.userAgent, errors: errors.slice(-5)
  };
}
// The game picture, labelled boxes where the buttons and cards are, and the drawing.
function picture() {
  const k = Math.min(1, 1600 / innerWidth), c = document.createElement('canvas'), q = c.getContext('2d'); c.width = innerWidth * k; c.height = innerHeight * k;
  G.redraw(); q.drawImage(G.renderer.domElement, 0, 0, c.width, c.height); q.font = '600 12px sans-serif';
  for (const e of document.querySelectorAll('button,#ask,#bubble,#tray,#hint,.sheet>.card,h1')) {
    if (root.contains(e)) continue; const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.left > innerWidth) continue; const b = [r.x * k, r.y * k, r.width * k, r.height * k];
    q.fillStyle = 'rgba(255,255,255,.35)'; q.fillRect(...b); q.strokeStyle = '#3a1730'; q.lineWidth = 1; q.strokeRect(...b); q.save(); q.beginPath(); q.rect(...b); q.clip(); q.fillStyle = '#3a1730'; q.fillText((e.getAttribute('aria-label') || (e.matches('button,h1') ? e.textContent.trim() : e.id)).slice(0, 60), b[0] + 4, b[1] + 14); q.restore();
  }
  paint(q, k); return new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}
const use = n => window.claude && window.claude.use ? Promise.race([window.claude.use(n), new Promise(r => setTimeout(r, 10000, null))]).catch(() => null) : Promise.resolve(null);
const db = use('db'), assets = use('assets');
async function save() {
  const text = note.value.trim(); if (saving) return; if (!text && !marks.length) return msg('Write a note or draw something first.');
  saving = saveBtn.disabled = true; msg('Saving.');
  const n = JSON.parse(JSON.stringify({ text, at: Date.now(), done: false, marks: marks.map(m => { const X = m.pts.map(p => p[0]), Y = m.pts.map(p => p[1]); return { over: m.over, box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)].map(Math.round) }; }), state: state() }));
  notes = [...notes, n].slice(-30); try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch { }
  let ok = false, shot = false;
  try {
    const pic = await picture(), a = await assets, d = await db;
    if (a && pic) try { n.shot = (await a.upload(pic)).id; shot = true; } catch (e) { n.shotError = String(e && e.message || e).slice(0, 200); }
    if (d) { await d.doc('feedback/' + n.at + '-' + Math.random().toString(36).slice(2, 7)).set(n); ok = true; }
  } catch (e) { errors.push('save: ' + (e && e.message || e)); }
  saving = saveBtn.disabled = false;
  if (ok) { note.value = ''; marks = []; draw(); msg(shot ? 'Saved with a picture. Tell Claude to check your feedback.' : 'Saved, but without the picture. Tell Claude to check your feedback.'); }
  else msg('Could not send this one. Press Copy notes and paste it to Claude.');
}
root.querySelector('form').addEventListener('submit', e => { e.preventDefault(); save(); });
root.addEventListener('click', e => {
  const d = e.target.dataset && e.target.dataset.d;
  if (d === 'clear') { marks = []; draw(); } if (d === 'step') G.stepFrame(); if (d === 'quality') cycle(); if (d === 'play') toggle();
  if (d === 'copy') { const t = [...notes, ...(note.value.trim() ? [{ text: note.value.trim(), state: state() }] : [])]; if (!t.length) return msg('No notes yet.'); navigator.clipboard.writeText(JSON.stringify(t, null, 1)).then(() => msg('Copied ' + t.length + (t.length === 1 ? ' note.' : ' notes.')), () => msg('The browser blocked copying.')); }
});
}
