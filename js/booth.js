// Photo booth: the backdrops, the poses, and the album that keeps the pictures.
{
const S = 640, TAU = Math.PI * 2;   // backdrops are painted on a square this big
const sky = (x, ...c) => { const g = x.createLinearGradient(0, 0, 0, S); c.forEach((q, i) => g.addColorStop(i / (c.length - 1), q)); x.fillStyle = g; x.fillRect(0, 0, S, S); };
const dot = (x, c, a, b, r, ry = r, turn = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, ry, turn, 0, TAU); x.fill(); };
const shape = (x, c, pts) => { x.fillStyle = c; x.beginPath(); pts.forEach(p => x.lineTo(...p)); x.closePath(); x.fill(); };
const cloud = (x, a, b, k) => { for (const [p, q, r] of [[0, 0, 40], [42, 10, 30], [-42, 10, 30], [20, -20, 30], [-18, -14, 26]]) dot(x, '#ffffff', a + p * k, b + q * k, r * k); };
const star = (x, c, a, b, r, turn = 0) => shape(x, c, [...Array(10)].map((_, i) => { const t = turn + i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.48 : r; return [a + Math.cos(t) * q, b + Math.sin(t) * q]; }));
const heart = (x, c, a, b, k, turn = 0) => { x.save(); x.translate(a, b); x.rotate(turn); x.fillStyle = c; x.beginPath(); x.moveTo(0, k); x.bezierCurveTo(-k * 1.7, -k * 0.1, -k, -k * 1.2, 0, -k * 0.45); x.bezierCurveTo(k, -k * 1.2, k * 1.7, -k * 0.1, 0, k); x.fill(); x.restore(); };
const bubble = (x, a, b, r) => { dot(x, 'rgba(255,255,255,.28)', a, b, r); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; x.beginPath(); x.arc(a, b, r, 0, TAU); x.stroke(); dot(x, '#ffffff', a - r * 0.35, b - r * 0.4, r * 0.18); };
const fish = (x, c, a, b, k) => { shape(x, c, [[a - 26 * k, b], [a - 58 * k, b - 22 * k], [a - 58 * k, b + 22 * k]]); dot(x, c, a, b, 36 * k, 22 * k); dot(x, '#ffffff', a + 17 * k, b - 5 * k, 7 * k); dot(x, '#2a1522', a + 19 * k, b - 5 * k, 3.5 * k); };
const flower = (x, c, a, b, r) => { x.strokeStyle = '#3f8f3f'; x.lineWidth = r * 0.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b + r * 4); x.stroke(); for (let i = 0; i < 6; i++) dot(x, c, a + Math.cos(i * TAU / 6) * r, b + Math.sin(i * TAU / 6) * r, r * 0.65); dot(x, '#ffc824', a, b, r * 0.6); };
const balloon = (x, c, a, b, k) => { x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(a, b + 50 * k); x.quadraticCurveTo(a + 18, b + 130 * k, a - 6, b + 230 * k); x.stroke(); shape(x, c, [[a, b + 44 * k], [a - 10 * k, b + 60 * k], [a + 10 * k, b + 60 * k]]); dot(x, c, a, b, 42 * k, 50 * k); dot(x, 'rgba(255,255,255,.6)', a - 15 * k, b - 20 * k, 7 * k, 12 * k, 0.4); };

