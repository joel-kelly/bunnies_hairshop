// Pets that come along with a client: the animals, the mud on them, and their clothes.
{
const T = THREE, { HR, clamp, lerp, mat, addMesh: add, SPH, group, puffy, heartShape } = BHS;
const cyl = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n), cap = (r, l) => new T.CapsuleGeometry(r, l, 6, 14), tor = (r, t, arc = 6.2832) => new T.TorusGeometry(r, t, 10, 32, arc);
const pick = a => a[Math.random() * a.length | 0], shade = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
const clear = (c, o = {}) => new T.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.35, roughness: 0.08, depthWrite: false, side: T.DoubleSide, ...o });
// For parts that should not get muddy or cast a shadow.
const ghost = m => { m.castShadow = false; m.raycast = () => { }; return m; };
// A face on a plain round head, with no muzzle.
const ROUND = { muzzle: [0, 0, 0, 0.985, 0.925, 0.935], mouthY: -0.34, mouthW: 0.24, eyeX: 0.38, eyeY: 0.06, eyeZ: 0.86 };

/* ---------- the animals ----------
   Each one stands on y = 0 and is about 2.3 tall. Clothes are made to fit these:
     neck, waist: height, radius, and how far forward the middle is
     torso: the round shape a jumper covers, and from where to where (0 is the top, 3.14 the bottom)
     feet: where the boots go        minY: no mud below this */
