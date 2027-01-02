// Everything you can see that isn't hair: animals, the bunny, the salon, tools, clips.
{
const T = THREE, { HR, clamp, lerp } = BHS;
const cache = {};
const mat = (c, o = {}) => cache[c + JSON.stringify(o)] || (cache[c + JSON.stringify(o)] = new T.MeshStandardMaterial({ color: c, roughness: 0.75, ...o }));
const METAL = { roughness: 0.25, metalness: 0.35 };
function add(parent, geo, c, p = [0, 0, 0], s, r, o) {
  const m = new T.Mesh(geo, c.isMaterial ? c : mat(c, o)); m.position.set(...p);
  if (s) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s);
  if (r) m.rotation.set(...r); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const SPH = new T.SphereGeometry(1, 28, 20), BOX = new T.BoxGeometry(1, 1, 1);
const cyl = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n), tor = (r, t, arc = 6.2832) => new T.TorusGeometry(r, t, 10, 28, arc);
const cap = (r, l) => new T.CapsuleGeometry(r, l, 6, 14), cone = (r, h, n = 20) => new T.ConeGeometry(r, h, n);
const group = (p, pos) => { const g = new T.Group(); if (pos) g.position.set(...pos); if (p) p.add(g); return g; };
function rbox(w, h, d, r = 0.08) {   // box with rounded corners and edges
  const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r, q = r;
  s.moveTo(-x, -y - q); s.lineTo(x, -y - q); s.absarc(x, -y, q, -1.5708, 0); s.lineTo(x + q, y); s.absarc(x, y, q, 0, 1.5708); s.lineTo(-x, y + q); s.absarc(-x, y, q, 1.5708, 3.1416); s.lineTo(-x - q, -y); s.absarc(-x, -y, q, 3.1416, 4.7124);
  const b = Math.min(r, d / 2.2) * 0.6, g = new T.ExtrudeGeometry(s, { depth: d - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -d / 2 + b); g.scale(w / (w + 2 * b), h / (h + 2 * b), 1); return g;
}
function starShape(R, r, n = 5) { const s = new T.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI + Math.PI / 2, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return s; }
function heartShape(k) { const s = new T.Shape(); s.moveTo(0, -k); s.bezierCurveTo(-k * 1.6, 0, -k, k * 1.1, 0, k * 0.4); s.bezierCurveTo(k, k * 1.1, k * 1.6, 0, 0, -k); return s; }
const puffy = (shape, d = 0.06) => { const g = new T.ExtrudeGeometry(shape, { depth: d, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };

/* ---------- clients ---------- */
const SPECIES = BHS.SPECIES = {
  dog:   { name: 'Biscuit', fur: 0xe9b877, light: 0xfff0d8, ear: 'flop', earC: 0xa8683a, nose: 0x3a2430, hair: 0x6b3a20, shirt: 0x3f7fd0, pitch: 0.95 },
  cat:   { name: 'Miso',    fur: 0xf4f0ea, light: 0xffffff, ear: 'point', earC: 0xf2a3a8, nose: 0xf08a92, hair: 0xd9762b, shirt: 0x8a4fc0, pitch: 1.4 },
  bear:  { name: 'Hazel',   fur: 0x9a6a45, light: 0xe8c59c, ear: 'round', earC: 0xe8c59c, nose: 0x2e1a1a, hair: 0xf0c35a, shirt: 0xe0503f, pitch: 0.7 },
  mouse: { name: 'Pip',     fur: 0xb9b4c4, light: 0xe9e4ee, ear: 'big', earC: 0xf5b5bd, nose: 0xee7f8f, hair: 0x3a2b3f, shirt: 0xf2c12e, pitch: 1.9 },
  frog:  { name: 'Lily',    fur: 0x7cc25a, light: 0xd6efb0, ear: 'none', earC: 0, nose: 0, hair: 0x3b2a52, shirt: 0xf08bb0, pitch: 0.8 },
  pig:   { name: 'Truffle', fur: 0xf7b3b8, light: 0xf08f9a, ear: 'fold', earC: 0xe88791, nose: 0xf08f9a, hair: 0x7a4a2a, shirt: 0x39a596, pitch: 1.1 },
  panda: { name: 'Bao',     fur: 0xfbf8f3, light: 0xffffff, ear: 'round', earC: 0x2b2630, earOut: 0x2b2630, nose: 0x2b2630, hair: 0x352c3d, shirt: 0xe0503f, patch: 0x2b2630, pitch: 0.85 },
  fox:   { name: 'Saffron', fur: 0xf08435, light: 0xfff4e4, ear: 'point', earC: 0x4a2430, nose: 0x2e1a24, hair: 0x7b2d26, shirt: 0x2f8f6b, pitch: 1.25 },
  koala: { name: 'Gumnut',  fur: 0xa3acb8, light: 0xe6e9ee, ear: 'fluffy', earC: 0xe6e9ee, nose: 0x34303c, hair: 0xe8dcc4, shirt: 0xf08435, pitch: 0.9 }
};
const EARS = { flop: [0.86, 0.5, 0, 0.17], point: [0.62, 0.78, 0.05, 0.27], round: [0.7, 0.7, 0, 0.27], big: [0.76, 0.64, 0, 0.27], fold: [0.6, 0.78, 0.12, 0.24], fluffy: [0.85, 0.5, 0, 0.27], none: null };
BHS.earSpots = sp => { const e = EARS[SPECIES[sp].ear]; return e ? [[e[0], e[1], e[2], e[3]], [-e[0], e[1], e[2], e[3]]] : []; };

// A face that can blink, look around and change its mood from -1 (sad) to 1 (happy).
function makeFace(head, o) {
  const f = { mood: 0.2, want: 0.2, open: 0, wantOpen: 0, blink: 0, lx: 0, ly: 0, wink: 0, lick: 0 }, eyes = [], brows = [], lids = [];
  const Y = o.eyeY ?? 0.06, X = o.eyeX ?? 0.36;
  for (const s of [-1, 1]) {
    const e = group(head, [s * X, Y, o.eyeZ ?? 0.86]); e.rotation.y = s * 0.36; e.rotation.x = -0.05;
    if (o.patch) add(head, SPH, o.patch, [s * (X + 0.03), Y - 0.03, 0.79], [0.24, 0.28, 0.12], [0, s * 0.4, s * 0.5]);
    const white = add(e, SPH, 0xffffff, [0, 0, 0.0], [0.17, 0.2, 0.09], null, { roughness: 0.3 }); white.castShadow = false;
    const pupil = group(e, [0, 0, 0.055]);
    add(pupil, SPH, 0x2a1522, [0, 0, 0], [0.115, 0.145, 0.05], null, { roughness: 0.2 });
    add(pupil, SPH, new T.MeshBasicMaterial({ color: 0xffffff }), [0.035, 0.055, 0.04], [0.038, 0.045, 0.02]);
    add(pupil, SPH, new T.MeshBasicMaterial({ color: 0xffffff }), [-0.035, -0.05, 0.042], [0.018, 0.02, 0.01]);
    eyes.push({ e, pupil });
    const b = add(head, cap(0.028, 0.16), o.browC, [s * X, Y + 0.29, 0.9], null, [0, s * 0.35, 1.57]); brows.push({ b, s, y: Y + 0.29 });
    const c = add(head, SPH, o.cheek || 0xf58b93, [s * (X + 0.2), Y - 0.25, 0.77], [0.12, 0.075, 0.04], [0, s * 0.6, 0]); c.castShadow = false; c.material = new T.MeshStandardMaterial({ color: o.cheek || 0xf58b93, transparent: true, opacity: 0.6 });
  }
  // mouth: a line bent across the muzzle, plus an open shape for big smiles
  const N = 11, pts = new Float32Array(N * 3), idx = []; BHS.tubeIndex(idx, 0, N, 6);
  const geo = BHS.tubeGeometry(N * 6, idx), line = new T.Mesh(geo, mat(0x4a1c2e)); line.frustumCulled = false; head.add(line);
  const hole = add(head, SPH, 0x7a1f35, [0, 0, 0], 0.01); hole.castShadow = false; const tongue = add(head, SPH, 0xf27a86, [0, 0, 0], 0.01); tongue.castShadow = false;
  const m = o.muzzle, my = o.mouthY, mw = o.mouthW || 0.2;
  const surf = (x, y) => { const a = 1 - ((x - m[0]) / m[3]) ** 2 - ((y - m[1]) / m[4]) ** 2; return m[2] + m[5] * Math.sqrt(Math.max(0.02, a)); };
  f.tick = (dt, t) => {
    const k = 1 - Math.exp(-dt * 8); f.mood = lerp(f.mood, f.want, k); f.open = lerp(f.open, f.wantOpen, k);
    f.blink -= dt; if (f.blink < -0.13) f.blink = 1.5 + Math.random() * 3.5; const shut = f.blink < 0 ? 0.08 : 1;
    const joy = clamp((f.mood - 0.75) * 4);   // very happy eyes squeeze up
    for (const { e, pupil } of eyes) { const wink = e === eyes[1].e ? 1 - f.wink * 0.92 : 1; e.scale.y = lerp(e.scale.y, Math.min(shut, wink) * (1 - joy * 0.25) * (1 + f.open * 0.12), 0.5); pupil.position.x = lerp(pupil.position.x, f.lx * 0.045, k); pupil.position.y = lerp(pupil.position.y, f.ly * 0.05, k); }
    for (const { b, s, y } of brows) { b.position.y = y + f.open * 0.05 + Math.max(0, f.mood) * 0.03; b.rotation.z = 1.57 - s * (f.mood < 0 ? -f.mood * 0.5 : 0.14); }
    for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, x = u * mw * (1 + Math.abs(f.mood) * 0.25), y = my + (u * u - 0.55) * 0.13 * f.mood; pts[i * 3] = x; pts[i * 3 + 1] = y; pts[i * 3 + 2] = surf(x, y) + 0.012; }
    BHS.sweep(geo.attributes.position.array, geo.attributes.normal.array, 0, pts, 0, N, () => 0.022, 6, 0, 0, 1); geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    const op = Math.max(f.open, joy); hole.visible = tongue.visible = op > 0.08;
    hole.position.set(0, my - 0.06 * op, surf(0, my - 0.06) - 0.012); hole.scale.set(mw * 0.72 * op, 0.11 * op, 0.035);
    tongue.position.set(0, my - 0.11 * op, surf(0, my - 0.1) + 0.003); tongue.scale.set(mw * 0.4 * op, 0.05 * op, 0.03);
    if (f.lick) { const w = Math.min(mw * 0.5, 0.11); tongue.position.set(0, my - 0.19 * op, surf(0, my - 0.12) + 0.05); tongue.scale.set(w, 0.15 * op, 0.04); }   // sticking it out
  };
  f.tick(0, 0); return f;
}
function makeEar(parent, kind, c, side) {
  const g = group(parent), e = EARS[kind]; if (!e) return g;
  const out = c.earOut || c.fur; g.position.set(side * e[0] * 0.94, e[1] * 0.9, e[2]);
  if (kind === 'point') { g.rotation.z = -side * 0.42; add(g, cone(0.32, 0.72, 24), out, [0, 0.3, 0], [1, 1, 0.55]); add(g, cone(0.2, 0.5, 24), c.earC, [0, 0.25, 0.1], [1, 1, 0.42]); }
  if (kind === 'round') { g.rotation.z = -side * 0.6; add(g, SPH, out, [0, 0.2, 0], [0.32, 0.32, 0.17]); add(g, SPH, c.earC, [0, 0.2, 0.1], [0.2, 0.2, 0.1]); }
  if (kind === 'big') { g.rotation.z = -side * 0.6; add(g, SPH, out, [0, 0.4, 0], [0.52, 0.52, 0.12]); add(g, SPH, c.earC, [0, 0.4, 0.07], [0.38, 0.38, 0.08]); }
  if (kind === 'fold') { g.rotation.z = -side * 0.45; add(g, cone(0.27, 0.5, 20), out, [0, 0.18, 0], [1, 1, 0.5]); add(g, cone(0.22, 0.36, 20), c.earC, [0, 0.33, 0.17], [1, 1, 0.4], [2.3, 0, 0]); }
  if (kind === 'fluffy') { g.rotation.z = -side * 0.9; add(g, SPH, out, [0, 0.3, 0], [0.42, 0.42, 0.2]); add(g, SPH, c.earC, [0, 0.28, 0.12], [0.27, 0.27, 0.13]); for (let i = 0; i < 9; i++) { const a = i / 8 * 3.9 - 0.4; add(g, SPH, out, [Math.cos(a) * 0.36, 0.3 + Math.sin(a) * 0.36, 0], [0.13, 0.13, 0.13]); } }
  if (kind === 'flop') { g.rotation.z = side * 0.22; add(g, SPH, c.earC, [side * 0.14, -0.42, 0], [0.17, 0.55, 0.3], [0, 0, side * 0.1]); }
  return g;
}
// Client: root sits on the seat; head centre is 1.95 above it.
BHS.makeClient = function (sp) {
  const c = SPECIES[sp], root = new T.Group(), body = group(root);
  add(body, SPH, c.shirt, [0, 0.55, 0], [0.62, 0.72, 0.52]); add(body, SPH, c.fur, [0, 1.08, 0], [0.3, 0.25, 0.28]);
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const a = group(body, [s * 0.52, 0.85, 0.05]); add(a, cap(0.13, 0.42), c.shirt, [s * 0.1, -0.22, 0.05], null, [-0.2, 0, s * 0.35]); add(a, SPH, c.fur, [s * 0.2, -0.52, 0.12], 0.15); arms.push(a);
    const l = group(body, [s * 0.27, 0.1, 0.2]); add(l, cap(0.17, 0.35), c.fur, [0, -0.18, 0.05]); add(l, SPH, c.fur, [0, -0.45, 0.17], [0.2, 0.14, 0.28]); legs.push(l);
  }
  // salon cape
  const pr = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pr.push(new T.Vector2(0.3 + 0.75 * Math.pow(t, 0.55) + 0.05 * t * t, 1.12 - 0.05 * t - 1.02 * Math.pow(t, 1.7))); }
  const cg = new T.LatheGeometry(pr, 56), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i), a = Math.atan2(z, x), h = clamp((1.0 - cp.getY(i)) / 1); const f = 1 + Math.sin(a * 11) * 0.045 * h; cp.setXYZ(i, x * f, cp.getY(i), z * f); }
  cg.computeVertexNormals();
  const cape = new T.Mesh(cg, new T.MeshStandardMaterial({ map: capeTexture(), roughness: 0.7, side: T.DoubleSide })); cape.castShadow = cape.receiveShadow = true;
  const cw = group(root); cw.add(cape); add(cw, tor(0.34, 0.075), 0xffffff, [0, 1.1, 0], null, [1.57, 0, 0]); cw.visible = false;
  const head = group(root, [0, 1.95, 0]);
  add(head, new T.SphereGeometry(1, 48, 36), c.fur, [0, 0, 0], [HR[0] * 0.985, HR[1] * 0.985, HR[2] * 0.985]);
  const ears = [makeEar(head, c.ear, c, -1), makeEar(head, c.ear, c, 1)];
  let muz = [0, -0.33, 0.72, 0.42, 0.3, 0.38], mouthY = -0.42, mouthW = 0.17, extra = {};
  if (sp === 'frog') { muz = [0, 0, 0, 0.985, 0.925, 0.935]; mouthY = -0.36; mouthW = 0.42; extra = { eyeX: 0.42, eyeY: 0.12, eyeZ: 0.86 }; for (const s of [-1, 1]) { add(head, SPH, c.fur, [s * 0.42, 0.15, 0.74], [0.25, 0.27, 0.2]); add(head, SPH, 0x4f8a38, [s * 0.05, -0.13, 0.93], [0.018, 0.026, 0.02]); } add(head, SPH, c.light, [0, -0.6, 0.45], [0.62, 0.3, 0.42]); }
  else if (sp === 'pig') { add(head, SPH, c.fur, [0, -0.33, 0.7], [0.42, 0.3, 0.32]); add(head, cyl(0.22, 0.24, 0.22, 28), c.nose, [0, -0.16, 1.0], [1, 1, 0.78], [1.5, 0, 0]); for (const s of [-1, 1]) add(head, SPH, 0xc85a6c, [s * 0.08, -0.15, 1.108], [0.035, 0.055, 0.02]); mouthY = -0.45; muz[5] = 0.33; }
  else {
    const big = sp === 'koala'; add(head, SPH, c.light, [0, -0.33, 0.72], sp === 'fox' ? [0.42, 0.28, 0.42] : [0.42, 0.3, 0.38]); if (sp === 'fox') muz[5] = 0.42;
    if (sp === 'fox') for (const s of [-1, 1]) add(head, SPH, c.light, [s * 0.52, -0.35, 0.58], [0.34, 0.26, 0.24], [0, s * 0.6, s * 0.3]);
    add(head, SPH, c.nose, [0, big ? -0.08 : -0.17, big ? 0.99 : 1.06], big ? [0.17, 0.24, 0.12] : [0.12, 0.085, 0.08], null, { roughness: 0.3 });
    if (sp === 'cat' || sp === 'mouse') for (const s of [-1, 1]) for (const k of [-1, 0, 1]) add(head, cyl(0.009, 0.004, 0.5, 5), 0x8d7f8c, [s * 0.58, -0.3 + k * 0.07, 0.86], null, [0, s * 0.5, 1.57 + s * k * 0.15]);
  }
  const face = makeFace(head, { browC: c.hair === 0xe8dcc4 || c.hair === 0xf0c35a ? 0x6b4a3a : c.hair, patch: c.patch, muzzle: muz, mouthY, mouthW, ...extra });
  const eyes = { x: extra.eyeX ?? 0.36, y: extra.eyeY ?? 0.06, z: extra.eyeZ ?? 0.86 };   // where glasses go
  return { sp, eyes, info: c, root, body, cape: cw, head, face, ears, arms, legs };
};
let capeTex; function capeTexture() {
  if (capeTex) return capeTex; const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#f26a4b'; for (let i = 0; i < 16; i += 2) x.fillRect(i * 32, 0, 32, 128);
  capeTex = new T.CanvasTexture(c); capeTex.colorSpace = T.SRGBColorSpace; capeTex.wrapS = T.RepeatWrapping; return capeTex;
}