// `back` is painted behind the client. `front`, if there is one, goes over them, so keep it to the edges.
BHS.BACKDROPS = [
  { id: 'rainbow', name: 'Rainbow', back(x) {
    sky(x, '#6cc4f2', '#d6f1ff'); ['#e8364f', '#ff8a1f', '#ffd22e', '#4cb84f', '#3b8de0', '#8a4fd0'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 27; x.beginPath(); x.arc(S / 2, 520, 440 - i * 26, Math.PI, TAU); x.stroke(); });
    cloud(x, 70, 480, 1.7); cloud(x, 570, 480, 1.7); dot(x, '#7ccb5c', 150, 700, 380, 160); dot(x, '#62b84a', 520, 710, 360, 160);
  } },
  { id: 'sea', name: 'Under the sea', back(x) {
    sky(x, '#59d0e0', '#1b7fb5'); x.fillStyle = 'rgba(255,255,255,.13)'; for (const a of [40, 230, 440]) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a + 70, 0); x.lineTo(a + 10, S); x.lineTo(a - 120, S); x.fill(); }
    dot(x, '#f4d79a', 320, 660, 460, 90); for (const [a, c, h] of [[45, '#2f9e6b', 250], [90, '#3dbb7d', 180], [560, '#3dbb7d', 230], [605, '#2f9e6b', 300]]) { x.strokeStyle = c; x.lineWidth = 20; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, 620); for (let i = 1; i <= 12; i++) x.lineTo(a + Math.sin(i * 0.9) * 13, 620 - h * i / 12); x.stroke(); }
    fish(x, '#ff8a1f', 110, 130, 1.2); fish(x, '#ffd22e', 545, 210, 0.95); fish(x, '#ff7ab0', 500, 75, 0.75);
  }, front(x) { for (const b of [[42, 330, 20], [80, 270, 11], [590, 330, 24], [560, 400, 12], [610, 120, 15], [36, 560, 28], [600, 570, 22], [240, 40, 14]]) bubble(x, ...b); } },
  { id: 'space', name: 'Space', back(x) {
    sky(x, '#1c1546', '#4c2a86'); for (let i = 0; i < 90; i++) dot(x, i % 5 ? '#ffffff' : '#ffe08a', i * 197 % S, i * 311 % S, 1.5 + i % 3);
    dot(x, '#ff9d5c', 540, 130, 66); x.strokeStyle = '#ffd9a0'; x.lineWidth = 13; x.beginPath(); x.ellipse(540, 130, 104, 24, -0.3, -0.2, Math.PI + 0.2); x.stroke(); dot(x, '#6fe0c0', 85, 240, 38); dot(x, '#4fc0a0', 74, 228, 10); dot(x, '#4fc0a0', 98, 252, 7);
    for (const s of [[110, 80, 26], [330, 45, 17], [590, 330, 20], [40, 400, 16]]) star(x, '#ffd22e', ...s, 0.2); dot(x, '#cfc8dc', 320, 740, 520, 190); dot(x, '#b3aac6', 110, 600, 42, 13); dot(x, '#b3aac6', 540, 610, 52, 15);
  } },
  { id: 'party', name: 'Birthday party', back(x) {
    x.fillStyle = '#ffd1e0'; x.fillRect(0, 0, S, S); x.fillStyle = '#ffc0d5'; for (let i = 0; i < S; i += 80) x.fillRect(i, 0, 40, S);
    balloon(x, '#e8364f', 70, 230, 1.2); balloon(x, '#ffd22e', 135, 330, 0.95); balloon(x, '#3b8de0', 575, 220, 1.2); balloon(x, '#4cb84f', 510, 330, 0.95);
    const dip = a => 22 + 75 * (1 - ((a - S / 2) / (S / 2)) ** 2); x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.beginPath(); for (let a = 0; a <= S; a += 20) x.lineTo(a, dip(a)); x.stroke(); ['#ff7a1a', '#2f8f8a', '#8a4fd0', '#ffc24d', '#e8364f', '#3b8de0', '#4cb84f', '#ff7a1a'].forEach((c, i) => shape(x, c, [[i * 80 + 8, dip(i * 80 + 8)], [i * 80 + 72, dip(i * 80 + 72)], [i * 80 + 40, dip(i * 80 + 40) + 62]]));
  }, front(x) { for (let i = 0; i < 46; i++) { const a = i * 233 % S, b = i * 149 % S; if (a > 130 && a < 510 && b > 90) continue; x.save(); x.translate(a, b); x.rotate(i); x.fillStyle = ['#e8364f', '#ffd22e', '#3b8de0', '#4cb84f', '#ffffff'][i % 5]; x.fillRect(-8, -5, 16, 10); x.restore(); } } },
  { id: 'beach', name: 'Beach', back(x) {
    sky(x, '#7fd3f7', '#e4f8ff'); for (let i = 0; i < 12; i++) { x.save(); x.translate(110, 110); x.rotate(i * TAU / 12); shape(x, '#ffd86b', [[-11, 72], [11, 72], [0, 104]]); x.restore(); } dot(x, '#ffc824', 110, 110, 60); cloud(x, 500, 110, 1.1);
    x.fillStyle = '#2fa8c9'; x.fillRect(0, 360, S, 200); x.fillStyle = '#5cc6de'; for (let i = 0; i < 9; i++) x.fillRect(i * 97 % 560, 385 + i * 17, 90, 6); shape(x, '#ffffff', [[520, 250], [520, 350], [590, 350]]); shape(x, '#e8364f', [[490, 358], [605, 358], [585, 384], [508, 384]]);
    dot(x, '#f7dda0', 320, 640, 520, 125); star(x, '#ff8a5c', 90, 585, 34, 0.3); dot(x, '#ffffff', 555, 590, 34); for (let i = 0; i < 3; i++) { x.fillStyle = ['#e8364f', '#ffd22e', '#3b8de0'][i]; x.beginPath(); x.moveTo(555, 590); x.arc(555, 590, 34, i * TAU / 3, i * TAU / 3 + TAU / 6); x.fill(); }
  } },
  { id: 'carrots', name: 'Carrot garden', back(x) {
    sky(x, '#a5e0f5', '#eefbe6'); cloud(x, 110, 110, 1.1); cloud(x, 520, 160, 1.3); dot(x, '#8ed06a', 140, 520, 330, 170); dot(x, '#7cc25a', 520, 520, 330, 150); x.fillStyle = '#8a5a3a'; x.fillRect(0, 470, S, 170);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { const a = i * 92 + r * 46 - 10, b = 478 + r * 78, k = 1 + r * 0.35; for (const t of [-0.4, 0, 0.4]) dot(x, '#3f9a4a', a + t * 34 * k, b - 26 * k, 7 * k, 25 * k, t); dot(x, '#ff7a1a', a, b + 4, 17 * k, 13 * k); dot(x, '#6f4529', a, b + 18 * k, 32 * k, 11 * k); }
  }, front(x) { for (const f of [['#ff7ab0', 32, 550, 14], ['#ffffff', 84, 585, 12], ['#8a4fd0', 610, 545, 14], ['#ffd22e', 556, 590, 12]]) flower(x, ...f); } },
  { id: 'castle', name: 'Castle', back(x) {
    sky(x, '#c3a6f5', '#ffd9ec'); for (const s of [[60, 70, 15], [585, 90, 18], [330, 40, 14], [200, 110, 10], [450, 120, 11]]) star(x, '#ffffff', ...s);
    const tower = (a, w, top, c) => { x.fillStyle = c; x.fillRect(a - w / 2, top, w, S - top); shape(x, '#ff7ab0', [[a - w / 2 - 16, top], [a + w / 2 + 16, top], [a, top - w * 1.15]]); x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.beginPath(); x.moveTo(a, top - w * 1.15); x.lineTo(a, top - w * 1.15 - 42); x.stroke(); shape(x, '#ffc02e', [[a, top - w * 1.15 - 42], [a + 36, top - w * 1.15 - 29], [a, top - w * 1.15 - 16]]); dot(x, '#8a5fc0', a, top + 58, w * 0.15, w * 0.24); };
    x.fillStyle = '#f3e6ff'; x.fillRect(90, 360, 460, 280); for (let i = 0; i < 8; i++) x.fillRect(96 + i * 60, 330, 34, 40); tower(95, 112, 260, '#fdf6ff'); tower(545, 112, 260, '#fdf6ff'); dot(x, '#8fd06f', 320, 690, 480, 120);
  } },
  { id: 'hearts', name: 'Hearts', back(x) { x.fillStyle = '#ffe3a8'; x.fillRect(0, 0, S, S); for (let r = 0; r < 7; r++) for (let i = 0; i < 7; i++) heart(x, ['#ff7a9c', '#ff9a4a', '#ff5a6e'][(r + i) % 3], i * 107 + (r % 2 ? 53 : 0), r * 105 + 10, 24, (i + r) % 2 ? 0.25 : -0.25); } }
];
const art = {};
BHS.paintBackdrop = (b, layer = 'back') => { const k = b.id + layer; if (!art[k]) { const c = art[k] = document.createElement('canvas'); c.width = c.height = S; if (b[layer]) b[layer](c.getContext('2d')); } return art[k]; };