const KINDS = BHS.PETS = {
  hamster: { name: 'Nibbles', kind: 'hamster', pitch: 2, colors: [[0xf0b060, 0xfff3dc], [0xfaf3e8, 0xffffff], [0xa97c5a, 0xf3dfc4], [0xb9b4c4, 0xf4f0f8]],
    neck: { y: 0.95, r: 0.56, z: 0.03 }, waist: { y: 0.5, r: 0.72, z: 0 }, torso: { p: [0, 0.62, 0], s: [0.76, 0.66, 0.68], from: 0.5, to: 2.15 }, feet: [[-0.34, 0.1, 0.5], [0.34, 0.1, 0.5]],
    build(p, [fur, light]) {
      const b = p.inner; p.skin.push(add(b, SPH, fur, [0, 0.62, 0], [0.76, 0.66, 0.68]), add(b, SPH, light, [0, 0.58, 0.16], [0.56, 0.54, 0.56]));
      const h = p.makeHead([0, 1.5, 0.04], 0.78, fur);
      for (const s of [-1, 1]) {
        const e = group(h, [s * 0.68, 0.66, -0.02]); e.rotation.z = -s * 0.6; p.skin.push(add(e, SPH, fur, [0, 0.14, 0], [0.28, 0.28, 0.14])); add(e, SPH, 0xf5b5bd, [0, 0.14, 0.09], [0.18, 0.18, 0.08]); p.ears.push(e);
        p.skin.push(add(h, SPH, light, [s * 0.5, -0.36, 0.56], [0.42, 0.34, 0.34]));   // full cheeks
        const a = group(b, [s * 0.5, 0.82, 0.38]); p.skin.push(add(a, cap(0.11, 0.2), fur, [s * -0.06, -0.08, 0.1], null, [-0.9, 0, s * -0.5])); add(a, SPH, 0xf5b5bd, [s * -0.14, -0.1, 0.26], 0.1); p.arms.push(a);
        add(b, SPH, 0xf5b5bd, [s * 0.34, 0.08, 0.5], [0.17, 0.1, 0.27]);
      }
      add(h, SPH, light, [0, -0.33, 0.72], [0.42, 0.3, 0.38]); add(h, SPH, 0xee7f8f, [0, -0.17, 1.06], [0.1, 0.075, 0.07], null, { roughness: 0.3 }); add(b, SPH, 0xf5b5bd, [0, 0.35, -0.72], 0.12);
      p.face = BHS.makeFace(h, { ...ROUND, browC: shade(fur, 0.55), muzzle: [0, -0.33, 0.72, 0.42, 0.3, 0.38], mouthY: -0.42, mouthW: 0.17, eyeX: 0.36 });
    } },
  fish: { name: 'Bubbles', kind: 'fish', pitch: 1.5, colors: [[0xff8a1f, 0xfff1dc], [0xffd22e, 0x3b8de0], [0xff7ab0, 0xffe08a], [0x3fb8c9, 0xffd22e]], minY: 0.98,
    neck: { y: 0.93, r: 0.76, z: 0.05 }, waist: { y: 0.72, r: 0.62, z: 0 }, torso: { p: [0, 1.5, 0], s: [0.86, 0.81, 0.82], from: 2.08, to: 2.85 }, feet: [[-0.3, 0.52, 0.34], [0.3, 0.52, 0.34]],
    build(p, [fur, light]) {
      const h = p.makeHead([0, 1.5, 0], 0.86, fur), b = p.inner; p.skin.push(add(h, SPH, light, [0, -0.42, 0.36], [0.68, 0.5, 0.56]));
      for (const s of [-1, 1]) {
        const a = group(h, [s * 0.9, -0.1, 0.1]); add(a, SPH, light, [s * 0.26, 0.02, 0], [0.34, 0.2, 0.05], [0, 0, s * 0.45]); p.arms.push(a); add(b, SPH, light, [s * 0.3, 0.62, 0.34], [0.1, 0.2, 0.14]);
      }
      const t = p.tail = group(h, [0, 0.1, -0.88]); for (const s of [-1, 1]) add(t, SPH, light, [s * 0.34, 0.34, -0.34], [0.22, 0.6, 0.1], [-0.4, 0, -s * 0.75]);
      for (const z of [-0.5, -0.22, 0.06]) add(h, SPH, light, [0, 0.95 - Math.abs(z + 0.15) * 0.5, z - 0.1], [0.06, 0.26, 0.2], [-0.5, 0, 0]);   // back fin
      // the bowl it lives in
      const pr = [[0, 0.03], [0.8, 0.03], [1.12, 0.25], [1.32, 0.62], [1.34, 0.8], [1.26, 1.0]].map(q => new T.Vector2(...q)), bowl = group(p.root);
      ghost(add(bowl, new T.LatheGeometry(new T.SplineCurve(pr).getPoints(24), 48), clear(0xdff4ff, { opacity: 0.25 }))); ghost(add(bowl, tor(1.26, 0.045), 0xe9fbff, [0, 1.0, 0], null, [1.57, 0, 0], { roughness: 0.1 }));
      p.water = ghost(add(bowl, new T.LatheGeometry(new T.SplineCurve([...pr.slice(0, 4), pr[4]].map(q => q.clone().multiplyScalar(0.97))).getPoints(20), 40), clear(0x6cc9ee, { opacity: 0.4 })));
      p.top = ghost(add(bowl, new T.CircleGeometry(1.27, 40), clear(0x8fdcf5, { opacity: 0.5 }), [0, 0.78, 0], null, [-1.5708, 0, 0]));
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.17 * Math.sqrt(i); ghost(add(bowl, SPH, [0xff9ccf, 0xffd86b, 0x9fd8ff, 0xffffff][i % 4], [Math.cos(a) * r, 0.1, Math.sin(a) * r], [0.12, 0.08, 0.12])); }
      p.face = BHS.makeFace(h, { ...ROUND, browC: shade(fur, 0.6) });
    } },
  butterfly: { name: 'Flutter', kind: 'butterfly', pitch: 2.2, colors: [[0x6a4a8a, 0xff7ab0, 0xffe08a], [0x3f4f80, 0x3b8de0, 0xffffff], [0xb8502e, 0xffb03a, 0xfff0b8], [0x3f7a5a, 0x6fd08a, 0xfff3b0]], fly: true,
    neck: { y: 1.27, r: 0.32, z: 0.02 }, waist: { y: 0.66, r: 0.36, z: 0 }, torso: { p: [0, 0.86, 0], s: [0.36, 0.58, 0.34], from: 0.5, to: 2.25 }, feet: [[-0.2, 0.08, 0.1], [0.2, 0.08, 0.1]],
    build(p, [fur, wing, spot]) {
      const b = p.inner; p.skin.push(add(b, SPH, fur, [0, 0.86, 0], [0.36, 0.58, 0.34])); const h = p.makeHead([0, 1.78, 0.04], 0.62, shade(fur, 1.5));
      for (const s of [-1, 1]) {
        const w = group(b, [s * 0.16, 1.05, -0.2]); p.wings.push([w, s]);
        p.skin.push(add(w, SPH, wing, [s * 0.86, 0.4, 0], [0.86, 0.62, 0.05], [0, 0, s * 0.5]), add(w, SPH, wing, [s * 0.66, -0.42, 0], [0.6, 0.46, 0.05], [0, 0, -s * 0.5]));
        add(w, SPH, spot, [s * 1.08, 0.55, 0], [0.34, 0.26, 0.062], [0, 0, s * 0.5]); add(w, SPH, spot, [s * 0.76, -0.5, 0], [0.22, 0.18, 0.062]); add(w, SPH, 0xffffff, [s * 0.58, 0.16, 0], [0.13, 0.11, 0.062]);
        p.feelers(s, fur, wing, 0.72); add(b, cyl(0.045, 0.045, 0.42, 8), fur, [s * 0.18, 0.26, 0.02]); add(b, SPH, fur, [s * 0.2, 0.07, 0.1], [0.11, 0.07, 0.17]);
        const a = group(b, [s * 0.3, 1.08, 0.1]); add(a, cap(0.05, 0.34), fur, [s * 0.14, -0.16, 0.06], null, [-0.3, 0, s * 0.7]); add(a, SPH, fur, [s * 0.28, -0.32, 0.12], 0.085); p.arms.push(a);
      }
      p.face = BHS.makeFace(h, { ...ROUND, browC: shade(fur, 0.6) });
    } },
  fly: { name: 'Buzz', kind: 'fly', pitch: 2.5, colors: [[0x5f7a8c, 0x3f5a72], [0x6a8f5a, 0x3f6f4a], [0x8a74a8, 0x5d4a80]], fly: true,
    neck: { y: 1.02, r: 0.46, z: 0.02 }, waist: { y: 0.55, r: 0.56, z: 0 }, torso: { p: [0, 0.68, 0], s: [0.58, 0.5, 0.54], from: 0.5, to: 2.2 }, feet: [[-0.42, 0.08, 0.56], [0.42, 0.08, 0.56], [-0.82, 0.08, 0.12], [0.82, 0.08, 0.12], [-0.7, 0.08, -0.45], [0.7, 0.08, -0.45]],
    build(p, [fur, dark]) {
      const b = p.inner; p.skin.push(add(b, SPH, fur, [0, 0.68, 0], [0.58, 0.5, 0.54]), add(b, SPH, dark, [0, 0.62, -0.62], [0.5, 0.46, 0.66], [0.15, 0, 0]));
      const h = p.makeHead([0, 1.52, 0.06], 0.74, fur);
      for (const s of [-1, 1]) {
        const w = group(b, [s * 0.2, 0.98, -0.28]); p.wings.push([w, s]); const q = add(w, SPH, clear(0xe2f6ff, { opacity: 0.6 }), [s * 0.78, 0.36, -0.05], [0.82, 0.36, 0.03], [0, 0, s * 0.45]); q.castShadow = false; p.skin.push(q);
        for (const [x, y, r] of [[0.7, 0.36, 0.45], [0.85, 0.3, 0.2], [0.8, 0.5, 0.75]]) ghost(add(w, cap(0.012, 0.75), 0x9fc4d4, [s * x, y, 0], null, [0, 0, s * (r - 1.57)]));
        p.feelers(s, dark, 0xffd22e, 0.4);
      }
      for (const [x, y, z] of KINDS.fly.feet) { const s = Math.sign(x), from = new T.Vector3(s * 0.34, 0.55, z * 0.5), knee = new T.Vector3(x * 1.05, 0.5, z * 0.95), to = new T.Vector3(x, 0.08, z - 0.05); add(b, new T.TubeGeometry(new T.CatmullRomCurve3([from, knee, to]), 14, 0.05, 7), dark); add(b, SPH, dark, [x, 0.07, z], [0.1, 0.07, 0.14]); }
      p.face = BHS.makeFace(h, { ...ROUND, browC: dark, patch: 0xe8455a, eyeX: 0.42, eyeY: 0.1 });
    } }
};