/* ---------- the hairdresser ---------- */
BHS.makeBunny = function (fur = 0xffffff) {
  const root = new T.Group(), F = new T.MeshStandardMaterial({ color: fur, roughness: 0.85 }), pink = 0xf7a9b4, body = group(root);
  for (const s of [-1, 1]) add(root, SPH, F, [s * 0.36, 0.16, 0.22], [0.28, 0.17, 0.48]);
  add(body, SPH, F, [0, 1.02, 0], [0.78, 0.95, 0.7]); add(body, SPH, F, [0, 0.75, -0.72], 0.26);
  const ap = new T.Mesh(new T.SphereGeometry(1, 32, 20, 0.35, 2.44, 0.95, 1.5), new T.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.7, side: T.DoubleSide })); ap.scale.set(0.83, 1.0, 0.76); ap.position.set(0, 1.0, 0); ap.castShadow = true; body.add(ap);
  add(body, rbox(0.52, 0.3, 0.06, 0.08), 0xffc24d, [0, 0.72, 0.74], null, [0.15, 0, 0]);
  add(body, cyl(0.02, 0.02, 0.35, 8), 0xe8eef2, [0.1, 0.92, 0.79], null, [0.1, 0, -0.1], METAL); add(body, rbox(0.12, 0.34, 0.04, 0.02), 0x2f8f8a, [-0.1, 0.92, 0.77], null, [0.1, 0, 0.1]);
  add(body, tor(0.42, 0.06), 0xff7a1a, [0, 1.75, 0.02], null, [1.45, 0, 0]);
  const head = group(root, [0, 2.45, 0]); add(head, new T.SphereGeometry(1, 40, 30), F, [0, 0, 0], [0.88, 0.8, 0.8]);
  const muz = [0, -0.22, 0.56, 0.36, 0.24, 0.32]; add(head, SPH, F, [0, -0.22, 0.56], [0.36, 0.24, 0.32]); add(head, SPH, pink, [0, -0.08, 0.86], [0.085, 0.06, 0.05]);
  for (const s of [-1, 1]) add(head, rbox(0.075, 0.12, 0.04, 0.02), 0xffffff, [s * 0.04, -0.36, 0.83]);
  const face = makeFace(head, { eyeX: 0.31, eyeY: 0.1, eyeZ: 0.7, browC: 0x6b4a5a, muzzle: muz, mouthY: -0.27, mouthW: 0.13 });
  const ears = [-1, 1].map(s => { const e = group(head, [s * 0.32, 0.62, -0.02]); e.rotation.z = -s * 0.16; add(e, SPH, F, [0, 0.58, 0], [0.2, 0.68, 0.12]); add(e, SPH, pink, [0, 0.58, 0.07], [0.12, 0.52, 0.07]); return e; });
  const bow = makeAccessory('bow', 0xff7a1a); bow.position.set(0.46, 0.66, 0.26); bow.scale.setScalar(1.25); bow.rotation.set(-0.3, 0.3, -0.4); head.add(bow);
  const armL = group(body, [0.68, 1.45, 0.12]); add(armL, cap(0.15, 0.5), F, [0.08, -0.3, 0.1], null, [-0.35, 0, 0.25]); add(armL, SPH, F, [0.16, -0.66, 0.24], 0.19);
  const armR = group(body, [-0.68, 1.45, 0.12]); add(armR, cap(0.15, 0.5), F, [-0.08, -0.3, 0.1], null, [-0.35, 0, -0.25]); add(armR, SPH, F, [-0.16, -0.66, 0.24], 0.19);
  // the stretchy tool arm lives in world space
  const n = 14, idx = []; BHS.tubeIndex(idx, 0, n, 8); const ag = BHS.tubeGeometry(n * 8, idx), arm = new T.Mesh(ag, F); arm.frustumCulled = false; arm.castShadow = true;
  const pts = new Float32Array(n * 3), sh = new T.Vector3();
  const reach = to => { sh.set(-0.62, 1.42, 0.2); root.localToWorld(sh); const mx = (sh.x + to.x) / 2 + 0.25, my = Math.min(sh.y, to.y) - 0.25, mz = (sh.z + to.z) / 2 + 0.75; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; pts[i * 3] = sh.x * a + mx * b + to.x * c; pts[i * 3 + 1] = sh.y * a + my * b + to.y * c; pts[i * 3 + 2] = sh.z * a + mz * b + to.z * c; } BHS.sweep(ag.attributes.position.array, ag.attributes.normal.array, 0, pts, 0, n, i => lerp(0.17, 0.12, i / (n - 1)), 8, 0, 1, 0); ag.attributes.position.needsUpdate = ag.attributes.normal.needsUpdate = true; };
  return { root, body, head, face, ears, armL, armR, arm, reach, fur: F };
};
BHS.makePaw = F => { const g = new T.Group(); add(g, SPH, F, [0, 0, 0], [0.19, 0.17, 0.17]); for (const k of [-1, 0, 1]) add(g, SPH, F, [k * 0.09, 0.09, 0.13], 0.075); add(g, SPH, F, [-0.15, 0.03, 0.1], 0.07); return g; };