// mood, open: the face. arms: how far each is raised, 0 to 1. wave, bounce: moving parts. tilt: head on one side.
BHS.POSES = [
  { id: 'smile', name: 'Big smile', mood: 0.95, open: 0, arms: [0, 0] },
  { id: 'wave', name: 'Wave', mood: 0.7, open: 0.5, arms: [0, 1], wave: true, tilt: 0.08 },
  { id: 'cheer', name: 'Hooray', mood: 1, open: 1, arms: [1, 1], bounce: true },
  { id: 'silly', name: 'Silly face', mood: 0.4, open: 0.9, arms: [0.75, 0.75], lick: 1, tilt: -0.14 },
  { id: 'wink', name: 'Wink', mood: 0.72, open: 0, arms: [0.75, 0], wink: 1, tilt: 0.14 }
];

/* ---------- album: IndexedDB if the browser allows it, otherwise only until the page closes ---------- */
const MAX = 60;
const A = BHS.album = { list: [], kept: true, max: MAX };   // oldest first: { id, name, src }
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const db = new Promise((ok, no) => { const r = indexedDB.open('bunnies-hair-shop-album', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); }).catch(() => null);
// One change to the store. Resolves only once it is really on disk.
const change = async f => { const d = await db; if (!d) throw new Error('no storage'); await new Promise((ok, no) => { const t = d.transaction('photos', 'readwrite'); t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); f(t.objectStore('photos')); }); };
A.ready = (async () => { try { const d = await db; A.kept = !!d; if (d) A.list = await ask(d.transaction('photos').objectStore('photos').getAll()); } catch { A.kept = false; } })();
A.add = async (name, src) => {
  await A.ready; const last = A.list[A.list.length - 1], p = { id: Math.max(Date.now(), last ? last.id + 1 : 0), name, src }; A.list.push(p);
  const old = A.list.splice(0, Math.max(0, A.list.length - MAX));
  const put = () => change(s => { old.forEach(q => s.delete(q.id)); s.put(p); });
  try { await put(); A.kept = true; }
  catch { // out of room: make some by letting go of the oldest few, then try once more
    if (A.kept && A.list.length > 5) { const spare = A.list.slice(0, 4); try { await change(s => spare.forEach(q => s.delete(q.id))); A.list = A.list.filter(q => !spare.includes(q)); await put(); return p; } catch { } }
    A.kept = false;
  }
  return p;
};
A.remove = async id => { await A.ready; A.list = A.list.filter(p => p.id !== id); await change(s => s.delete(id)).catch(() => { }); };
}