/* ---------- mud, bubbles and water: one blob of each at every spot on the pet ---------- */
const BALL = new T.SphereGeometry(1, 12, 9), MUD = [0x6b4226, 0x7d5130], FOAM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), DROP = new T.MeshStandardMaterial({ color: 0x8fdcff, roughness: 0.05 });
const Z = new T.Vector3(0, 0, 1), ray = new T.Raycaster();
function addMud(p) {
  p.face.tick(0, 0); p.root.updateMatrixWorld(true); const all = []; p.inner.traverse(o => { if (o.isMesh) all.push(o); });
  const o = new T.Vector3(), d = new T.Vector3(0, 0, -1), got = []; ray.near = 0; ray.far = 20;
  for (let n = 0; n < 500 && got.length < 24; n++) {   // look at the pet from the front and pick places well apart
    o.set((Math.random() - 0.5) * 4, (p.info.minY || 0.25) + Math.random() * 2.3, 5); ray.set(o, d); const hit = ray.intersectObjects(all, false)[0];
    if (!hit || !p.skin.includes(hit.object) || got.some(q => q.distanceTo(hit.point) < 0.29)) continue; got.push(hit.point.clone());
    const m = hit.object, g = group(m.parent), s = (0.15 + Math.random() * 0.1) / m.parent.getWorldScale(o).x; m.updateMatrix();
    g.position.copy(m.parent.worldToLocal(hit.point.clone())); g.quaternion.setFromUnitVectors(Z, hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(m.matrix)).normalize()); g.scale.setScalar(s);
    const blob = (geo, c, list) => { const q = group(g); for (const [x, y, z, r, f = 1] of list) ghost(add(q, geo, c, [x, y, z], [r, r, r * f])); return q; };
    const mud = blob(BALL, pick(MUD), [[0, 0, 0, 1, 0.3], [0.75, 0.35, 0, 0.5, 0.35], [-0.5, -0.7, 0, 0.42, 0.35]]), foam = blob(BALL, FOAM, [[0, 0, 0.15, 0.85], [0.8, 0.3, 0.05, 0.6], [-0.65, 0.5, 0.05, 0.62], [-0.1, -0.75, 0.05, 0.6]]), drop = blob(BALL, DROP, [[0, 0, 0, 0.42, 0.5], [0.7, 0.5, 0, 0.25, 0.5]]);
    p.spots.push({ g, mud, foam, drop, dirt: 1, soap: 0, wet: 0 });
  }
  p.showSpots();
}