/* ---------- clips and bows ---------- */
function makeAccessory(type, c = 0xff5a8a) {
  const g = new T.Group();
  if (type === 'bow') { for (const s of [-1, 1]) { add(g, SPH, c, [s * 0.17, 0.02, 0.02], [0.17, 0.125, 0.075], [0, 0, s * 0.35]); add(g, SPH, new T.Color(c).multiplyScalar(0.7).getHex(), [s * 0.19, 0.02, 0.075], [0.08, 0.055, 0.03], [0, 0, s * 0.35]); add(g, cap(0.035, 0.12), c, [s * 0.09, -0.14, 0], null, [0, 0, s * 0.5]); } add(g, SPH, c, [0, 0, 0.05], [0.07, 0.08, 0.07]); }
  if (type === 'flower') { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(g, SPH, c, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0], [0.085, 0.085, 0.045]); } add(g, SPH, 0xffc824, [0, 0, 0.03], [0.075, 0.075, 0.05]); }
  if (type === 'star') add(g, puffy(starShape(0.21, 0.1)), c, [0, 0, 0.02], null, null, { roughness: 0.3 });
  if (type === 'butterfly') {
    add(g, cap(0.025, 0.2), 0x3a2430, [0, 0, 0.1]); const w = [-1, 1].map(s => { const q = group(g, [0, 0, 0.1]); add(q, SPH, c, [s * 0.15, 0.08, 0], [0.15, 0.13, 0.015], [0, 0, s * 0.5]); add(q, SPH, 0xffe08a, [s * 0.11, -0.09, 0], [0.1, 0.09, 0.015]); add(q, SPH, 0xffffff, [s * 0.18, 0.1, 0.012], [0.04, 0.04, 0.01]); return q; });
    g.userData.tick = t => { const a = 0.25 + Math.abs(Math.sin(t * 5)) * 0.95; w[0].rotation.y = a; w[1].rotation.y = -a; };
  }
  if (type === 'carrot') { add(g, cone(0.09, 0.36, 16), 0xff7a1a, [0, -0.04, 0.05], null, [0, 0, 3.1416 - 0.3]); for (const k of [-1, 0, 1]) add(g, SPH, 0x3f9a4a, [-0.06 + k * 0.05, 0.2, 0.05], [0.028, 0.1, 0.028], [0, 0, 0.3 - k * 0.4]); }
  if (type === 'cherry') { for (const s of [-1, 1]) { add(g, SPH, 0xe0203a, [s * 0.1, -0.06, 0.08], 0.095, null, { roughness: 0.2 }); add(g, cyl(0.012, 0.012, 0.24, 6), 0x3f7a3a, [s * 0.05, 0.1, 0.07], null, [0, 0, s * 0.45]); } add(g, SPH, 0x4fa84f, [0.08, 0.21, 0.07], [0.09, 0.045, 0.02], [0, 0, 0.3]); }
  if (type === 'crown') { add(g, cyl(0.3, 0.26, 0.14, 28), 0xffc02e, [0, 0.09, 0], null, null, METAL); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; add(g, cone(0.08, 0.2, 8), 0xffc02e, [Math.cos(a) * 0.27, 0.23, Math.sin(a) * 0.27], null, null, METAL); add(g, SPH, i % 2 ? 0xe0203a : 0x39a5e0, [Math.cos(a) * 0.28, 0.35, Math.sin(a) * 0.28], 0.038, null, { roughness: 0.2 }); } }
  return g;
}
BHS.makeAccessory = makeAccessory;

/* ---------- hats and glasses ----------
   A hat's origin is the middle of its opening, and y is up. Sizes are in head radii.
     r: how wide the opening is, which decides how far down the head it sits
     brim: how far out it keeps hair from poking up through it
     spin: the turn buttons send it round the head instead of tilting it
     open: sits among the hair and never flattens it (at: where, if not on top)
     prize: only in the tray once that dress-up party has been won, or during it */
const WEAR = BHS.WEAR = {
  party: { name: 'Party hat', slot: 'hat', color: 0xff4f9a, r: 0.42, brim: 0.46 },
  tophat: { name: 'Top hat', slot: 'hat', color: 0x241c2c, r: 0.54, brim: 0.86 },
  cap: { name: 'Cap', slot: 'hat', color: 0xe32636, r: 0.98, brim: 1.35, spin: true },
  pirate: { name: 'Pirate hat', slot: 'hat', color: 0x241c2c, r: 0.68, brim: 0.95 },
  sunhat: { name: 'Sun hat', slot: 'hat', color: 0xff7f1a, r: 0.62, brim: 1.28 },
  round: { name: 'Round glasses', slot: 'glasses', color: 0x2f7fe8 },
  hearts: { name: 'Heart glasses', slot: 'glasses', color: 0xff4f9a },
  stars: { name: 'Star glasses', slot: 'glasses', color: 0xffd21f },
  shades: { name: 'Sunglasses', slot: 'glasses', color: 0x241c2c },
  patch: { name: 'Eyepatch', slot: 'glasses', color: 0x241c2c, prize: 'pirate' },
  tiara: { name: 'Shell tiara', slot: 'hat', color: 0xff8fc0, r: 0.78, open: true, prize: 'mermaid' },
  horn: { name: 'Unicorn horn', slot: 'hat', color: 0xfbf6ee, r: 0.2, open: true, at: [0, 0.8, 0.52], prize: 'unicorn' }
};
const darker = (c, k = 0.7) => new T.Color(c).multiplyScalar(k).getHex();
const HATS = {
  party(g, c) {
    add(g, cone(0.43, 1, 32), c, [0, 0.48, 0]); add(g, tor(0.42, 0.045), 0xfbf6ee, [0, 0, 0], null, [1.57, 0, 0]);
    for (let i = 0; i < 14; i++) { const u = 0.14 + (i % 7) * 0.105, a = i * 2.4, r = 0.43 * (1 - u); add(g, SPH, i % 2 ? 0xffffff : 0xffd22e, [Math.cos(a) * r, u - 0.02, Math.sin(a) * r], 0.055 * (1.15 - u * 0.6)); }
    for (let i = 0; i < 7; i++) { const a = i / 6 * 6.283; add(g, SPH, 0xffd22e, i === 6 ? [0, 1.08, 0] : [Math.cos(a) * 0.09, 0.99, Math.sin(a) * 0.09], 0.085); }
  },
  tophat(g, c) {
    add(g, cyl(0.84, 0.84, 0.05, 40), c); add(g, tor(0.84, 0.045), c, [0, 0.01, 0], null, [1.57, 0, 0]);
    add(g, cyl(0.62, 0.54, 0.82, 36), c, [0, 0.42, 0]); add(g, tor(0.595, 0.03), c, [0, 0.82, 0], null, [1.57, 0, 0]); add(g, cyl(0.567, 0.56, 0.17, 36), c === 0xe32636 ? 0xffd22e : 0xe32636, [0, 0.12, 0]);
  },
  cap(g, c) {
    add(g, new T.SphereGeometry(1, 36, 14, 0, 6.2832, 0, 1.5708), c, [0, 0, 0], [0.99, 0.8, 0.99]); add(g, tor(0.98, 0.03), darker(c), [0, 0.01, 0], null, [1.57, 0, 0]);
    for (let i = 0; i < 3; i++) add(g, tor(1, 0.012, 3.1416), darker(c), [0, 0, 0], [0.992, 0.805, 0.992], [0, i * 1.047, 0]);
    add(g, SPH, darker(c), [0, 0.03, 1.1], [0.68, 0.05, 0.62], [0.04, 0, 0]); add(g, SPH, 0xffffff, [0, 0.8, 0], [0.09, 0.05, 0.09]);
    add(g, puffy(starShape(0.2, 0.09), 0.04), 0xffffff, [0, 0.42, 0.87], null, [-0.55, 0, 0]);
  },
  pirate(g, c) {
    add(g, new T.SphereGeometry(1, 32, 12, 0, 6.2832, 0, 1.5708), c, [0, 0, 0], [0.74, 0.66, 0.68]); add(g, tor(0.7, 0.04), c, [0, 0.01, 0], [1, 0.95, 1], [1.57, 0, 0]);
    const flap = (k, z, col, h) => {   // a curved plate, bent round the head
      const s = new T.Shape(); s.moveTo(-1.08 * k, 0.1); s.quadraticCurveTo(-0.72, 0.38, -0.5, 0.62 * h * k); s.quadraticCurveTo(0, 1.02 * h * k, 0.5, 0.62 * h * k); s.quadraticCurveTo(0.72, 0.38, 1.08 * k, 0.1); s.quadraticCurveTo(0, -0.22 * k, -1.08 * k, 0.1);
      const q = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + z - 0.5 * p.getX(i) ** 2); q.computeVertexNormals(); return q;
    };
    for (const [ry, h] of [[0, 1], [3.1416, 0.85]]) { add(g, flap(1, 0.7, c, h), c, [0, 0, 0], null, [0, ry, 0]); add(g, flap(1.05, 0.67, 0, h), 0xffc02e, [0, 0, 0], null, [0, ry, 0]); }
    const W = 0xfbf6ee, z = 0.76; for (const s of [-1, 1]) { add(g, cap(0.032, 0.42), W, [0, 0.29, z], null, [0, 0, s * 1.1]); add(g, SPH, 0x241c2c, [s * 0.062, 0.38, z + 0.085], [0.042, 0.05, 0.03]); }
    add(g, SPH, W, [0, 0.38, z + 0.02], [0.155, 0.145, 0.08]); add(g, rbox(0.15, 0.11, 0.09, 0.03), W, [0, 0.25, z + 0.02]);
  },
  tiara(g, c) {
    const q = group(g, [0, 0, 0.02]), GOLD = 0xffc94d, M = { roughness: 0.25, metalness: 0.3 }; q.rotation.x = 0.22;
    add(q, tor(0.9, 0.04, 3.5), GOLD, [0, 0, 0], null, [1.57, 0, -0.18], M);
    const fan = (k, c) => {   // a scallop shell: ribs spreading from one point
      const f = new T.Group(); for (let i = -3; i <= 3; i++) add(f, SPH, i % 2 ? darker(c, 0.82) : c, [Math.sin(i * 0.36) * 0.17, Math.cos(i * 0.36) * 0.17, -Math.abs(i) * 0.006], [0.052, 0.19 - Math.abs(i) * 0.012, 0.05], [0, 0, -i * 0.36], { roughness: 0.4 });
      add(f, SPH, 0xffffff, [0, 0.0, 0.05], 0.06, null, { roughness: 0.15 }); f.scale.setScalar(k); return f;
    };
    for (const [a, k] of [[0, 1.35], [0.5, 0.95], [-0.5, 0.95], [0.94, 0.7], [-0.94, 0.7]]) { const f = fan(k, c); f.position.set(Math.sin(a) * 0.92, 0.03, Math.cos(a) * 0.92); f.rotation.y = a; q.add(f); }
    for (const a of [0.26, -0.26, 0.73, -0.73, 1.16, -1.16]) add(q, SPH, 0xffffff, [Math.sin(a) * 0.93, 0.05, Math.cos(a) * 0.93], 0.05, null, { roughness: 0.15 });
  },
  horn(g, c) {
    const q = group(g); q.rotation.x = 0.42; add(q, cone(0.17, 1.05, 28), c, [0, 0.5, 0], null, null, { roughness: 0.35 });
    const turns = []; for (let i = 0; i <= 60; i++) { const t = i / 60, r = 0.168 * (1 - t * 0.93), a = t * 26; turns.push(new T.Vector3(Math.cos(a) * r, t * 0.96, Math.sin(a) * r)); }
    add(q, new T.TubeGeometry(new T.CatmullRomCurve3(turns), 160, 0.02, 6), 0xffc94d, [0, 0, 0], null, null, { roughness: 0.25, metalness: 0.3 });
    [0xff8fc0, 0x9fd8ff, 0xffd86b, 0xc9a2f2, 0xff8fc0].forEach((k, i) => { const a = (i - 2) * 0.75, f = makeAccessory('flower', k); f.position.set(Math.sin(a) * 0.24, 0.02, Math.cos(a) * 0.24); f.rotation.set(-0.5, a, 0, 'YXZ'); f.scale.setScalar(0.72); q.add(f); });
  },
  sunhat(g, c) {
    const S = 0xf6d58a, pr = [[0.6, 0.02], [0.9, 0.0], [1.18, -0.07], [1.27, -0.09], [1.27, -0.05], [1.18, -0.02], [0.9, 0.05], [0.64, 0.08], [0.61, 0.32], [0.52, 0.48], [0.3, 0.56], [0, 0.57]].map(p => new T.Vector2(...p));
    add(g, new T.LatheGeometry(pr, 44), new T.MeshStandardMaterial({ color: S, roughness: 0.9, side: T.DoubleSide })); for (const r of [0.8, 0.98, 1.14]) add(g, tor(r, 0.012), darker(S, 0.8), [0, r < 0.9 ? 0.065 : r < 1 ? 0.035 : -0.002, 0], null, [1.57, 0, 0]);
    add(g, cyl(0.625, 0.65, 0.16, 40), c, [0, 0.15, 0]); const f = makeAccessory('flower', c === 0xfbf6ee ? 0xff4f9a : 0xfbf6ee); f.scale.setScalar(1.35); f.position.set(0.3, 0.2, 0.6); f.rotation.y = 0.46; g.add(f);
  }
};
// Glasses: origin between the eyes, front facing +z. eyes: where this animal's eyes are.
function makeGlasses(g, type, c, eyes) {
  const frame = k => type === 'hearts' ? heartShape(0.31 * k) : type === 'stars' ? starShape(0.36 * k, 0.225 * k) : type === 'shades' ? (() => { const s = new T.Shape(), w = 0.29 * k, h = 0.2 * k; s.moveTo(-w, h); s.lineTo(w, h); s.quadraticCurveTo(w * 1.05, -h * 0.6, w * 0.45, -h * 1.15); s.quadraticCurveTo(-w * 0.2, -h * 1.35, -w * 0.75, -h * 0.7); s.quadraticCurveTo(-w, -h * 0.2, -w, h); return s; })() : new T.Shape().absarc(0, 0, 0.26 * k, 0, Math.PI * 2);
  const lens = new T.MeshStandardMaterial(type === 'shades' ? { color: 0x1c1626, roughness: 0.12, transparent: true, opacity: 0.88 } : { color: type === 'round' ? 0xe4f5ff : c, roughness: 0.1, transparent: true, opacity: type === 'round' ? 0.18 : 0.3, depthWrite: false });
  const M = { roughness: 0.3 }, X = eyes.x;
  for (const s of [-1, 1]) {
    const e = group(g, [s * X, 0, 0]); e.rotation.y = s * 0.2; e.scale.x = type === 'shades' ? s : 1;
    const o = frame(1.13); o.holes.push(new T.Path(frame(0.86).getPoints(24))); const rim = new T.ExtrudeGeometry(o, { depth: 0.045, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 20 });
    add(e, rim, c, [0, 0, 0], null, null, M); const l = add(e, new T.ShapeGeometry(frame(0.95), 20), lens, [0, 0, 0.02]); l.castShadow = false; l.material.side = T.DoubleSide;
    if (type === 'shades') for (const k of [0, 1]) { const q = add(e, cap(0.014, 0.13 - k * 0.05), 0xffffff, [-0.13 + k * 0.06, 0.05, 0.035], null, [0, 0, -0.6]); q.castShadow = false; }
    const arm = new T.CatmullRomCurve3([[X + 0.26, 0.06, -0.03], [X + 0.4, 0.07, -0.16], [0.99, 0.08, -0.5], [1.05, 0.07, -0.95], [1.03, -0.06, -1.1]].map(p => new T.Vector3(s * p[0], p[1], p[2]))); add(g, new T.TubeGeometry(arm, 24, 0.028, 8), c, [0, 0, 0], null, null, M);
  }
  add(g, new T.TubeGeometry(new T.CatmullRomCurve3([[-X + 0.24, 0.05, 0.05], [0, 0.11, 0.09], [X - 0.24, 0.05, 0.05]].map(p => new T.Vector3(...p))), 12, 0.03, 8), c, [0, 0, 0], null, null, M);
}
function makePatch(g, c, eyes) {   // over one eye, with a strap right round the head
  const Y = eyes.y ?? 0.06, Z = (eyes.z ?? 0.86) + 0.17, X = eyes.x, M = { roughness: 0.55 }, p = group(g, [X, 0, -0.03]); p.rotation.y = 0.36;
  add(p, SPH, c, [0, 0, 0], [0.27, 0.28, 0.1], null, M); add(p, tor(0.262, 0.022), darker(c, c === 0x241c2c ? 2.2 : 0.7), [0, 0, 0.005], [1, 1.04, 1]); add(p, puffy(heartShape(0.1), 0.03), 0xfbf6ee, [0, 0.01, 0.1]);
  const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, y = Y + 0.12 + (X - Math.sin(a)) * 0.34, r = Math.sqrt(1 - (y / HR[1]) ** 2) * 1.035; pts.push(new T.Vector3(Math.sin(a) * HR[0] * r, y - Y, Math.cos(a) * HR[2] * r - Z)); }
  add(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 80, 0.03, 8, true), c, [0, 0, 0], null, null, M);
}
BHS.makeWear = (type, c = WEAR[type].color, eyes = { x: 0.36 }) => { const g = new T.Group(); if (HATS[type]) HATS[type](g, c); else if (type === 'patch') makePatch(g, c, eyes); else makeGlasses(g, type, c, eyes); return g; };