BHS.makePet = function (kind, muddy = true) {
  const info = KINDS[kind], root = new T.Group(), inner = group(root), p = { kind, info, root, inner, skin: [], ears: [], arms: [], wings: [], spots: [], wear: {}, joy: 0, wag: 0, size: 1 };
  p.makeHead = (at, s, c) => { const h = p.head = group(inner, at); h.scale.setScalar(s); p.skin.push(add(h, new T.SphereGeometry(1, 36, 26), c, [0, 0, 0], HR.map(v => v * 0.985))); return h; };
  p.feelers = (s, c, tip, len) => { const pts = [[0.3, 0.8, 0.2], [0.55, 0.8 + len * 0.7, 0.25], [0.95, 0.85 + len, 0.3]].map(q => new T.Vector3(q[0] * s, q[1], q[2])); add(p.head, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.045, 7), c); add(p.head, SPH, tip, [0.95 * s, 0.85 + len, 0.3], 0.12); };
  info.build(p, pick(info.colors)); p.eyes = { x: info.kind === 'fly' ? 0.42 : info.kind === 'hamster' ? 0.36 : 0.38, y: info.kind === 'fly' ? 0.1 : 0.06, z: 0.86 };
  p.showSpots = () => {
    for (const q of p.spots) { q.mud.visible = q.dirt > 0.02; q.mud.scale.setScalar(0.35 + 0.65 * q.dirt); q.foam.visible = q.soap > 0.02; q.foam.scale.setScalar(0.3 + 0.8 * q.soap); q.drop.visible = q.wet > 0.02 && q.soap < 0.5; q.drop.scale.setScalar(0.3 + 0.7 * q.wet); }
    if (p.water) { const d = p.spots.reduce((s, q) => s + q.dirt, 0) / (p.spots.length || 1); p.water.material.color.set(0x6cc9ee).lerp(new T.Color(0x8a7a3a), d * 0.85); p.top.material.color.set(0x8fdcf5).lerp(new T.Color(0x9a8a4a), d * 0.85); }
  };
  p.left = a => p.spots.filter(q => q[a] > 0.02).length;
  p.clean = () => !p.left('dirt') && !p.left('soap');
  p.setWear = (type, color) => { const W = BHS.petItem(type), old = p.wear[W.slot]; if (old) { old.mesh.removeFromParent(); delete p.wear[W.slot]; } if (color !== undefined) p.wear[W.slot] = { type, color, mesh: dress(p, type, color) }; };
  p.wearing = type => { const w = p.wear[BHS.petItem(type).slot]; return w && w.type === type ? w : null; };
  p.hop = () => { if (p.joy < 0.1) p.joy = 0.7; };
  // joy: seconds of jumping left. Fast wings when happy, slow ones when resting.
  p.tick = (dt, t, calm) => {
    p.joy = Math.max(0, p.joy - dt); const up = p.joy && !calm ? Math.abs(Math.sin(p.joy / 0.7 * Math.PI)) : 0; p.face.want = p.joy ? 1 : p.mood ?? 0.5; p.face.wantOpen = p.joy ? 0.9 : 0; p.face.tick(dt, t); if (calm) return;
    inner.position.y = up * 0.35 + (p.water ? Math.sin(t * 2) * 0.03 : 0); inner.scale.y = 1 + Math.sin(t * 3) * 0.012; inner.rotation.z = Math.sin(t * 1.6) * 0.025;
    p.wag += dt * (p.joy ? 26 : info.kind === 'fly' ? 5 : 2.6); for (const [w, s] of p.wings) w.rotation.y = s * (0.12 + Math.sin(p.wag) * (p.joy ? 0.5 : 0.16));
    p.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (up * 1.1 + (p.water ? Math.sin(t * 5) * 0.2 : 0)); }); if (p.tail) p.tail.rotation.y = Math.sin(t * (p.joy ? 14 : 4)) * 0.3; p.ears.forEach((e, i) => { e.rotation.x = Math.sin(t * 2.3 + i) * 0.06; });
  };
  p.tick(0, 0, false); if (muddy) addMud(p); return p;
};

/* ---------- clothes. Hats and glasses come from BHS.WEAR; these are only for pets ---------- */
const stripes = {}, stripy = c => stripes[c] || (stripes[c] = (() => { const k = document.createElement('canvas'); k.width = 8; k.height = 128; const x = k.getContext('2d'), css = q => '#' + new T.Color(q).getHexString(); x.fillStyle = css(c); x.fillRect(0, 0, 8, 128); x.fillStyle = css(c === 0xfbf6ee ? 0xff4f9a : 0xfbf6ee); for (let i = 0; i < 8; i += 2) x.fillRect(0, i * 16, 8, 16); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ map: t, roughness: 0.85, side: T.DoubleSide }); })());
const twoSided = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.75, side: T.DoubleSide, ...o });
const CLOTHES = BHS.PETWEAR = {
  boots: { name: 'Wellies', slot: 'feet', color: 0xffd21f, make(g, c, f) { for (const q of f.feet) { add(g, cyl(0.17, 0.16, 0.3), c, [q[0], q[1] + 0.16, q[2] - 0.08], null, null, { roughness: 0.3 }); add(g, tor(0.17, 0.035), shade(c, 0.75), [q[0], q[1] + 0.31, q[2] - 0.08], null, [1.57, 0, 0]); add(g, SPH, c, [q[0], q[1], q[2] + 0.08], [0.19, 0.14, 0.29], null, { roughness: 0.3 }); } } },
  tutu: { name: 'Tutu', slot: 'waist', color: 0xff4f9a, make(g, c, { waist: w }) {
    for (let k = 0; k < 3; k++) { const pr = [0, 0.5, 1].map(t => new T.Vector2(w.r * 0.9 + t * (0.5 - k * 0.07), w.y - k * 0.06 + 0.1 - t * t * 0.1)), q = new T.LatheGeometry(pr, 72), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getZ(i)), th = Math.atan2(a.getZ(i), a.getX(i)); a.setY(i, a.getY(i) + Math.sin(th * 18 + k * 2) * 0.13 * (r - w.r * 0.9)); } q.computeVertexNormals(); add(g, q, twoSided(k % 2 ? 0xffffff : new T.Color(c).lerp(new T.Color(0xffffff), k * 0.2).getHex()), [0, 0, w.z]); }
    add(g, tor(w.r * 1.02, 0.05), shade(c, 0.8), [0, w.y + 0.11, w.z], null, [1.57, 0, 0]); } },
  jumper: { name: 'Stripy jumper', slot: 'body', color: 0x2f7fe8, make(g, c, { torso: t }) { const m = add(g, new T.SphereGeometry(1, 36, 18, 0, 6.2832, t.from, t.to - t.from), stripy(c), t.p, t.s.map(v => v * 1.07)); m.castShadow = false; for (const a of [t.from, t.to]) add(g, tor(Math.sin(a), 0.07), c, [t.p[0], t.p[1] + Math.cos(a) * t.s[1] * 1.07, t.p[2]], [t.s[0] * 1.07, t.s[2] * 1.07, 0.9], [1.57, 0, 0]); } },
  bowtie: { name: 'Bow tie', slot: 'neck', color: 0xe32636, make(g, c, { neck: n }) { add(g, tor(n.r, 0.045), shade(c, 0.8), [0, n.y, n.z], null, [1.57, 0, 0]); const b = BHS.makeAccessory('bow', c); b.scale.setScalar(1.5); b.position.set(0, n.y - 0.02, n.z + n.r + 0.05); g.add(b); } },
  scarf: { name: 'Woolly scarf', slot: 'neck', color: 0x3fb84a, make(g, c, { neck: n }) {
    add(g, tor(n.r, 0.12), c, [0, n.y, n.z], null, [1.57, 0, 0]); const q = group(g, [n.r * 0.5, n.y - 0.05, n.z + n.r * 0.88]); q.rotation.set(-0.12, 0.35, 0.12);
    for (let i = 0; i < 5; i++) add(q, SPH, i % 2 ? 0xfbf6ee : c, [0, -0.06 - i * 0.1, 0.04], [0.15, 0.075, 0.075]); add(q, SPH, c, [0, 0.04, 0.06], [0.16, 0.13, 0.12]); } },
  bell: { name: 'Jingle bell', slot: 'neck', color: 0x8a45d6, make(g, c, { neck: n }) { add(g, tor(n.r, 0.065), c, [0, n.y, n.z], null, [1.57, 0, 0]); const q = group(g, [0, n.y - 0.15, n.z + n.r + 0.08]), G = { roughness: 0.25, metalness: 0.3 }; add(q, SPH, 0xffc02e, [0, 0, 0], 0.16, null, G); add(q, tor(0.155, 0.022), 0xd8911a, [0, 0, 0], null, [1.57, 0, 0], G); add(q, SPH, 0x3a2430, [0, -0.08, 0.13], [0.035, 0.05, 0.03]); } },
  cape: { name: 'Hero cape', slot: 'back', color: 0xe32636, make(g, c, { neck: n }) {
    const pr = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pr.push(new T.Vector2(n.r + 0.06 + t * 0.62, n.y + 0.03 - t * Math.max(0.55, n.y - 0.12))); } const W = 1.95, q = new T.LatheGeometry(pr, 48, Math.PI - W, W * 2), a = q.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), f = 1 + Math.sin(Math.atan2(x, z) * 9) * 0.07 * clamp((n.y - a.getY(i)) * 1.5); a.setXYZ(i, x * f, a.getY(i), z * f); } q.computeVertexNormals(); add(g, q, twoSided(c), [0, 0, n.z]);
    add(g, tor(n.r + 0.03, 0.055), 0xffc02e, [0, n.y + 0.03, n.z], null, [1.57, 0, 0]); add(g, puffy(BHS.starShape(0.15, 0.07), 0.05), 0xffc02e, [0, n.y + 0.02, n.z + n.r + 0.1]); } },
  fairy: { name: 'Fairy wings', slot: 'back', color: 0xc9a2f2, make(g, c, { neck: n, torso: t }) { const z = -t.s[2] * 1.02 - 0.16; for (const s of [-1, 1]) for (const [x, y, k, r] of [[t.s[0] + 0.42, 0.55, 0.62, -0.75], [t.s[0] + 0.26, -0.25, 0.42, -1.9]]) { const q = group(g, [s * x, n.y + y, z]); q.rotation.set(0, -s * 0.2, s * r); q.scale.setScalar(k); add(q, puffy(heartShape(1), 0.05), c, [0, 0, 0], null, null, { roughness: 0.3 }); add(q, puffy(heartShape(0.62), 0.07), 0xffffff, [0, 0.03, 0], null, null, { roughness: 0.3 }); } } }
};
BHS.petItem = type => CLOTHES[type] || BHS.WEAR[type];
function dress(p, type, color) {
  const g = new T.Group(), W = BHS.WEAR[type]; if (!W) { CLOTHES[type].make(g, color, p.info); p.inner.add(g); return g; }
  g.add(BHS.makeWear(type, color, p.eyes)); p.head.add(g);   // heads are the same shape as a client's, only smaller
  if (W.slot === 'glasses') g.position.set(0, p.eyes.y, p.eyes.z + 0.17); else if (W.at) g.position.set(...W.at); else g.position.y = Math.max(0.42, HR[1] * 1.03 * Math.sqrt(Math.max(0.15, 1 - (W.r / 1.05) ** 2)));
  return g;
}
// On its own, for a picture on a button.
BHS.makePetWear = type => { const g = new T.Group(); CLOTHES[type].make(g, CLOTHES[type].color, { ...KINDS.hamster, feet: [[-0.24, 0.1, 0.5], [0.24, 0.1, 0.5]] }); if (type === 'cape') g.rotation.y = 2.5; if (type === 'tutu') g.rotation.x = 0.75; const o = new T.Group(); o.add(g); return o; };