/* ---------- tools: working end at the origin, handle hanging down -y ---------- */
const RB = [0xe8364f, 0xff8a1f, 0xffd22e, 0x4cb84f, 0x3b8de0, 0x8a4fd0];
const TOOLS3D = {
  scissors(g) { const parts = [1, -1].map(s => { const b = group(g, [0, -0.5, s * 0.015]); add(b, cone(0.075, 0.6, 4), 0xe4ecf2, [0, 0.27, 0], [1, 1, 0.25], [0, 0, 0], METAL); add(b, cyl(0.03, 0.03, 0.22, 8), 0xff5a4a, [s * 0.06, -0.12, 0], null, [0, 0, s * 0.45]); add(b, tor(0.12, 0.038), 0xff5a4a, [s * 0.15, -0.34, 0]); return b; }); add(g, cyl(0.04, 0.04, 0.09, 12), 0x8a97a3, [0, -0.5, 0], null, [1.57, 0, 0]); g.userData.tick = (t, on) => { const a = on ? 0.1 + 0.28 * Math.abs(Math.sin(t * 16)) : 0.24; parts[0].rotation.z = a; parts[1].rotation.z = -a; }; },
  comb(g) { add(g, rbox(0.12, 1.15, 0.06, 0.05), 0x2f9fd0, [0.1, -0.45, 0]); for (let i = 0; i < 13; i++) add(g, cyl(0.016, 0.01, 0.2, 6), 0x2f9fd0, [-0.05, 0.08 - i * 0.052, 0], null, [0, 0, 1.57]); },
  clippers(g) { add(g, rbox(0.3, 0.75, 0.2, 0.1), 0x394a63, [0, -0.52, 0]); add(g, rbox(0.3, 0.2, 0.16, 0.04), 0xdfe6ec, [0, -0.1, 0], null, null, METAL); for (let i = 0; i < 7; i++) add(g, cone(0.02, 0.1, 5), 0xdfe6ec, [-0.12 + i * 0.04, 0.03, 0.03], null, null, METAL); add(g, rbox(0.08, 0.16, 0.04, 0.03), 0xff7a1a, [0, -0.42, 0.11]); g.userData.tick = (t, on) => { g.children[0].position.x = on ? Math.sin(t * 90) * 0.012 : 0; }; },
  shampoo(g) { add(g, cyl(0.24, 0.26, 0.55, 24), 0xff8fb0, [0, -0.62, 0]); add(g, SPH, 0xff8fb0, [0, -0.35, 0], [0.24, 0.1, 0.24]); add(g, cyl(0.07, 0.09, 0.16), 0xffffff, [0, -0.24, 0]); add(g, rbox(0.26, 0.08, 0.1, 0.03), 0xffffff, [-0.07, -0.13, 0]); add(g, SPH, 0xffffff, [0, -0.62, 0.21], [0.13, 0.13, 0.07]); for (const [x, y, r] of [[-0.18, 0.02, 0.09], [-0.05, 0.1, 0.06], [-0.26, 0.14, 0.05]]) add(g, SPH, 0xdff4ff, [x, y, 0.02], r, null, { roughness: 0.1 }); },
  dryer(g) { add(g, cyl(0.17, 0.12, 0.25, 24), 0x394a63, [0.1, 0, 0], null, [0, 0, 1.57]); add(g, cyl(0.23, 0.18, 0.4, 24), 0xf04f7c, [0.4, 0, 0], null, [0, 0, -1.57]); add(g, SPH, 0xf04f7c, [0.6, 0, 0], [0.16, 0.23, 0.23]); add(g, tor(0.13, 0.03), 0xffd22e, [0.72, 0, 0], null, [0, 1.57, 0]); add(g, cap(0.09, 0.45), 0xf04f7c, [0.45, -0.45, 0], null, [0, 0, 0.12]); g.userData.paw = [0.47, -0.5, 0.05]; },
  curler(g) { add(g, cyl(0.075, 0.075, 0.7, 18), 0xe4ecf2, [0, -0.25, 0], null, null, METAL); add(g, cap(0.1, 0.4), 0x8a4fd0, [0, -0.82, 0]); for (let i = 0; i < 5; i++) add(g, tor(0.115, 0.035), 0xd9762b, [0, 0 - i * 0.095, 0], null, [1.72, 0, 0]); add(g, SPH, 0x8a4fd0, [0, 0.11, 0], 0.08); },
  straightener(g) { const q = [1, -1].map(s => { const b = group(g, [0, -0.95, 0]); add(b, rbox(0.1, 0.95, 0.17, 0.04), 0x25a08f, [s * 0.075, 0.48, 0]); add(b, rbox(0.03, 0.42, 0.13, 0.01), 0xffd9a0, [s * 0.02, 0.7, 0], null, null, METAL); return b; }); g.userData.tick = (t, on) => q.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (on ? 0.02 : 0.14); }); },
  dye(g) { add(g, cap(0.055, 0.6), 0xe8a04a, [0, -0.72, 0]); add(g, cyl(0.1, 0.07, 0.14), 0xe4ecf2, [0, -0.34, 0], null, null, METAL); const tip = add(g, SPH, new T.MeshStandardMaterial({ color: 0xff4f9a, roughness: 0.35 }), [0, -0.14, 0], [0.13, 0.22, 0.09]); add(g, cone(0.09, 0.2, 16), tip.material, [0, 0.04, 0], [1, 1, 0.7]); g.userData.tint = c => tip.material.color.set(c); },
  braider(g) { add(g, cap(0.1, 0.45), 0xffc02e, [0, -0.72, 0]); add(g, SPH, 0xf04f7c, [0, -0.38, 0], [0.2, 0.1, 0.2]); const r = group(g, [0, -0.3, 0]); for (let i = 0; i < 3; i++) { const a = i * 2.094; add(r, cyl(0.03, 0.03, 0.36, 10), 0xf04f7c, [Math.cos(a) * 0.14, 0.14, Math.sin(a) * 0.14]); add(r, SPH, RB[i * 2], [Math.cos(a) * 0.14, 0.34, Math.sin(a) * 0.14], 0.075); } g.userData.tick = (t, on, dt) => { r.rotation.y += dt * (on ? 14 : 0.8); }; },
  ties(g) { add(g, cap(0.07, 0.4), 0x3b8de0, [0, -0.72, 0]); add(g, tor(0.2, 0.075), 0xff5a8a, [0, -0.2, 0], null, [1.2, 0, 0]); for (const s of [-1, 1]) add(g, SPH, 0xffd22e, [s * 0.09, -0.3, 0.24], 0.09, null, { roughness: 0.2 }); for (let i = 0; i < 5; i++) add(g, SPH, i % 2 ? 0xb8703a : 0xd08a4a, [(i - 2) * 0.08, 0.08 - Math.abs(i - 2) * 0.03, 0], [0.065, 0.3, 0.07], [0, 0, (2 - i) * 0.22]); g.userData.paw = [0, -0.75, 0]; },
  bun(g) { add(g, cap(0.07, 0.4), 0x8a4fd0, [0, -0.72, 0]); add(g, SPH, 0xffc94d, [0, -0.06, 0], [0.3, 0.27, 0.28]); [[0.23, 0.05], [0.14, 0.055], [0.05, 0.05]].forEach(([r, t], i) => add(g, tor(r, t), i % 2 ? 0xffdf8a : 0xf2ab2e, [0, -0.04, 0.17 + i * 0.05], null, [0, 0, i])); add(g, tor(0.2, 0.06), 0xff5a8a, [0, -0.32, 0], null, [1.57, 0, 0]); for (const s of [-1, 1]) { add(g, cyl(0.02, 0.02, 0.85, 8), 0x3b8de0, [0, 0, -0.05], null, [0, 0, s * 0.75]); add(g, SPH, 0xff5a8a, [s * 0.3, 0.32, -0.05], 0.06); } g.userData.paw = [0, -0.75, 0]; },
  clips(g) { const b = makeAccessory('bow', 0xff5a8a); b.scale.setScalar(1.6); g.add(b); g.userData.paw = [0, -0.3, -0.05]; g.userData.swap = (type, c) => { while (g.children.length) g.remove(g.children[0]); const m = makeAccessory(type, c); m.scale.setScalar(1.15); g.add(m); g.userData.tick = m.userData.tick; }; },
  dress(g) { const h = BHS.makeWear('tophat', 0x8a45d6), s = BHS.makeWear('hearts'); h.scale.setScalar(0.42); h.position.y = 0.02; h.rotation.z = -0.15; s.scale.setScalar(0.5); s.position.set(0, -0.28, 0.12); g.add(h, s); g.userData.paw = [0, -0.45, -0.1]; },
  gel(g) { add(g, cyl(0.24, 0.2, 0.5, 24), 0x5cc43f, [0, -0.55, 0]); add(g, cyl(0.26, 0.26, 0.12, 24), 0x2f6f2a, [0, -0.25, 0]); for (let i = 0; i < 5; i++) add(g, cone(0.055, 0.32, 10), 0xb6f06a, [-0.16 + i * 0.08, -0.06 + (i === 2 ? 0.06 : i % 2 ? 0.03 : 0), 0], null, [0, 0, (2 - i) * 0.2], { roughness: 0.2 }); },
  tonic(g) { add(g, SPH, 0xff7a1a, [0, -0.62, 0], 0.29, null, { roughness: 0.15 }); add(g, cyl(0.09, 0.11, 0.3), 0xff9a4a, [0, -0.28, 0], null, null, { roughness: 0.15 }); add(g, cyl(0.12, 0.1, 0.1), 0xb07a45, [0, -0.1, 0]); for (const k of [-1, 0, 1]) add(g, SPH, 0x4fb04a, [k * 0.07, 0.08, 0], [0.04, 0.16, 0.04], [0, 0, -k * 0.5]); add(g, SPH, 0xffffff, [0, -0.62, 0.24], [0.15, 0.13, 0.07]); },
  glitter(g) { add(g, cap(0.05, 0.6), 0xffffff, [0, -0.7, 0]); add(g, puffy(starShape(0.32, 0.15), 0.12), 0xffc02e, [0, -0.1, 0], null, null, { roughness: 0.2, metalness: 0.2 }); for (const [x, y, c] of [[-0.34, 0.12, 0xff7ac0], [0.32, 0.14, 0x6ad0ff], [-0.28, -0.36, 0xb58aff], [0.3, -0.38, 0x8af0a8]]) add(g, new T.OctahedronGeometry(0.07), c, [x, y, 0.02]); g.userData.paw = [0, -0.75, 0]; },
  mower(g) { add(g, rbox(0.62, 0.24, 0.4, 0.08), 0xe8364f, [0, 0, 0.05]); add(g, rbox(0.26, 0.16, 0.24, 0.05), 0x394a63, [0, 0.17, 0.05]); for (const x of [-0.24, 0.24]) add(g, cyl(0.12, 0.12, 0.09, 18), 0x2a2430, [x, -0.1, 0.27], null, [1.57, 0, 0]); for (const x of [-0.24, 0.24]) add(g, SPH, 0xffd22e, [x, -0.1, 0.32], [0.05, 0.05, 0.02]); for (const s of [-1, 1]) add(g, cyl(0.025, 0.025, 0.75, 8), 0xdfe6ec, [0.3 + 0.12, -0.35, s * 0.12], null, [0, 0, 0.5]); add(g, cyl(0.04, 0.04, 0.34, 10), 0x2a2430, [0.6, -0.67, 0], null, [1.57, 0, 0]); g.userData.paw = [0.6, -0.67, 0]; },
  balloon(g) { add(g, SPH, 0xe8364f, [0, -0.1, 0], [0.4, 0.46, 0.4], null, { roughness: 0.15 }); add(g, cone(0.07, 0.1), 0xe8364f, [0, -0.58, 0]); add(g, SPH, 0xffffff, [-0.16, 0.08, 0.32], [0.06, 0.1, 0.03], [0, 0, -0.4]); add(g, cyl(0.012, 0.012, 0.35, 6), 0xffffff, [0, -0.78, 0]); g.userData.paw = [0, -0.85, 0]; },
  rainbow(g) { add(g, cone(0.12, 0.2), 0xffffff, [0.02, 0, 0], null, [0, 0, 1.57]); RB.forEach((c, i) => add(g, tor(0.12 + i * 0.018, 0.04), c, [0.14 + i * 0.075, 0, 0], null, [0, 1.57, 0])); add(g, SPH, 0xffffff, [0.62, 0, 0], [0.18, 0.2, 0.2]); add(g, cap(0.08, 0.35), 0x8a4fd0, [0.62, -0.38, 0], null, [0, 0, 0.25]); g.userData.paw = [0.66, -0.45, 0.04]; },
  candy(g) { add(g, cone(0.11, 0.65), 0xfff2dc, [0, -0.72, 0], null, [3.1416, 0, 0]); for (const [x, y, z, r] of [[0, -0.1, 0, 0.3], [-0.2, -0.2, 0.05, 0.22], [0.2, -0.2, 0.05, 0.22], [0, 0.12, 0, 0.22], [0.08, -0.12, 0.2, 0.2], [-0.12, 0, 0.17, 0.19]]) add(g, SPH, x > 0.05 ? 0xffb8dc : 0xff9ccf, [x, y, z], r); },
  swirler(g) { add(g, cone(0.24, 0.6), 0xe0a050, [0, -0.7, 0], null, [3.1416, 0, 0]); [[0.24, -0.36], [0.2, -0.22], [0.15, -0.1], [0.09, 0.01]].forEach(([r, y], i) => add(g, tor(r * 0.62, r * 0.48), i % 2 ? 0xffb8d0 : 0xfff6e8, [0, y, 0], null, [1.6, 0.12, 0])); add(g, cone(0.06, 0.14), 0xfff6e8, [0, 0.12, 0]); g.userData.tick = (t, on, dt) => { g.rotation.y += on ? dt * 9 : 0; }; },
  sponge(g) { add(g, rbox(0.62, 0.4, 0.3, 0.12), 0xffd22e, [0, -0.1, 0]); for (const [x, y, r] of [[-0.18, 0, 0.05], [0.1, -0.08, 0.06], [0.2, 0.03, 0.035], [-0.05, -0.2, 0.04]]) add(g, SPH, 0xe0a51a, [x, y, 0.14], [r, r, 0.02]); for (const [x, y, r] of [[-0.25, 0.14, 0.13], [-0.05, 0.19, 0.16], [0.18, 0.15, 0.13], [0.3, 0.04, 0.08]]) add(g, SPH, 0xffffff, [x, y, 0.05], r, null, { roughness: 0.2 }); g.userData.paw = [0, -0.3, -0.05]; },
  shower(g) { add(g, cyl(0.28, 0.16, 0.16, 28), 0xe4ecf2, [0, 0, 0], null, [0.5, 0, 0], METAL); add(g, cyl(0.24, 0.24, 0.03, 28), 0x3b8de0, [0, 0.085, 0.045], null, [0.5, 0, 0]); add(g, cap(0.08, 0.6), 0x3b8de0, [0, -0.45, -0.08]); for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i < 6 ? 0.15 : 0; add(g, SPH, 0xffffff, [Math.cos(a) * r, 0.1 - Math.sin(a) * r * 0.48, 0.055 + Math.sin(a) * r * 0.88], 0.026); } for (const [x, y] of [[-0.2, 0.3], [0, 0.38], [0.2, 0.3], [-0.1, 0.5], [0.12, 0.52]]) add(g, SPH, 0x7fd0ff, [x, y, 0.1], [0.04, 0.07, 0.04], null, { roughness: 0.1 }); g.userData.paw = [0, -0.55, -0.08]; },
  towel(g) { for (let i = 0; i < 3; i++) add(g, rbox(0.72 - i * 0.05, 0.17, 0.5, 0.08), i % 2 ? 0xffffff : 0xff8fb0, [0, -0.28 + i * 0.16, 0], null, [0, 0, 0]); add(g, puffy(heartShape(0.11), 0.03), 0xff4f7a, [0, -0.12, 0.25]); g.userData.paw = [0, -0.4, -0.05]; }
};
BHS.makeTool = id => { const g = new T.Group(); TOOLS3D[id](g); if (g.userData.tick) g.userData.tick(0, false, 0); return g; };
BHS.makeHandMirror = tex => { const g = new T.Group(); add(g, tor(0.74, 0.09), 0xff7a1a, [0, 0, 0]); add(g, cyl(0.74, 0.74, 0.06, 40), 0xff7a1a, [0, 0, -0.05], null, [1.57, 0, 0]); const d = new T.Mesh(new T.CircleGeometry(0.72, 40), new T.MeshBasicMaterial({ map: tex })); d.position.z = 0.02; g.add(d); add(g, cap(0.1, 0.5), 0xff7a1a, [0, -1.1, 0]); return g; };

/* ---------- salon ---------- */
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
BHS.makeSalon = function (scene) {
  const g = group(scene), WALL = 0x2f8f8a, TRIM = 0xfff1dc;
  const floorT = canvasTex(256, 256, x => { x.fillStyle = '#fff1dc'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#f2a08a'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); }); floorT.wrapS = floorT.wrapT = T.RepeatWrapping; floorT.repeat.set(9, 8);
  const floor = add(g, new T.PlaneGeometry(27, 24), new T.MeshStandardMaterial({ map: floorT, roughness: 0.6 }), [0, 0, 6], null, [-1.5708, 0, 0]); floor.castShadow = false;
  const wall = (p, w, r) => { const q = group(g, p); q.rotation.y = r; const a = add(q, new T.PlaneGeometry(w, 12), WALL, [0, 6, 0]); a.castShadow = false; const b = add(q, new T.PlaneGeometry(w, 2.3), 0x237570, [0, 1.15, 0.02]); b.castShadow = false; add(q, rbox(w, 0.18, 0.14, 0.05), TRIM, [0, 2.35, 0.06]); add(q, rbox(w, 0.35, 0.14, 0.05), TRIM, [0, 0.17, 0.06]); return q; };
  const back = wall([0, 0, -6], 27, 0); wall([-11, 0, 5], 24, 1.5708); wall([11, 0, 5], 24, -1.5708);
  // window onto a sunny street
  const sky = canvasTex(512, 512, (x, w, h) => {
    const s = x.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#7fd0f2'); s.addColorStop(1, '#ffe9c2'); x.fillStyle = s; x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff'; for (const [a, b, r] of [[90, 110, 30], [125, 95, 38], [165, 112, 28], [350, 70, 24], [385, 58, 32], [420, 74, 22]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    x.fillStyle = '#9ccf7a'; x.beginPath(); x.ellipse(120, 430, 260, 130, 0, 0, 7); x.fill(); x.fillStyle = '#7dbb5f'; x.beginPath(); x.ellipse(430, 460, 250, 140, 0, 0, 7); x.fill();
    const house = (a, b, c, r) => { x.fillStyle = c; x.fillRect(a, b, 90, 90); x.fillStyle = r; x.beginPath(); x.moveTo(a - 12, b); x.lineTo(a + 45, b - 50); x.lineTo(a + 102, b); x.fill(); x.fillStyle = '#7a4a3a'; x.fillRect(a + 34, b + 45, 24, 45); x.fillStyle = '#fff3c4'; x.fillRect(a + 10, b + 14, 20, 20); x.fillRect(a + 62, b + 14, 20, 20); };
    house(60, 270, '#ffd9b0', '#e0644a'); house(320, 290, '#fbeef0', '#8a5fb8');
  });
  const win = group(back, [5.3, 5.6, 0.05]); const pane = new T.Mesh(new T.PlaneGeometry(4.6, 4.2), new T.MeshBasicMaterial({ map: sky })); pane.position.z = 0.02; win.add(pane);
  for (const [w, h, x, y] of [[5, 0.22, 0, 2.15], [5, 0.22, 0, -2.15], [0.22, 4.4, -2.35, 0], [0.22, 4.4, 2.35, 0], [0.12, 4.2, 0, 0], [4.6, 0.12, 0, 0]]) add(win, rbox(w, h, 0.16, 0.05), TRIM, [x, y, 0.08]);
  add(win, rbox(5.3, 0.16, 0.6, 0.05), TRIM, [0, -2.32, 0.3]);
  for (let i = 0; i < 10; i++) { const a = add(win, rbox(0.52, 0.12, 1.1, 0.05), i % 2 ? 0xffffff : 0xff7a1a, [-2.34 + i * 0.52, 2.3, 0.55], null, [0.5, 0, 0]); a.castShadow = false; }
  // shelves with bottles
  const shelf = (x, y, n, seed) => { const s = group(back, [x, y, 0.45]); add(s, rbox(3.4, 0.13, 0.7, 0.04), 0xc98452, [0, 0, 0]); for (let i = 0; i < n; i++) { const c = [0xff7a1a, 0xffd22e, 0xf27a9a, 0xfff1dc, 0x8a4fd0, 0x7cc25a][(i * seed + 1) % 6], h = 0.45 + ((i * 37 * seed) % 5) * 0.09, X = -1.4 + i * 2.8 / (n - 1); add(s, cyl(0.15, 0.17, h, 18), c, [X, 0.07 + h / 2, 0]); add(s, cyl(0.07, 0.07, 0.14, 12), 0xffffff, [X, 0.14 + h, 0]); } };
  shelf(-0.1, 5.1, 7, 3); shelf(-0.1, 6.7, 6, 5);
  // photo wall: finished clients go up here
  BHS.frames = [0, 1, 2].map(i => { const f = group(back, [-1.35 + i * 1.32, 3.55, 0.08]); f.rotation.z = [0.05, -0.04, 0.03][i]; add(f, rbox(1.12, 1.24, 0.07, 0.04), 0xffffff); const p = new T.Mesh(new T.PlaneGeometry(0.94, 0.94), new T.MeshBasicMaterial({ color: 0xf6c9a8 })); p.position.set(0, 0.07, 0.045); f.add(p); add(f, SPH, 0xff7a1a, [0, 0.55, 0.06], 0.06); return p; });
  // plant
  const pl = group(g, [7.4, 0, -4.4]); add(pl, cyl(0.6, 0.42, 1.0, 24), 0xff7a1a, [0, 0.5, 0]); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.3 + (i % 4) * 0.14; add(pl, SPH, i % 2 ? 0x4fa24f : 0x3a8745, [Math.cos(a) * r, 1.4 + (i % 5) * 0.32, Math.sin(a) * r], [0.16, 0.62, 0.08], [Math.sin(a) * 0.7, -a, Math.cos(a) * -0.7]); }
  // lamps
  for (const x of [-3.6, 0.2, 4]) { add(g, cyl(0.02, 0.02, 3, 6), 0x3a1730, [x, 10, -2.6]); add(g, new T.SphereGeometry(0.62, 28, 14, 0, 6.2832, 0, 1.5708), new T.MeshStandardMaterial({ color: 0xffc24d, side: T.DoubleSide, roughness: 0.5 }), [x, 8.0, -2.6]); add(g, SPH, new T.MeshBasicMaterial({ color: 0xfff6d8 }), [x, 8.0, -2.6], 0.24); }
  // rug
  const rug = add(g, new T.CircleGeometry(2.7, 56), 0xffc24d, [0, 0.012, 0], null, [-1.5708, 0, 0]); rug.castShadow = false; const r2 = add(g, new T.RingGeometry(2.05, 2.3, 56), 0xff7a1a, [0, 0.02, 0], null, [-1.5708, 0, 0]); r2.castShadow = false;
  return g;
};
// Planar reflection (the standing mirror shows the back of the client's head).
BHS.makeStandMirror = function (scene) {
  const g = group(scene, [-3.55, 3.5, -3.2]); g.rotation.y = 0.52;
  const shape = new T.Shape(); shape.absellipse(0, 0, 1.45, 2.35, 0, Math.PI * 2);
  const rt = new T.WebGLRenderTarget(512, 768, { type: T.HalfFloatType, samples: 2 }), tm = new T.Matrix4();
  const m = new T.Mesh(new T.ShapeGeometry(shape, 40), new T.ShaderMaterial({ uniforms: { t: { value: rt.texture }, tm: { value: tm } }, vertexShader: 'uniform mat4 tm;varying vec4 u;void main(){u=tm*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;varying vec4 u;void main(){gl_FragColor=vec4(texture2DProj(t,u).rgb*.93+vec3(.02,.035,.04),1.);\n#include <colorspace_fragment>\n}' }));
  g.add(m); const e = new T.EllipseCurve(0, 0, 1.52, 2.42), p3 = e.getPoints(60).map(p => new T.Vector3(p.x, p.y, 0)); p3.pop();
  add(g, new T.TubeGeometry(new T.CatmullRomCurve3(p3, true), 90, 0.13, 10, true), 0xffc24d, [0, 0, 0]);
  for (const s of [-1, 1]) { add(g, cyl(0.08, 0.1, 3.6, 12), 0xc98452, [s * 1.72, -1.65, -0.1]); add(g, SPH, 0xc98452, [s * 1.72, 0.2, -0.1], 0.16); add(g, rbox(0.2, 0.16, 1.4, 0.06), 0xc98452, [s * 1.72, -3.4, -0.1]); }
  const v = new T.PerspectiveCamera(), pos = new T.Vector3(), cam = new T.Vector3(), n = new T.Vector3(), view = new T.Vector3(), rot = new T.Matrix4(), look = new T.Vector3(), tgt = new T.Vector3(), pl = new T.Plane(), cp = new T.Vector4(), q = new T.Vector4();
  const render = (renderer, scene, camera) => {
    pos.setFromMatrixPosition(m.matrixWorld); cam.setFromMatrixPosition(camera.matrixWorld); rot.extractRotation(m.matrixWorld); n.set(0, 0, 1).applyMatrix4(rot);
    view.subVectors(pos, cam); if (view.dot(n) > 0) return; view.reflect(n).negate().add(pos);
    rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cam); tgt.subVectors(pos, look).reflect(n).negate().add(pos);
    v.position.copy(view); v.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); v.lookAt(tgt); v.far = camera.far; v.updateMatrixWorld(); v.projectionMatrix.copy(camera.projectionMatrix);
    tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse).multiply(m.matrixWorld);
    pl.setFromNormalAndCoplanarPoint(n, pos).applyMatrix4(v.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = v.projectionMatrix.elements;
    q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    m.visible = false; const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, v); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = sh; m.visible = true;
  };
  return { g, render };
};
BHS.makeChair = function (scene) {
  const root = group(scene), CH = { roughness: 0.25, metalness: 0.4 };
  add(root, cyl(0.95, 1.05, 0.14, 40), 0xdfe6ec, [0, 0.08, 0], null, null, CH); const piston = add(root, cyl(0.15, 0.15, 1, 20), 0xdfe6ec, [0, 0.5, 0], null, null, CH); add(root, cyl(0.26, 0.3, 0.4, 24), 0x8a97a3, [0, 0.3, 0], null, null, CH);
  const lift = group(root), seat = group(lift);
  const pedal = group(root, [0.35, 0.28, 0.5]); add(pedal, cyl(0.04, 0.04, 0.8, 8), 0x8a97a3, [0.1, 0, 0.35], null, [1.57, 0, 0], CH); add(pedal, rbox(0.4, 0.08, 0.2, 0.03), 0x3a1730, [0.1, 0, 0.75]);
  const R = 0xd9364a; add(seat, rbox(1.75, 0.32, 1.6, 0.14), R, [0, -0.17, 0]); add(seat, rbox(1.6, 0.1, 1.5, 0.04), 0xdfe6ec, [0, -0.36, 0], null, null, CH);
  add(seat, rbox(1.5, 1.15, 0.26, 0.2), R, [0, 0.55, -0.92], null, [-0.12, 0, 0]);
  for (const s of [-1, 1]) { add(seat, cap(0.12, 0.95), R, [s * 1.12, 0.42, -0.05], null, [1.57, 0, 0]); add(seat, cyl(0.05, 0.05, 0.7, 10), 0xdfe6ec, [s * 1.12, 0.05, 0.25], null, null, CH); add(seat, cyl(0.05, 0.05, 0.7, 10), 0xdfe6ec, [s * 1.12, 0.05, -0.35], null, null, CH); add(seat, rbox(0.4, 0.06, 0.1, 0.02), 0xdfe6ec, [s * 0.98, -0.27, 0], null, null, CH); }
  for (const s of [-1, 1]) add(seat, cyl(0.045, 0.045, 0.9, 8), 0xdfe6ec, [s * 0.5, -0.66, 0.95], null, [-0.5, 0, 0], CH); add(seat, rbox(1.3, 0.08, 0.42, 0.03), 0xdfe6ec, [0, -1.02, 1.2], null, null, CH);
  const c = { root, seat, lift, pedal, h: 0, rot: 0, tilt: 0, wantH: 0, wantRot: 0, wantTilt: 0, vel: 0 };
  c.tick = dt => {
    const k = 1 - Math.exp(-dt * 9), ph = c.h; c.h = lerp(c.h, c.wantH, k); c.rot = lerp(c.rot, c.wantRot, k); c.tilt = lerp(c.tilt, c.wantTilt, 1 - Math.exp(-dt * 6));
    for (const q of ['h', 'rot', 'tilt']) { const w = 'want' + q[0].toUpperCase() + q.slice(1); if (Math.abs(c[q] - c[w]) < 4e-4) c[q] = c[w]; }
    lift.position.y = 1.35 + c.h; lift.rotation.y = c.rot; seat.rotation.x = -c.tilt; piston.scale.y = 1.0 + c.h; piston.position.y = 0.1 + piston.scale.y / 2; pedal.rotation.x = clamp(Math.abs(c.h - ph) * 12, 0, 0.3);
  };
  c.tick(0); return c;
};
Object.assign(BHS, { makeFace, mat, addMesh: add, starShape, heartShape, puffy, SPH, group });
}