/* ---------- furniture ---------- */
BHS.makePetTable = () => { const g = new T.Group(); add(g, cyl(1.62, 1.5, 0.22, 48), 0xff9cc4, [0, -0.13, 0]); add(g, tor(1.6, 0.09), 0xffffff, [0, -0.03, 0], null, [1.57, 0, 0]); add(g, cyl(1.5, 1.5, 0.03, 48), 0xffe3ee, [0, -0.015, 0]); return g; };
BHS.makeStool = () => { const g = new T.Group(); add(g, cyl(0.07, 0.1, 1.3, 12), 0xc98452, [0, 0.65, 0]); add(g, cyl(0.5, 0.56, 0.1, 28), 0xc98452, [0, 0.05, 0]); add(g, SPH, 0xffc24d, [0, 1.35, 0], [0.68, 0.16, 0.68]); return g; };   // the cushion's top is at 1.5

BHS.PETTOOLS = [
  { id: 'sponge', name: 'Soapy sponge', tip: 'Scrub off all the mud.', loop: 'fizz', bg: '#fff0bd', job: 'dirt' },
  { id: 'shower', name: 'Shower', tip: 'Rinse away the bubbles.', loop: 'spray', bg: '#cdeaf7', job: 'soap' },
  { id: 'towel', name: 'Fluffy towel', tip: 'Rub until dry.', loop: '', bg: '#ffdbe7', job: 'wet' }
];
BHS.PETSAYS = {
  clean: ['Ooh, so clean and so fancy!', 'We both look wonderful!', 'Best pet in town! Thank you!'],
  bare: ['Squeaky clean! Thank you!', 'So fresh! We love it!'], muddy: ['Still a bit muddy, but very happy!', 'Mud is a nice look too!']
};
}
