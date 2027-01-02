// The game: camera, input, tool behaviour, clients coming and going, and the UI.
{
const T = THREE, { clamp, lerp, SEG, P, BP, TOOLS, sound } = BHS, $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const pickOne = a => a[Math.random() * a.length | 0];

/* ---------- saved progress (this browser only) ---------- */
const KEY = 'bunnies-hair-shop-v1', FURS = [0xffffff, 0xd9a878, 0xb9b0bd, 0xf7c3cd, 0x7a5444];
const freshSave = () => ({ money: 0, owned: TOOLS.filter(t => !t.price).map(t => t.id), served: 0, fur: FURS[0], muted: false, won: [] });
let save = freshSave(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

/* ---------- automatic quality ----------
   0 is the full look. The game times its own frames and steps down until it is
   smooth, and only steps back up when there is time to spare. */
const LEVELS = [
  { px: 2, strands: 1, mirror: 2, shadow: 2048, every: 1, slow: 24 },
  { px: 1.5, strands: 0.7, mirror: 4, shadow: 1024, every: 1, slow: 28 },
  { px: 1, strands: 0.5, mirror: 0, shadow: 1024, every: 2, slow: 36 },
  { px: 1, strands: 0.36, mirror: 0, shadow: 512, every: 3, slow: 36, lean: true },
  { px: 0.75, strands: 0.25, mirror: 0, shadow: 0, every: 0, slow: 1e9, lean: true }
], QKEY = 'bunnies-hair-shop-speed';
const Q = { level: 0, bad: -1, locked: false, ms: 0, times: [], skip: 1500, fast: 0 };
try { const s = JSON.parse(localStorage.getItem(QKEY)); if (s && s.w === innerWidth && Date.now() - s.at < 7 * 864e5) { Q.level = clamp(s.level | 0, 0, 4); Q.bad = s.bad; Q.known = true; } } catch { }
function startLevel() { return Q.level; }
const keepSpeed = () => { try { localStorage.setItem(QKEY, JSON.stringify({ level: Q.level, bad: Q.bad, w: innerWidth, at: Date.now() })); } catch { } };

/* ---------- stage ---------- */
const canvas = $('view'); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: startLevel() < 3, powerPreference: 'high-performance' }); }
catch (e) { $('loading').textContent = 'This game needs 3D graphics (WebGL), and this browser has them turned off. Try another browser or device.'; throw e; }
// A Raspberry Pi's graphics chip starts low, so its first minute isn't a slideshow.
if (!Q.known) { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); if (/V3D|VideoCore|Broadcom/i.test(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) Q.level = 3; }
let PR = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.background = new T.Color(0x2f8f8a);
const light = (s, shadow) => {
  s.add(new T.HemisphereLight(0xfff6ea, 0xe8a890, 2.3)); const d = new T.DirectionalLight(0xfff0d8, 1.9); d.position.set(5, 10, 8); d.target.position.set(0, 2.5, 0); s.add(d, d.target);
  if (shadow) { d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 26 }); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.035; }
  const r = new T.DirectionalLight(0xbfe8ff, 0.6); r.position.set(-6, 5, -5); s.add(r); return { sun: d, rim: r };
};
const lights = light(scene, true);
const camera = new T.PerspectiveCamera(36, 1, 0.5, 60);
BHS.makeSalon(scene); const standMirror = BHS.makeStandMirror(scene), chair = BHS.makeChair(scene);
const bunny = BHS.makeBunny(save.fur); scene.add(bunny.root, bunny.arm);
const paw = BHS.makePaw(bunny.fur); scene.add(paw);
const held = new T.Group(); scene.add(held);
const mirrorRT = new T.WebGLRenderTarget(420, 420, { type: T.HalfFloatType, samples: 4 }); mirrorRT.texture.wrapS = T.RepeatWrapping; mirrorRT.texture.repeat.x = -1; mirrorRT.texture.offset.x = 1;
const handMirror = BHS.makeHandMirror(mirrorRT.texture); handMirror.visible = false; scene.add(handMirror);
const mirrorCam = new T.PerspectiveCamera(42, 1, 0.1, 40);

/* ---------- little flying things ---------- */
class Pool {
  constructor(geo, n, o = {}) { this.m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: 0.5, ...o }), n); this.m.frustumCulled = false; this.m.castShadow = !!o.shadow; this.n = n; this.a = []; this.d = new T.Object3D(); this.m.count = 0; this.m.setColorAt(0, new T.Color(1, 1, 1)); scene.add(this.m); }
  add(q) { if (this.a.length >= this.n) this.a.shift(); this.a.push({ g: 0, spin: 0, rx: Math.random() * 6, rz: Math.random() * 6, drag: 0, s: [1, 1, 1], age: 0, ...q }); }
  tick(dt) {
    if (!this.a.length) { this.m.count = 0; return; }
    this.a = this.a.filter(q => (q.age += dt) < q.life); this.m.count = this.a.length;
    this.a.forEach((q, i) => {
      if (!q.rest) { q.v.y -= q.g * dt; q.v.multiplyScalar(Math.exp(-q.drag * dt)); q.p.addScaledVector(q.v, dt); q.rx += q.spin * dt; q.rz += q.spin * dt * 0.7; }
      if (q.floor && !q.rest && q.p.y < 0.07) { q.p.y = 0.05 + Math.random() * 0.04; q.rest = true; q.rx = 1.57; }
      const f = Math.min(1, (q.life - q.age) * 4, q.pop ? q.age * 5 : 1); this.d.position.copy(q.p); this.d.rotation.set(q.rx, 0, q.rz); this.d.scale.set(q.s[0] * f, q.s[1] * f, q.s[2] * f); this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix); this.m.setColorAt(i, q.c);
    });
    this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
const clippings = new Pool(new T.CylinderGeometry(0.03, 0.004, 1, 5), 420, { shadow: true }), dots = new Pool(new T.SphereGeometry(1, 12, 9), 260, { roughness: 0.15 }), confetti = new Pool(new T.BoxGeometry(0.13, 0.08, 0.012), 200), hearts = new Pool(BHS.puffy(BHS.heartShape(0.16)), 24);
const WHITE = new T.Color(0xffffff), jitter = (p, r) => p.clone().add(V((Math.random() - .5) * r, (Math.random() - .5) * r, (Math.random() - .5) * r));

/* ---------- photos and icons, drawn with the same renderer ---------- */
const booth = new T.Scene(); light(booth);
const shotCam = new T.PerspectiveCamera(30, 1, 0.1, 40);
function shoot(size, bg, ctx, dx) {
  renderer.info.render.frame++;   // three.js uploads a geometry once per frame number; make sure this shot gets fresh hair
  const n = Math.min(size, canvas.width, canvas.height), l = n / PR; booth.background = bg.isTexture ? bg : new T.Color(bg);
  renderer.setViewport(0, 0, l, l); renderer.setScissor(0, 0, l, l); renderer.setScissorTest(true); renderer.render(booth, shotCam); renderer.setScissorTest(false);
  ctx.drawImage(canvas, 0, canvas.height - n, n, n, dx, 0, size, size); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function icon(obj, bg, zoom = 1, y = -0.42) {
  const [c, x] = sheet(168, 168), g = new T.Group(); g.add(obj); booth.add(g);
  g.updateMatrixWorld(true); const b = new T.Box3().setFromObject(obj), m = b.getCenter(V()), s = b.getSize(V());
  shotCam.position.set(m.x + 0.5, m.y + 0.35, 3.9 * Math.max(s.x, s.y, 0.3) / 1.65 / zoom + m.z); shotCam.lookAt(m); shoot(168, bg, x, 0); booth.remove(g); return c.toDataURL('image/png');
}
// The client's head, front and back side by side unless told otherwise.
function portrait(cl, bg = '#ffd9a8', views = [0.38, Math.PI - 0.5]) {
  const [c, x] = sheet(420 * views.length, 420), { root, head } = cl, parent = root.parent, keep = [root.position.clone(), root.rotation.clone(), head.rotation.clone(), cl.cape.visible], h = cl.hair, m0 = h.lastM.clone(), p0 = h.p.slice();
  booth.add(root, h.group); root.position.set(0, 0, 0); head.rotation.set(0, 0, 0); cl.cape.visible = true;
  const tall = h.swirl.reduce((a, b) => a + b, 0) / h.N > 0.3 || h.wear.hat ? 0.55 : 0;
  views.forEach((a, i) => { root.rotation.set(0, a, 0); root.updateMatrixWorld(true); h.settle(head.matrixWorld); shotCam.position.set(0, 2.5 + tall * .4, 7.6 + tall * 1.6); shotCam.lookAt(0, 1.75 + tall * .6, 0); shoot(420, bg, x, i * 420); });
  if (parent) parent.add(root); else booth.remove(root); scene.add(h.group); root.position.copy(keep[0]); root.rotation.copy(keep[1]); head.rotation.copy(keep[2]); cl.cape.visible = keep[3];
  root.updateWorldMatrix(true, true); h.settle(head.matrixWorld);
  return c;
}

/* ---------- state ---------- */
const G = window.BHS.game = { mode: 'title', phase: 'title', tool: null, size: 1, color: 0xff4f9a, clip: 'bow', clipColor: 0xff4f9a, client: null, req: null, theme: null, ticks: [], goals: [], undo: [], zoom: 1, recent: [], dress: 'party' };
const view = { x: 0, y: 3.3, d: 10, h: 0.42, tx: 0, td: 10 };
const BRUSH = [0.16, 0.3, 0.52];
let clock = 0, run = 0; const timers = [];
const wait = s => new Promise((ok, no) => timers.push({ at: clock + s, ok, no, run }));
const tweens = []; const tween = (d, f) => new Promise((ok, no) => tweens.push({ t: 0, d, f, ok, no, run }));
const CANCEL = Symbol(); const newRun = () => { run++; for (const l of [timers, tweens]) { l.forEach(t => t.no(CANCEL)); l.length = 0; } };
const flow = f => f().catch(e => { if (e !== CANCEL) throw e; });

/* ---------- tools in the hand ---------- */
const models = {}, icons = {};
function buildIcons() {
  for (const t of TOOLS) { models[t.id] = BHS.makeTool(t.id); icons[t.id] = icon(models[t.id], t.bg); }
  for (const c of BHS.CLIPS) icons['c-' + c] = icon(BHS.makeAccessory(c, { bow: 0xff4f9a, flower: 0xffffff, star: 0xffc02e, butterfly: 0x3b8de0 }[c]), '#ffe9d6', 0.95);
  for (const w in BHS.WEAR) icons['w-' + w] = icon(BHS.makeWear(w), '#ffe9d6', BHS.WEAR[w].slot === 'hat' ? 1 : 1.15);
  for (const t of BHS.PETTOOLS) { models[t.id] = BHS.makeTool(t.id); icons[t.id] = icon(models[t.id], t.bg); }
  for (const w in BHS.PETWEAR) icons['p-' + w] = icon(BHS.makePetWear(w), '#dff3e4', 1);
}
function chooseTool(id) {
  G.tool = TOOLS.find(t => t.id === id); held.clear(); const m = models[id]; m.position.set(0, 0, 0); held.add(m);
  document.querySelectorAll('#tray button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === id));
  $('hint').innerHTML = `<b>${G.tool.name}</b>${G.tool.tip}`; drawOptions(); tintTool(); sound.click();
}
function tintTool() { models.dye.userData.tint(G.color); models.clips.userData.swap(G.clip, G.clipColor); }
const button = (cls, label, on, inner = '', style = '') => `<button class="${cls}" aria-label="${label}" aria-pressed="${on}" style="${style}">${inner}</button>`;
// Party prizes stay out of the tray until they are won, or while that party is on. What the party needs comes first.
const wanted = w => G.theme && (G.theme.prize === w || G.theme.wishes.some(q => q.use.wear === w));
const wears = () => Object.keys(BHS.WEAR).filter(w => { const p = BHS.WEAR[w].prize; return !p || save.won.includes(p) || (G.theme && G.theme.id === p); }).sort((a, b) => !!wanted(b) - !!wanted(a));
function drawOptions() {
  const id = G.tool.id, o = $('opts'); let h = '';
  if (id !== 'clips' && id !== 'dress') h += ['Small', 'Medium', 'Large'].map((n, i) => button('size', n + ' size', i === G.size, `<i class="dot" style="width:${9 + i * 8}px;height:${9 + i * 8}px"></i>`)).join('');
  if (id === 'clips') h += BHS.CLIPS.map(c => button('clip', c, c === G.clip, `<img alt="" src="${icons['c-' + c]}">`)).join('');
  if (id === 'dress') h += wears().map(w => button('wear' + (wearing(w) ? ' on' : wanted(w) ? ' want' : ''), BHS.WEAR[w].name, wearing(w) && w === G.dress, `<img alt="" src="${icons['w-' + w]}">`)).join('');
  const worn = id === 'dress' && wearing(G.dress); $('fit').hidden = !worn;
  if (id === 'dye' || worn || (id === 'clips' && ['bow', 'flower', 'star', 'butterfly'].includes(G.clip))) h += '<span class="gap"></span>' + BHS.COLORS.map(([n, c]) => button('swatch', n, c === (id === 'dye' ? G.color : worn ? worn.color : G.clipColor), '', `background:#${c.toString(16).padStart(6, '0')}`)).join('');
  const s = o.scrollLeft; o.innerHTML = h; o.scrollLeft = s;
  o.querySelectorAll('.size').forEach((b, i) => b.onclick = () => { G.size = i; drawOptions(); });
  o.querySelectorAll('.clip').forEach((b, i) => b.onclick = () => { G.clip = BHS.CLIPS[i]; drawOptions(); tintTool(); });
  if (id === 'dress') { const l = wears(); o.querySelectorAll('.wear').forEach((b, i) => b.dataset.w = l[i]); }
  o.querySelectorAll('.wear').forEach((b, i) => b.onclick = () => pickWear(b.dataset.w));
  o.querySelectorAll('.swatch').forEach((b, i) => b.onclick = () => { if (id === 'dress') return changeWear(w => { w.color = BHS.COLORS[i][1]; }); if (id === 'dye') G.color = BHS.COLORS[i][1]; else G.clipColor = BHS.COLORS[i][1]; drawOptions(); tintTool(); });
}

/* ---------- hats and glasses: one of each, worn by the head rather than pinned to hair ---------- */
const wearing = type => { const w = G.client && G.client.hair.wear[BHS.WEAR[type].slot]; return w && w.type === type ? w : null; };
const remember = () => { G.undo.push(G.client.hair.save()); if (G.undo.length > 25) G.undo.shift(); $('undo').disabled = false; };
function boing(slot) { const w = G.client.hair.wear[slot]; if (w && !calm) flow(() => tween(0.35, u => w.mesh.scale.setScalar(1 + Math.sin(u * Math.PI) * 0.14))); }
function putOn(type) { const { slot, color } = BHS.WEAR[type]; remember(); G.dress = type; G.client.hair.setWear(slot, { type, color, size: 1, turn: 0 }); sound.pop(); boing(slot); drawOptions(); checkWishes(); }
function takeOff(type) {   // the buttons then move on to whatever is still worn
  const h = G.client.hair, { slot } = BHS.WEAR[type]; remember(); h.setWear(slot, null); const left = h.wear.hat || h.wear.glasses; G.dress = left ? left.type : type; sound.click(); drawOptions(); checkWishes();
}
// With both on, tapping the other one first picks it, so it can be resized.
function pickWear(type) { if (G.phase !== 'style') return; if (!wearing(type)) putOn(type); else if (G.dress !== type) { G.dress = type; sound.click(); boing(BHS.WEAR[type].slot); drawOptions(); } else takeOff(type); }
function changeWear(f) { const w = G.phase === 'style' && wearing(G.dress); if (!w) return; const { slot } = BHS.WEAR[G.dress], q = { type: w.type, color: w.color, size: w.size, turn: w.turn }; f(q); if (q.size === w.size && q.turn === w.turn && q.color === w.color) return; remember(); G.client.hair.setWear(slot, q); sound.click(); drawOptions(); }
document.querySelectorAll('#fit button').forEach(b => b.onclick = () => { const a = b.dataset.f; changeWear(w => {
  if (a === 'big' || a === 'small') w.size = clamp(Math.round(w.size * 10 + (a === 'big' ? 1 : -1)) / 10, 0.7, 1.4);
  else { const way = a === 'left' ? 1 : -1; if (BHS.WEAR[w.type].spin) w.turn += way * -0.5236; else w.turn = clamp(w.turn + way * 0.15 * (Math.cos(chair.rot) < 0 ? -1 : 1), -0.75, 0.75); }   // left is left from behind too
}); });
const ray = new T.Raycaster(), wornAt = (x, y) => { ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); const h = G.client.hair; return Object.values(h.wear).filter(Boolean).map(w => ({ w, hit: ray.intersectObject(w.mesh, true)[0] })).filter(q => q.hit).sort((a, b) => a.hit.distance - b.hit.distance).map(q => q.w.type)[0]; };
function tapHead(x, y) { const on = wornAt(x, y); if (on) takeOff(on); else if (!wearing(G.dress) && ray.intersectObject(G.client.head, true).length) putOn(G.dress); }

const owned = () => G.mode === 'shop' ? save.owned : TOOLS.map(t => t.id);
function drawTray() {
  $('tray').innerHTML = TOOLS.filter(t => owned().includes(t.id)).map(t => `<button data-t="${t.id}" aria-label="${t.name}" title="${t.name}" aria-pressed="false"><img alt="" src="${icons[t.id]}"></button>`).join('');
  document.querySelectorAll('#tray button').forEach(b => b.onclick = () => chooseTool(b.dataset.t));
  chooseTool(G.tool && owned().includes(G.tool.id) ? G.tool.id : 'scissors');
}
const cash = () => { $('cash').textContent = $('s-cash').textContent = save.money; $('money').hidden = G.mode !== 'shop'; };

/* ---------- what each tool does to the locks under it ---------- */
const col = new T.Color(), tmpV = V();
function snip(h, i, L) {
  const old = h.len[i]; if (L > old * 0.97) return false; const lost = old - L, k = Math.min(SEG, Math.ceil(L / old * SEG)), o = (i * P + k) * 3;
  if (lost > 0.05 && Math.random() < 0.75) clippings.add({ p: V(h.p[o], h.p[o + 1], h.p[o + 2]), v: V((Math.random() - .5) * 1.4, 0.5 + Math.random(), 0.5 + Math.random() * 0.9), g: 9, drag: 0.8, spin: 5, floor: true, life: 1e6, s: [1, Math.min(0.75, lost), 1], c: new T.Color(h.shade(i, k * 3), h.shade(i, k * 3 + 1), h.shade(i, k * 3 + 2)) });
  h.resize(i, L); h.kick(i, (Math.random() - .5) * 1.5, 1 + Math.min(1, lost) * 2.2, (Math.random() - .5) * 1.5); return true;
}
function changeBraids(pk, f) { for (const [b, ks] of pk.braids) f(b, Math.min(...ks), ks); }
const toward = (h, a, i, v, k) => { h[a][i] = lerp(h[a][i], v, k); };
function useTool(dt, first) {
  const h = G.client.hair, pk = ptr.pk, id = G.tool.id, k = 1 - Math.exp(-dt * 5), loose = [...pk.locks].filter(([i]) => h.braidOf[i] < 0);
  let wind = null; const shape = f => { for (const [i, ks] of loose) { f(i, ks); h.touch(i); } };
  if (id === 'scissors') {
    ptr.next -= dt; if (first || ptr.next <= 0) {
      ptr.next = 0.17; let cut = false;
      for (const [i, ks] of loose) { const m = ks.find(q => q / SEG * h.len[i] >= 0.15); if (m !== undefined) cut = snip(h, i, m / SEG * h.len[i]) || cut; }
      changeBraids(pk, (b, m) => { const L = m / (BP - 1) * b.len; if (L > 0.2 && L < b.len * 0.95) { for (let q = 0; q < 9; q++) clippings.add({ p: jitter(V(b.p[m * 3], b.p[m * 3 + 1], b.p[m * 3 + 2]), 0.2), v: V((Math.random() - .5), 0.4, 0.6), g: 9, spin: 4, floor: true, life: 1e6, s: [1.3, Math.min(0.8, b.len - L), 1.3], c: new T.Color(b.cols[0][0], b.cols[0][1], b.cols[0][2]) }); h.resizeBraid(b, L); cut = true; } });
      if (cut || first) sound.snip();
    }
  }
  if (id === 'clippers') { for (const [i, ks] of loose) { const m = Math.min(...ks); snip(h, i, m <= 2 ? 0.08 : Math.max(0.08, m / SEG * h.len[i])); if (m <= 2) { h.lift[i] = h.swirl[i] = 0; } } changeBraids(pk, (b, m) => { if (m < 4) { h.dropBraid(b); for (const i of b.mem) snip(h, i, 0.08); } else h.resizeBraid(b, Math.max(0.25, m / (BP - 1) * b.len)); }); }
  if (id === 'mower') { shape(i => { snip(h, i, 0.55); toward(h, 'frizz', i, 0, k); }); }
  if (id === 'comb' && ptr.drag.lengthSq() > 1e-6) {
    const d = tmpV.copy(ptr.drag).normalize().transformDirection(ptr.inv), s = clamp(ptr.drag.length() * 3.2);
    shape(i => { const o = i * 3, n = h.n, c = h.comb, dn = d.x * n[o] + d.y * n[o + 1] + d.z * n[o + 2]; for (let e = 0; e < 3; e++) c[o + e] = lerp(c[o + e], [d.x, d.y, d.z][e] - dn * 0.85 * n[o + e], s); h.cw[i] = lerp(h.cw[i], 1.15, s); for (const a of ['frizz', 'swirl', 'lift']) toward(h, a, i, 0, s * 0.35); toward(h, 'fluff', i, h.fluff[i] * 0.8, s * 0.3); });
    ptr.next -= dt; if (ptr.next < 0) { ptr.next = 0.15; sound.weave(0); }
  }
  if (id === 'shampoo') {
    const wash = i => { h.dirt[i] = Math.max(0, h.dirt[i] - dt * 1.7); h.wet[i] = Math.min(1, h.wet[i] + dt * 3); if (h.dirt[i] < 0.1) { for (const a of ['lift', 'fluff', 'swirl', 'frizz']) toward(h, a, i, 0, k * 0.6); for (let q = 0; q < P * 3; q++) h.col[i * P * 3 + q] = lerp(h.col[i * P * 3 + q], h.natural[i * 3 + q % 3], k * 0.6); } h.touch(i); };
    for (const [i] of pk.locks) wash(i); changeBraids(pk, b => b.mem.forEach(wash)); if (h.glit.length) h.glit = h.glit.filter(q => !pk.locks.has(q.i) || Math.random() > k); h.recolorGlitter(); h.colorDirty = true;
    const L = [...pk.locks]; for (let n = 0; n < 3 && L.length; n++) { const [i, ks] = pickOne(L), o = (i * P + pickOne(ks)) * 3, r = 0.04 + Math.random() * 0.1; dots.add({ p: jitter(V(h.p[o], h.p[o + 1], h.p[o + 2]), 0.12), v: V(0, Math.random() * 0.25 - 0.1, 0.1), g: -0.05, life: 0.8 + Math.random() * 1.4, s: [r, r, r], pop: true, c: Math.random() < 0.8 ? WHITE : new T.Color(0xcdeeff) }); }
  }
  if (id === 'dryer') { shape(i => { h.wet[i] = Math.max(0, h.wet[i] - dt * 2.2); toward(h, 'fluff', i, 0.55, k * 0.4); }); changeBraids(pk, b => b.mem.forEach(i => { h.wet[i] = 0; h.touch(i); })); h.colorDirty = true; wind = { r: 0.95, d: V(-0.8, 0.45, -0.35).applyQuaternion(camera.quaternion).multiplyScalar(48) }; }
  if (id === 'curler') shape(i => { toward(h, 'curl', i, 1, k * 0.75); for (const a of ['wet', 'frizz', 'swirl']) toward(h, a, i, 0, k); });
  if (id === 'straightener') { shape(i => { for (const a of ['curl', 'frizz', 'fluff', 'lift', 'swirl', 'wet']) toward(h, a, i, 0, k * 0.75); toward(h, 'shine', i, 1, k); }); h.colorDirty = true; }
  if (id === 'gel') shape(i => { toward(h, 'lift', i, 1, k * 0.8); for (const a of ['wet', 'swirl', 'fluff']) toward(h, a, i, 0, k * 0.5); });
  if (id === 'dye' || id === 'rainbow') {
    const kk = 1 - Math.exp(-dt * 11), put = (i, q) => { if (id === 'dye') col.set(G.color); else col.setHSL((q / SEG * h.len[i] * 0.75 + 0.02) % 1, 0.95, 0.55); for (const z of [q - 1, q, q + 1]) if (z >= 0 && z < P) { const o = (i * P + z) * 3; h.col[o] = lerp(h.col[o], col.r, kk); h.col[o + 1] = lerp(h.col[o + 1], col.g, kk); h.col[o + 2] = lerp(h.col[o + 2], col.b, kk); } h.touch(i); };
    for (const [i, ks] of pk.locks) if (h.braidOf[i] < 0) ks.forEach(q => put(i, q)); else if (ks.some(q => q < 10)) put(i, 0);
    changeBraids(pk, (b, m, ks) => { for (const q of ks) for (const i of b.mem) put(i, Math.round(q / (BP - 1) * SEG)); }); h.colorDirty = true; h.awake = 1;
  }
  if (id === 'tonic') { shape(i => h.resize(i, Math.min(2.7, h.len[i] + dt * 1.25))); changeBraids(pk, b => { if (b.len < 2.7) h.resizeBraid(b, b.len + dt); }); }
  if (id === 'balloon') { shape(i => { toward(h, 'frizz', i, 1, k * 0.8); toward(h, 'lift', i, 0.42, k * 0.5); toward(h, 'swirl', i, 0, k); }); wind = { r: 0.9, d: V(), pull: 75 }; }
  if (id === 'candy') shape(i => { toward(h, 'fluff', i, 1, k * 0.6); toward(h, 'curl', i, 0.55, k * 0.5); toward(h, 'lift', i, 0.3, k * 0.4); toward(h, 'wet', i, 0, k); toward(h, 'swirl', i, 0, k); });
  if (id === 'swirler') shape(i => { toward(h, 'swirl', i, 1, k * 0.6); for (const a of ['lift', 'wet', 'frizz', 'curl']) toward(h, a, i, 0, k); });
  if (id === 'glitter') { ptr.next -= dt; const all = [...pk.locks], br = [...pk.braids]; while (ptr.next <= 0) { ptr.next += 0.028; if (br.length && Math.random() < 0.6) { const [b, ks] = pickOne(br); h.glit.push({ b: b.id, i: 0, k: pickOne(ks) }); h.recolorGlitter(); } else if (all.length) { const [i, ks] = pickOne(all); h.addGlitter(i, pickOne(ks)); } } if (Math.random() < 0.4) dots.add({ p: jitter(ptr.at, 0.4), v: V(0, -0.6, 0), g: 2, life: 0.6, s: [0.02, 0.02, 0.02], c: new T.Color().setHSL(Math.random(), 1, 0.75) }); }
  if (id === 'clips' && first && pk.near) {
    const rect = p => { const v = h.anchor(p, V()).project(camera); return Math.hypot((v.x * .5 + .5) * innerWidth - ptr.x, (.5 - v.y * .5) * innerHeight - ptr.y); };
    const old = h.acc.find(a => rect(a) < 30);
    if (old) { h.group.remove(old.mesh); h.acc = h.acc.filter(a => a !== old); sound.click(); }
    else { const n = pk.near; if (h.addAcc(G.clip, G.clipColor, n.b ? { b: n.b.id, k: n.k } : { i: n.i, k: Math.max(1, Math.min(n.k, SEG - 1)) })) sound.pop(); else say('No room for more clips!', 1.6); }
  }
  if (id === 'braider') {
    if (first) {
      ptr.braid = null; const old = pk.near && pk.near.b; if (old) { h.dropBraid(old); sound.click(); return null; }
      let x = 0, y = 0, z = 0; for (const [i] of loose) { x += h.n[i * 3]; y += h.n[i * 3 + 1]; z += h.n[i * 3 + 2]; } const l = Math.hypot(x, y, z) || 1;
      ptr.braid = loose.length ? h.addBraid(x / l, y / l, z / l, [0.45, 0.8, 1.35][G.size], 0, pickOne([0xff5a8a, 0xff7a1a, 0x3b8de0, 0x8a4fd0, 0x4cb84f])) : null; if (ptr.braid) sound.pop(); else say('That hair is too short to braid.', 1.8);
    } else if (ptr.braid && ptr.held > 0.25 && ptr.braid.woven < 0.84) { const b = ptr.braid, w = b.woven; b.woven = Math.min(0.84, w + dt * (0.5 + ptr.drag.length() * 6)); if (Math.floor(w * 11) !== Math.floor(b.woven * 11)) sound.weave(Math.floor(b.woven * 11)); h.awake = 1; }
  }
  if ((id === 'ties' || id === 'bun') && first) {
    const old = pk.near && pk.near.b; if (old) { h.dropBraid(old); sound.click(); return null; }
    let x = 0, y = 0, z = 0; for (const [i] of loose) { x += h.n[i * 3]; y += h.n[i * 3 + 1]; z += h.n[i * 3 + 2]; } const l = Math.hypot(x, y, z) || 1;
    if (loose.length && h.addBraid(x / l, y / l, z / l, [0.45, 0.8, 1.35][G.size], 0, pickOne([0xff5a8a, 0xff7a1a, 0x3b8de0, 0x8a4fd0, 0x4cb84f]), id === 'bun')) sound.pop(); else say(id === 'bun' ? 'That hair is too short for a bun.' : 'That hair is too short for a ponytail.', 1.8);
  }
  return wind && { ...sweepHair(), r: wind.r, dx: wind.d.x, dy: wind.d.y, dz: wind.d.z, pull: wind.pull || 0, t: clock };
}

// Whatever is passing over the hair drags it along: combs a lot, other tools (or just the mouse) a little.
const sweepHair = () => ({ x: ptr.at.x, y: ptr.at.y, z: ptr.at.z, r: 0.22 + brush() * 0.9, dx: 0, dy: 0, dz: 0, pull: 0, t: clock, vx: ptr.vel.x, vy: ptr.vel.y, vz: ptr.vel.z, drag: !ptr.down ? 12 : G.tool.id === 'comb' ? 48 : 22 });

/* ---------- pointer: on hair = tool, anywhere else = turn and lift the chair ---------- */
const ptr = { x: -1, y: -1, on: false, down: false, first: false, drag: V(), vel: V(), lx: -1, ly: -1, at: V(), pk: null, inv: new T.Matrix4(), next: 0, held: 0, touch: false }, fingers = new Map(); let spin = null, pinch = 0, tap = null;
const ring = document.createElement('div'); ring.style.cssText = 'position:fixed;left:0;top:0;border:3px solid #fff;border-radius:50%;pointer-events:none;box-shadow:0 0 0 1.5px rgba(58,23,48,.5);display:none'; document.body.insertBefore(ring, $('title'));
const brush = () => { const id = G.tool.id; return id === 'clips' || id === 'dress' ? 0.16 : id === 'scissors' ? [0.1, 0.18, 0.3][G.size] : BRUSH[G.size]; };
const lookUnder = () => { ptr.pk = G.phase === 'style' ? G.client.hair.pick(camera, ptr.x, ptr.y, innerWidth, innerHeight, brush(), G.tool.id === 'scissors' ? 0.3 : 0.45) : null; if (ptr.pk && ptr.pk.near) { const n = ptr.pk.near; G.client.hair.anchor(n.b ? { b: n.b.id, k: n.k } : n, ptr.at); } return ptr.pk && ptr.pk.any; };
const endStroke = () => { if (ptr.down && ptr.braid) { if (ptr.braid.woven < 0.1) ptr.braid.woven = 0; else sound.pop(); ptr.braid.dirty = true; G.client.hair.awake = 1; ptr.braid = null; } if (ptr.down) { ptr.down = false; if (G.phase === 'pet') nextJob(); else checkWishes(); } };
canvas.addEventListener('pointerdown', e => {
  sound.start(); fingers.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { }
  if (G.phase === 'pet') return petDown(e); if (G.phase !== 'style') return;
  if (fingers.size > 1) { if (ptr.down && ptr.held < 0.25) undo(); endStroke(); spin = tap = null; pinch = 0; return; }
  ptr.x = e.clientX; ptr.y = e.clientY; ptr.touch = e.pointerType !== 'mouse';
  tap = e.button === 0 && G.tool.id === 'dress' ? [e.clientX, e.clientY] : null;   // hats: a tap dresses, any drag turns the chair
  if (e.button === 0 && !tap && lookUnder()) { remember(); Object.assign(ptr, { down: true, first: true, on: true, next: 0, held: 0 }); ptr.drag.set(0, 0, 0); }
  else { spin = [e.clientX, e.clientY]; canvas.classList.add('drag'); if (G.pet && hitsPet(e.clientX, e.clientY)) petSqueak(); }
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (f && fingers.size > 1) {   // two fingers: turn, lift and zoom
    turn((e.clientX - f[0]) / 2, (e.clientY - f[1]) / 2); fingers.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) G.zoom = clamp(G.zoom * d / pinch, 0.7, 2); pinch = d; return;
  }
  if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 10) tap = null;
  if (spin && !tap) { turn(e.clientX - spin[0], e.clientY - spin[1]); spin = [e.clientX, e.clientY]; }
  if (ptr.down) { const s = view.d * 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight; ptr.drag.add(V((e.clientX - ptr.x) * s, -(e.clientY - ptr.y) * s, 0).applyQuaternion(camera.quaternion)); }
  ptr.x = e.clientX; ptr.y = e.clientY; ptr.touch = e.pointerType !== 'mouse';
});
const up = e => { fingers.delete(e.pointerId); pinch = 0; if (ptr.first && G.phase === 'style') { step.first(); } if (tap && e.type === 'pointerup' && G.phase === 'style' && G.tool.id === 'dress') tapHead(...tap); if (tap && e.type === 'pointerup' && G.phase === 'pet' && hitsPet(...tap)) petSqueak(); tap = null; endStroke(); spin = null; canvas.classList.remove('drag'); if (e.pointerType !== 'mouse') ptr.x = -1; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!ptr.down) ptr.x = -1; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); G.zoom = clamp(G.zoom * Math.exp(-e.deltaY * 0.001), 0.7, 2); }, { passive: false });
const step = { first() { ptr.first = false; useTool(0.016, true); } };   // a tap shorter than one frame still counts
function turn(dx, dy) { chair.wantRot += dx * 0.009; chair.wantH = clamp(chair.wantH - dy * 0.006, -0.55, 1.1); }
let heldBtn = null;
const nudge = (c, a) => { if (c === 'left') chair.wantRot -= a * 2.4; if (c === 'right') chair.wantRot += a * 2.4; if (c === 'up') chair.wantH = clamp(chair.wantH + a * 1.5, -0.55, 1.1); if (c === 'down') chair.wantH = clamp(chair.wantH - a * 1.5, -0.55, 1.1); };
const lean = () => { chair.wantTilt = chair.wantTilt ? 0 : 0.62; document.querySelector('[data-c=tilt]').setAttribute('aria-pressed', !!chair.wantTilt); sound.hop(); };
document.querySelectorAll('#chair button').forEach(b => { const c = b.dataset.c; b.addEventListener('pointerdown', () => { sound.start(); if (c !== 'tilt') { heldBtn = c; nudge(c, 0.08); sound.click(); } }); b.addEventListener('click', e => { if (c === 'tilt') lean(); else if (e.detail === 0) nudge(c, 0.25); }); });
addEventListener('pointerup', () => heldBtn = null); addEventListener('pointercancel', () => heldBtn = null); addEventListener('blur', () => { heldBtn = null; keys.clear(); });
const keys = new Set(), KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
addEventListener('keydown', e => { const petting = G.phase === 'pet'; if ((G.phase !== 'style' && !petting) || e.target.closest('#tray,#opts')) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (petting && !KEYS[k]) return; if (k === 'z') undo(); else if (k === 'r' && !e.repeat) lean(); else if (k === '[' || k === ']') { G.size = clamp(G.size + (k === ']' ? 1 : -1), 0, 2); drawOptions(); } else if (KEYS[k]) { keys.add(KEYS[k]); e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]));
function undo() { const s = G.undo.pop(); if (!s) return; ptr.braid = null; G.client.hair.load(s); $('undo').disabled = !G.undo.length; sound.pop(); if (G.tool.id === 'dress') { const w = G.client.hair.wear; if (!wearing(G.dress) && (w.hat || w.glasses)) G.dress = (w.hat || w.glasses).type; drawOptions(); } checkWishes(); }

/* ---------- dress-up parties: three wishes that tick themselves off ---------- */
function drawWishes() {
  const box = $('wishes'), t = G.theme; $('ask').classList.toggle('party', !!t); box.innerHTML = !t ? '' : t.wishes.map(w => `<button><i><img alt="" src="${icons[w.use.wear ? 'w-' + w.use.wear : w.use.tool]}">${(w.use.colors || []).length ? `<em>${w.use.colors.map(n => `<u style="background:#${colorOf(n).toString(16).padStart(6, '0')}"></u>`).join('')}</em>` : ''}</i><span>${w.text}</span><s></s></button>`).join('');
  box.querySelectorAll('button').forEach((b, i) => b.onclick = () => grab(t.wishes[i].use));
}
const colorOf = n => BHS.COLORS.find(c => c[0] === n)[1];
// Tapping a wish picks up the tool for it.
function grab(u) {
  if (G.phase !== 'style') return; const h = G.client.hair;
  if (u.size !== undefined) G.size = u.size; if (u.wear) G.dress = u.wear;
  if (u.colors) G.color = colorOf(u.colors.slice().sort((a, b) => BHS.dyed(h, a) - BHS.dyed(h, b))[0]);
  chooseTool(u.tool); $('opts').scrollLeft = 0; const b = document.querySelector(`#tray [data-t=${u.tool}]`); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
}
// Runs when a finger lifts, not every frame: it looks at every lock of hair.
function checkWishes(quiet) {
  const t = G.theme; if (!t || !G.client || (G.phase !== 'style' && !quiet)) return; const was = G.ticks; G.ticks = t.wishes.map(w => w.q(G.client.hair) >= 1);
  $('wishes').querySelectorAll('button').forEach((b, i) => { const on = G.ticks[i]; b.style.setProperty('--p', on ? 1 : Math.min(0.92, t.wishes[i].q(G.client.hair))); b.classList.toggle('got', on); b.setAttribute('aria-label', t.wishes[i].text + (on ? ', done' : '')); });
  const all = G.ticks.every(Boolean), fresh = !quiet && G.ticks.some((on, i) => on && !was[i]); $('done').classList.toggle('ready', all); if (!fresh) return;
  sound.ding(); G.client.face.want = 0.9; for (let i = 0; i < 4; i++) hearts.add({ p: V((Math.random() - .5) * 2.6, 3.4 + Math.random(), 1.1), v: V(0, 0.9 + Math.random() * .6, 0), life: 1.6, pop: true, s: [1, 1, 1], rx: 0, rz: (Math.random() - .5) * .6, c: new T.Color(0xff4f7a) });
  if (all) say('All three wishes! Show the mirror, or add more.', 3.4);
}
const cardArt = {};
function openThemes() {
  newRun(); removeClient(); hideSheets(); $('hud').hidden = $('title').hidden = true; $('bubble').hidden = true; handMirror.visible = false; G.phase = 'themes'; G.theme = G.req = null; G.zoom = 1; $('themes').hidden = false;
  $('cards').innerHTML = BHS.THEMES.map(t => { const won = save.won.includes(t.id); return `<button class="${won ? 'won' : ''}" style="background:${t.bg}" aria-label="${t.name}${won ? ', prize won' : ''}"><img class="art" alt="" src="${cardArt[t.id] || icons['w-' + t.wishes.concat({ use: { wear: t.prize } }).find(w => w.use.wear).use.wear]}"><b>${t.name}</b><span><img alt="" src="${icons['w-' + t.prize]}">${won ? 'You won it!' : 'Win this!'}</span></button>`; }).join('');
  $('cards').querySelectorAll('button').forEach((b, i) => b.onclick = () => { sound.start(); G.theme = BHS.THEMES[i]; serve(); });
  flow(async () => {   // one example client at a time, so slow machines still answer taps
    for (const [i, t] of BHS.THEMES.entries()) {
      if (cardArt[t.id]) continue; await wait(0.12); const c = dressClient(t.card), h = c.hair; BHS.applyStart(h, t.start, c.info.hair); t.f(h); h.touchAll(); c.face.want = c.face.mood = 0.9; c.face.tick(0, 0);
      cardArt[t.id] = portrait(c, t.bg, [0.3]).toDataURL('image/jpeg', 0.9); h.dispose(); c.root.removeFromParent(); $('cards').children[i].querySelector('.art').src = cardArt[t.id];
    }
  });
}

/* ---------- clients ---------- */
let sayT = 0; function say(text, secs = 2.4) { const b = $('bubble'); b.textContent = text; b.hidden = false; b.classList.toggle('aside', !!(G.theme || G.pet) && G.phase === 'style'); sayT = clock + secs; }
function newClient(species) {
  const kinds = Object.keys(BHS.SPECIES).filter(s => !G.lastSpecies || !G.lastSpecies.includes(s)), sp = species || pickOne(kinds); G.lastSpecies = [...(G.lastSpecies || []), sp].slice(-4); return dressClient(sp);
}
function dressClient(sp) {
  const c = BHS.makeClient(sp); c.hair = new BHS.Hair(scene, BHS.earSpots(sp)); c.hair.eyes = c.eyes; c.head.add(c.hair.cap, c.hair.worn); c.droop = 0; return c;
}
function removeClient() { removePet(); const c = G.client; if (!c) return; c.hair.dispose(); c.root.removeFromParent(); G.client = null; }
function chooseRequest() {
  const have = r => r.need.every(n => owned().includes(n)), pool = [];
  for (const r of BHS.REQUESTS) if (have(r) && !G.recent.includes(r.id)) for (let i = 0; i < 2 + r.need.length * 2; i++) pool.push(r);
  for (const p of BHS.PICTURES) if (have(p) && !G.recent.includes(p.id)) for (let i = 0; i < 2 + p.need.length; i++) pool.push({ ...p, pic: p });
  const r = G.force ? pool.find(r => r.id === G.force) || BHS.REQUESTS.find(r => r.id === G.force) : G.mode === 'shop' && save.served === 0 ? BHS.REQUESTS.find(r => r.id === 'fringe') : pickOne(pool); G.recent = [...G.recent, r.id].slice(-5); return r;
}
async function hop(root, to, dur, hops, high = 0.7) { const from = root.position.clone(); let last = 0; const dir = Math.atan2(to.x - from.x, to.z - from.z); await tween(dur, u => { root.position.lerpVectors(from, to, u); root.position.y += Math.abs(Math.sin(u * Math.PI * hops)) * high; if (Math.abs(to.x - from.x) > 0.3) root.rotation.y = dir; const n = Math.floor(u * hops); if (n > last) { last = n; sound.hop(); } }); }
const freeStarts = ['shaggy', 'long', 'medium', 'curly', 'long'];
function serve() {
  newRun(); removeClient(); hideSheets(); $('hud').hidden = false;
  G.undo = []; $('undo').disabled = true; $('done').disabled = true; $('ask').hidden = true; G.fixed = false; G.zoom = 1; Object.assign(chair, { wantRot: Math.round(chair.rot / 6.283) * 6.283, wantTilt: 0, wantH: 0 }); document.querySelector('[data-c=tilt]').setAttribute('aria-pressed', false);
  clippings.a.forEach(q => { q.life = q.age + 0.3 + Math.random() * 0.5; });
  G.phase = 'arrive'; if (G.mode !== 'theme') G.theme = null; G.ticks = []; $('done').classList.remove('ready'); if (!wears().includes(G.dress)) G.dress = 'party'; drawTray(); cash(); drawWishes();
  flow(async () => {
    const c = G.client = newClient(), h = c.hair, theme = G.theme, free = G.mode === 'free', r = theme ? { ...theme, need: [], goals: [] } : free && !G.force && Math.random() > BHS.FREE_ASKS ? null : chooseRequest(); G.req = r;
    BHS.applyStart(h, r ? r.start : pickOne(freeStarts), c.info.hair);
    scene.add(c.root); c.root.position.set(-10, 0.6, 3.4); c.root.updateMatrixWorld(true); h.settle(c.head.matrixWorld);
    const pet = bringPet(c);
    let text, img = null;
    if (!r) { text = pickOne(BHS.FREE); G.goals = []; }
    else if (r.pic) { const before = h.save(); r.f(h); h.touchAll(); c.face.want = c.face.mood = 0.8; img = portrait(c).toDataURL('image/jpeg', 0.9); const target = h.save(); h.load(before); h.settle(c.head.matrixWorld); G.goals = BHS.pictureGoals(r, before, target); text = 'Can you make me look like this picture?'; c.face.want = c.face.mood = 0.2; }
    else { text = r.say; G.goals = r.goals; }
    if (theme) say(text, 9); sound.bell(); await hop(c.root, V(-1.4, 0.6, 2.9), 1.9, 4); if (pet) await petWaits(pet);
    c.root.rotation.y = 0.2; const f = c.root.position.clone(); sound.hop();
    await tween(0.65, u => { c.root.position.lerpVectors(f, V(0, 1.35, 0), u); c.root.position.y += Math.sin(u * Math.PI) * 1.5; c.root.rotation.y = 0.2 * (1 - u); });
    chair.seat.add(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.cape.visible = true; sound.pop(); await tween(0.25, u => c.cape.scale.setScalar(0.3 + 0.7 * u));
    G.phase = 'style'; $('done').disabled = false; $('ask').hidden = false; $('who').textContent = theme ? `${c.info.name} wants to be ${theme.title}` : c.info.name; $('say').textContent = theme ? '' : text; if (theme) { $('bubble').hidden = true; checkWishes(true); }
    $('photo').hidden = !img; if (img) { $('photo').firstElementChild.src = $('zoomed').querySelector('img').src = img; }
    sound.babble(text, c.info.pitch); c.face.wantOpen = 0.6; await wait(1.2); c.face.wantOpen = 0; if (pet) { say(`${pet.info.name} the ${pet.info.kind} needs a bath next!`, 3.2); petSqueak(); }
  });
}
function celebrate() {
  if (!calm) for (let i = 0; i < 130; i++) confetti.add({ p: V((Math.random() - .5) * 7, 7.5 + Math.random() * 3, Math.random() * 3), v: V((Math.random() - .5) * 2, -1, 0), g: 2.5, drag: 1.1, spin: 7, floor: true, life: 5, s: [1, 1, 1], c: new T.Color().setHSL(Math.random(), 1, 0.5) });
  for (let i = 0; i < 9; i++) hearts.add({ p: V((Math.random() - .5) * 2.6, 3.4 + Math.random(), 1.1), v: V((Math.random() - .5) * .6, 0.9 + Math.random() * .6, 0), life: 2.2, pop: true, s: [1, 1, 1], rx: 0, rz: (Math.random() - .5) * .6, c: new T.Color(0xff4f7a) });
}
function reveal() {
  if (G.phase !== 'style') return; endStroke(); newRun(); G.phase = 'mirror'; $('ask').hidden = true; $('hud').hidden = true;
  flow(async () => {
    const c = G.client, h = c.hair, free = G.mode !== 'shop', theme = G.theme;
    Object.assign(chair, { wantRot: Math.round(chair.rot / 6.283) * 6.283 - 0.12, wantTilt: 0, wantH: 0 }); say('Ta-da! How do you like it?', 2.2); sound.babble('Tada how do you like it', 1.5);
    handMirror.visible = true; tween(0.6, u => { G.mir = u; }); await wait(0.7); c.face.wantOpen = 0.5; c.face.want = 0; c.look = 1; sound.drum(); await wait(1.5);
    let res; if (theme) res = BHS.judgeTheme(theme, h); else if (!G.req) { const n = BHS.effects(h).length; res = { stars: n > 1 ? 5 : n ? 4 : 3, line: n > 2 ? 'WOW! I am a work of art!' : n ? 'Ooh, fancy! I love it.' : 'I look just the same. Very relaxing, though!' }; } else res = BHS.judge(h, G.goals);
    if (theme) { } else if (free && G.req && res.stars < 3 && BHS.effects(h).length) res = { stars: 4, line: pickOne(BHS.FREE_OWN) }; else if (free && res.stars < 3) res = { ...res, stars: 3 };
    G.last = res; const s = res.stars; c.face.wantOpen = s > 3 ? 1 : 0; c.face.want = [0, -1, -0.65, 0.3, 0.85, 1][s]; say(res.line, 3.2); sound.babble(res.line, c.info.pitch); await wait(0.15);
    if (s >= 4) { sound.happy(); bunny.cheer = 2.4; if (!calm) { tween(1.9, u => { c.bounce = Math.abs(Math.sin(u * 15)) * 0.28 * (1 - u); }); } celebrate(); }
    else if (s === 3) sound.meh(); else { sound.sad(); c.crying = true; }
    await wait(2.7); tween(0.4, u => { G.mir = 1 - u; }).then(() => handMirror.visible = false, () => { }); c.look = 0;
    const pic = portrait(c, s >= 4 ? '#ffd9a8' : '#cfe6ea'); $('r-photo').src = pic.toDataURL('image/jpeg', 0.92); if (s >= 4) hang(pic);
    if (!free) { G.tip = [0, 1, 2, 5, 9, 14][s] + (s > 2 ? G.req.need.length * 2 + (Math.random() * 3 | 0) : 0); }
    const first = theme && res.won && !save.won.includes(theme.id); if (first) { save.won.push(theme.id); store(); }
    $('r-prize').hidden = !(theme && res.won); if (theme && res.won) { $('r-prize').firstElementChild.src = icons['w-' + theme.prize]; $('r-prize').lastElementChild.textContent = first ? `You won the ${BHS.WEAR[theme.prize].name.toLowerCase()}! It is yours to keep, with the hats and glasses.` : 'Another perfect party!'; if (first) sound.coin(); }
    showResult(res, free);
  });
}
let frameAt = 0; function hang(pic, s = 420) { const [c, x] = sheet(420, 420); x.drawImage(pic, 0, 0, s, s, 0, 0, 420, 420); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const f = BHS.frames[frameAt++ % 3]; if (f.material.map) f.material.map.dispose(); f.material = new T.MeshBasicMaterial({ map: t }); }
const CARROT = on => `<svg viewBox="0 0 40 48" aria-hidden="true"><path d="M20 14C18 6 12 4 9 5c1 5 5 9 11 10zM20 14c0-8 1-12 0-14-4 4-4 10 0 15zM20 14c2-8 8-10 11-9-1 5-5 9-11 10z" fill="${on ? '#4fa24f' : '#e9d9d2'}"/><path d="M9 19c0-7 22-7 22 0 0 10-7 22-11 28C16 41 9 29 9 19z" fill="${on ? '#ff7a1a' : '#e9d9d2'}"/>${on ? '<path d="M12 24h7M22 31h6M16 37h5" stroke="#c95500" stroke-width="2" stroke-linecap="round"/>' : ''}</svg>`;
function showResult(res, free) {
  G.phase = 'result'; $('result').hidden = false; $('r-name').textContent = G.client.info.name + ['', ' is upset', ' is not so sure', ' thinks it is okay', ' is happy', ' is over the moon'][res.stars];
  $('r-stars').innerHTML = [1, 2, 3, 4, 5].map(i => CARROT(i <= res.stars)).join(''); $('r-stars').setAttribute('aria-label', res.stars + ' out of 5 carrots'); $('r-line').textContent = res.line;
  $('r-tip').hidden = free; if (!free) { $('r-tip').lastElementChild.textContent = `Your tip: ${G.tip}`; }
  $('r-fix').hidden = !(free || (res.stars < 5 && !G.fixed)); $('r-fix').textContent = free ? 'Keep styling' : 'Let me fix it'; const pet = G.pet; $('r-shop').hidden = free; $('r-next').textContent = G.theme ? 'More parties' : pet && !G.petTurn ? `Wash ${pet.info.name}` : 'Next client';
  if (G.petTurn) { $('r-name').textContent = `${G.client.info.name} and ${pet.info.name} are over the moon`; $('r-fix').hidden = false; $('r-fix').textContent = 'Keep dressing'; } $('r-next').focus({ preventScroll: true });
}
function takeTip() { if (G.mode !== 'shop' || G.phase !== 'result' || !G.tip) return; save.money += G.tip; if (!G.petTurn) save.served++; G.tip = 0; store(); cash(); sound.coin(); }
function fix() { G.tip = 0; if (G.petTurn) return petAgain(); G.fixed = true; const c = G.client; c.face.want = 0.2; c.face.wantOpen = 0; c.crying = false; $('result').hidden = true; $('hud').hidden = false; $('ask').hidden = false; $('undo').disabled = !G.undo.length; G.phase = 'style'; }
function nextClient() {
  takeTip(); $('result').hidden = true; const c = G.client; if (!c) return serve(); if (G.pet) return G.petTurn ? petLeaves() : petTurn(); G.phase = 'leave'; newRun();
  flow(async () => { handMirror.visible = false; c.crying = false; c.cape.visible = false; chair.seat.updateWorldMatrix(true, false); const p = V().setFromMatrixPosition(chair.seat.matrixWorld); scene.add(c.root); c.root.position.copy(p); c.root.rotation.set(0, chair.rot, 0); await hop(c.root, V(1.6, 0.6, 3.2), 0.55, 1, 1.2); await hop(c.root, V(11, 0.6, 3.4), 1.5, 3); if (G.mode === 'theme') openThemes(); else serve(); });
}

/* ---------- a pet's turn: some clients bring one, and it gets a bath and clothes after the haircut ----------
   Until then it waits on a stool. Its table sits on the chair's base, so the chair buttons turn and lift it too. */
const table = BHS.makePetTable(), stool = BHS.makeStool(), SCRUB = 0.42; table.visible = stool.visible = false; chair.lift.add(table); scene.add(stool); stool.position.set(-2.5, 0, 0.9);
let petGap = 1, lastPets = [], petAt = null, petThing = null;
const hitsPet = (x, y) => { ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); return ray.intersectObjects(G.pet.skin, false)[0]; };
function petSqueak() { const p = G.pet; p.hop(); sound.babble('squeak', p.info.pitch); }
function removePet() { if (G.pet) G.pet.root.removeFromParent(); G.pet = null; G.petTurn = false; table.visible = stool.visible = false; chair.seat.visible = true; $('hud').classList.remove('pet'); $('done').textContent = 'Show the mirror'; }
// The first client has a pet (except a brand new shop's very first), and never two in a row without one.
function bringPet(c) {
  if (G.mode === 'theme' || (G.mode === 'shop' && !save.served && !G.forcePet)) return null; if (!G.forcePet && petGap < 1 && Math.random() < 0.5) { petGap++; return null; }
  petGap = 0; const kind = G.forcePet || pickOne(Object.keys(BHS.PETS).filter(k => !lastPets.includes(k))); lastPets = [...lastPets, kind].slice(-2); G.pet = BHS.makePet(kind); petBeside(c, -0.3); return G.pet;
}
function petBeside(c, y = 0.38) { const r = G.pet.root; c.root.add(r); r.position.set(1.4, y, 0.5); r.rotation.set(0, -0.12, 0); r.scale.setScalar(0.58); }
function petOnTable() { const r = G.pet.root; table.add(r); r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); r.scale.setScalar(1); }
const ownerSpot = () => V(-Math.min(2.75, view.d * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 0.8), 0.6, -1.1);
function ownerStands(c) { scene.add(c.root); c.root.position.copy(ownerSpot()); c.root.rotation.set(0, 0.45, 0); c.cape.visible = false; }
async function petWaits(p) { stool.visible = true; scene.attach(p.root); await hop(p.root, V(stool.position.x, 1.5, stool.position.z), 0.5, 1); p.root.rotation.y = 0.35; p.waiting = true; }
function petTurn() {
  const c = G.client, p = G.pet; G.petTurn = true; G.phase = 'leave'; newRun(); G.zoom = 1; Object.assign(chair, { wantRot: Math.round(chair.rot / 6.283) * 6.283, wantTilt: 0, wantH: 0 });
  flow(async () => {
    handMirror.visible = false; c.crying = false; c.droop = 0; c.bounce = 0; c.look = 0; c.face.want = 0.8; c.face.wantOpen = 0; c.cape.visible = false; scene.attach(c.root); c.root.rotation.set(0, 0, 0); await hop(c.root, ownerSpot(), 0.8, 2); ownerStands(c);
    chair.seat.visible = false; table.visible = true; sound.pop(); await tween(0.25, u => table.scale.setScalar(0.3 + 0.7 * u));
    p.waiting = false; scene.attach(p.root); tween(0.75, u => p.root.scale.setScalar(0.58 + 0.42 * u)).catch(() => { }); await hop(p.root, V(0, 1.35, 0), 0.75, 1, 1.4); petOnTable(); stool.visible = false; petSqueak(); petAgain('wash');
  });
}
function petAgain(stage = G.stage) {
  newRun(); G.phase = 'pet'; petAt = null; $('result').hidden = true; $('hud').hidden = false; $('hud').classList.add('pet'); $('ask').hidden = false; $('wishes').innerHTML = ''; $('done').disabled = false; $('who').textContent = `${G.pet.info.name} the ${G.pet.info.kind}`;
  if (stage === 'wash') bathTime(); else dressTime();
}
const job = () => { const p = G.pet; return BHS.PETTOOLS.find(t => p.left(t.job)); };   // what this pet needs next: soap, water or a towel
const petTool = id => { const t = BHS.PETTOOLS.find(q => q.id === id); G.tool = t; held.clear(); models[id].position.set(0, 0, 0); held.add(models[id]); document.querySelectorAll('#tray button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === id)); $('hint').innerHTML = `<b>${t.name}</b>${t.tip}`; };
function bathTime() {
  G.stage = 'wash'; $('say').textContent = 'Bath time! Scrub off the mud.'; $('opts').innerHTML = ''; $('done').textContent = 'Dress up'; $('done').classList.remove('ready');
  $('tray').innerHTML = BHS.PETTOOLS.map(t => `<button data-t="${t.id}" aria-label="${t.name}" title="${t.name}"><img alt="" src="${icons[t.id]}"></button>`).join(''); $('tray').querySelectorAll('button').forEach(b => b.onclick = () => { petTool(b.dataset.t); sound.click(); }); petTool((job() || BHS.PETTOOLS[0]).id);
}
// When a finger lifts and this tool has nothing left to do, hand over the next one.
function nextJob() {
  if (G.stage !== 'wash') return; const p = G.pet, j = job(); if (p.left(G.tool.job)) return; if (j) { petTool(j.id); sound.pop(); return; }
  if (p.washed) { p.washed = false; say(`${p.info.name} is squeaky clean!`, 2.4); flow(async () => { await wait(0.9); if (G.phase === 'pet' && G.stage === 'wash' && !ptr.down && !job()) dressTime(); }); }
}
function dressTime() { endStroke(); G.stage = 'dress'; sound.loop(''); $('say').textContent = 'What shall I wear?'; $('done').textContent = 'Ta-da!'; drawWardrobe(); $('tray').scrollLeft = 0; sound.ding(); G.pet.hop(); }
function drawWardrobe() {
  const p = G.pet, items = [...Object.keys(BHS.PETWEAR), ...wears()], tray = $('tray'), at = tray.scrollLeft, w = petThing && p.wearing(petThing);
  tray.innerHTML = `<button aria-label="Back to the bath" title="Back to the bath"><img alt="" src="${icons.sponge}"></button>` + items.map(t => `<button class="${p.wearing(t) ? 'on' : ''}" data-w="${t}" aria-label="${BHS.petItem(t).name}" title="${BHS.petItem(t).name}" aria-pressed="${!!p.wearing(t)}"><img alt="" src="${icons[(BHS.PETWEAR[t] ? 'p-' : 'w-') + t]}"></button>`).join(''); tray.scrollLeft = at;
  tray.querySelectorAll('button').forEach(b => b.onclick = () => { const t = b.dataset.w; if (!t) { bathTime(); sound.click(); return; } petThing = t; if (p.wearing(t)) { p.setWear(t); sound.click(); } else { p.setWear(t, BHS.petItem(t).color); sound.pop(); p.hop(); } drawWardrobe(); });
  const o = $('opts'), s = o.scrollLeft; o.innerHTML = w ? BHS.COLORS.map(([n, c]) => button('swatch', n, c === w.color, '', `background:#${c.toString(16).padStart(6, '0')}`)).join('') : ''; o.scrollLeft = s;
  o.querySelectorAll('button').forEach((b, i) => b.onclick = () => { p.setWear(petThing, BHS.COLORS[i][1]); sound.click(); drawWardrobe(); });
  $('hint').innerHTML = w ? `<b>${BHS.petItem(petThing).name}</b>Pick a colour, or tap it again to take it off.` : '<b>Dressing up</b>Tap anything to put it on.'; $('done').classList.toggle('ready', Object.keys(p.wear).length > 2);
}
function petDown(e) {
  if (fingers.size > 1) { endStroke(); spin = tap = null; pinch = 0; return; } ptr.x = e.clientX; ptr.y = e.clientY; ptr.touch = e.pointerType !== 'mouse'; tap = null;
  if (e.button === 0 && G.stage === 'wash' && (hitsPet(ptr.x, ptr.y) || spotsNear(ptr, ptr).length)) { petAt = { x: ptr.x, y: ptr.y }; ptr.down = ptr.on = true; ptr.first = false; ptr.held = 0; scrub(0.06); return; }
  spin = [e.clientX, e.clientY]; canvas.classList.add('drag'); if (G.stage === 'dress') tap = [e.clientX, e.clientY];
}
// Spots close to the line the finger has drawn since the last frame, so quick rubbing misses nothing.
function spotsNear(a, b) {
  const s = innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360), dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  return G.pet.spots.filter(q => { q.g.getWorldPosition(tmpV); const r = (SCRUB + 0.08) * s / camera.position.distanceTo(tmpV); tmpV.project(camera); const x = (tmpV.x * .5 + .5) * innerWidth, y = (.5 - tmpV.y * .5) * innerHeight, t = l ? clamp(((x - a.x) * dx + (y - a.y) * dy) / l) : 0; return Math.hypot(a.x + dx * t - x, a.y + dy * t - y) < r; });
}
const less = (q, a, n) => { q[a] = Math.max(0, q[a] - n); }, DEW = new T.Color(0x7fd0ff), GOLD = new T.Color(0xffd86b);
function scrub(dt) {
  const p = G.pet, id = G.tool.id, was = p.left(G.tool.job), near = spotsNear(petAt || ptr, ptr); petAt = { x: ptr.x, y: ptr.y };
  const use = (q, n) => { if (id === 'sponge') { less(q, 'dirt', n * 5); q.soap = Math.min(1, q.soap + n * 7); } else if (id === 'shower') { if (q.soap > 0) q.wet = 1; less(q, 'soap', n * 6); q.wet = Math.min(1, q.wet + n * 4); } else less(q, 'wet', n * 6); };
  near.forEach(q => use(q, dt)); let left = p.left(G.tool.job); if (left && left <= 2 && was) { p.spots.filter(q => q[G.tool.job] > 0.02).forEach(q => use(q, 1)); left = 0; }   // the last crumbs look after themselves
  if (was && !left) { sound.ding(); p.hop(); if (id === 'towel' && p.clean()) { p.washed = true; sound.happy(); if (!calm) for (let i = 0; i < 26; i++) dots.add({ p: jitter(p.head.getWorldPosition(V()), 2.4), v: V(0, 0.5, 0.3), life: 1 + Math.random(), pop: true, s: [0.045, 0.045, 0.045], c: GOLD }); } }
  p.showSpots(); if (id === 'towel' && near.length && (ptr.next -= dt) < 0) { ptr.next = 0.16; sound.weave(1); }
}
// Runs every frame while there is a pet. Returns whether a tool is over it.
function petFrame(dt, petting, half) {
  const p = G.pet, c = G.client; p.tick(dt, clock, calm); stool.position.x = -Math.min(2.5, half * 0.84); if (p.waiting) p.root.position.x = stool.position.x; p.face.lx = petting ? 0 : 0.6; if (!petting) return false;
  c.face.lx = 0.9; c.face.ly = 0; c.root.position.x = ownerSpot().x; if (ptr.x < 0 || spin || fingers.size > 1 || G.stage !== 'wash' || (ptr.touch && !ptr.down)) { sound.loop(''); petAt = null; return false; }
  chair.root.updateMatrixWorld(true); const hit = hitsPet(ptr.x, ptr.y); if (hit) ptr.at.copy(hit.point); else if (ptr.down) ray.ray.at(camera.position.distanceTo(ptr.at), ptr.at); else return false;
  if (ptr.down) {
    ptr.held += dt; scrub(dt); const id = G.tool.id, n = Math.min(4, Math.ceil(dt * 60));
    if (id === 'sponge') for (let i = 0; i < Math.min(2, n); i++) { const r = 0.03 + Math.random() * 0.08; dots.add({ p: jitter(ptr.at, 0.6), v: V((Math.random() - .5) * .4, 0.3 + Math.random() * 0.4, 0.4), g: -0.1, life: 0.7 + Math.random(), pop: true, s: [r, r, r], c: WHITE }); }
    if (id === 'shower') for (let i = 0; i < n; i++) dots.add({ p: jitter(ptr.at, 0.45).add(V(0, 0.15, 0.25)), v: V((Math.random() - .5) * .8, -1.5, 0.5), g: 9, life: 0.5, s: [0.025, 0.07, 0.025], rx: 0, rz: 0, c: DEW });
  }
  sound.loop(ptr.down ? G.tool.loop : ''); p.face.lx = clamp((ptr.at.x) * 0.8, -1, 1); p.face.ly = clamp(ptr.at.y - p.head.getWorldPosition(tmpV).y, -1, 1); return true;
}
function petReveal() {
  if (G.phase !== 'pet') return; endStroke(); newRun(); G.phase = 'petshow'; $('hud').hidden = true; $('bubble').hidden = true; Object.assign(chair, { wantRot: Math.round(chair.rot / 6.283) * 6.283, wantH: 0 }); G.zoom = 1;
  const c = G.client, p = G.pet, n = Object.keys(p.wear).length, clean = !p.left('dirt'), res = { stars: clean && n ? 5 : 4, line: pickOne(BHS.PETSAYS[!clean ? 'muddy' : n ? 'clean' : 'bare']) }; G.last = res;
  flow(async () => {
    sound.drum(); await wait(1.1); sound.happy(); celebrate(); p.joy = 2.1; bunny.cheer = 2; c.face.want = 1; c.face.wantOpen = 1; say(res.line, 2.8); sound.babble(res.line, c.info.pitch); if (!calm) tween(1.9, u => { c.root.position.y = 0.6 + Math.abs(Math.sin(u * 15)) * 0.28 * (1 - u); }).catch(() => { });
    await wait(2.3); c.root.position.y = 0.6; c.face.wantOpen = 0; const pic = petPortrait(c, p); $('r-photo').src = pic.toDataURL('image/jpeg', 0.92); hang(pic); G.tip = G.mode === 'shop' ? (clean ? 4 : 1) + Math.min(5, n) : 0; $('r-prize').hidden = true; showResult(res, G.mode !== 'shop');
  });
}
// The two of them together, and the pet up close.
function petPortrait(c, p) {
  const [k, x] = sheet(840, 420), h = c.hair; booth.add(c.root, h.group); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); petBeside(c); p.face.want = 1;
  c.root.updateWorldMatrix(true, true); h.settle(c.head.matrixWorld); shotCam.position.set(0.45, 2.3, 8.8); shotCam.lookAt(0.45, 1.85, 0); shoot(420, '#ffd9a8', x, 0);
  booth.remove(c.root, h.group); booth.add(p.root); p.root.position.set(0, 0, 0); p.root.scale.setScalar(1); p.root.rotation.set(0, 0.25, 0); p.root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(p.root), s = b.getSize(V()), y = (b.min.y + b.max.y) / 2; shotCam.position.set(0, y + 0.5, 2.05 * Math.max(s.x, s.y) + 0.8); shotCam.lookAt(0, y, 0); shoot(420, '#cdeaf7', x, 420);
  ownerStands(c); petOnTable(); scene.add(h.group); c.root.updateWorldMatrix(true, true); h.settle(c.head.matrixWorld); return k;
}
function petLeaves() {
  const c = G.client; G.phase = 'leave'; newRun(); $('hud').classList.remove('pet');
  flow(async () => { const r = G.pet.root; scene.attach(r); tween(0.5, u => r.scale.setScalar(1 - 0.42 * u)).catch(() => { }); hop(c.root, V(1.2, 0.6, 3.2), 0.9, 2).catch(() => { }); await hop(r, V(2.5, 0.3, 3.2), 0.6, 1, 1.2); await wait(0.35); c.root.rotation.y = 1.5708; petBeside(c, -0.3); await hop(c.root, V(12, 0.6, 3.4), 1.5, 3); serve(); });
}

/* ---------- photo booth: the client steps out of the salon and in front of a backdrop ----------
   The booth's own little scene is drawn into the square under #finder, and the page covers the rest. */
const B = { back: BHS.BACKDROPS[0], pose: BHS.POSES[0], turn: 0, want: 0, t: 0, fit: null, was: null, drag: null, tex: {} };
const backTex = b => { if (!B.tex[b.id]) { const t = B.tex[b.id] = new T.CanvasTexture(BHS.paintBackdrop(b)); t.colorSpace = T.SRGBColorSpace; } return B.tex[b.id]; };
function strike(c, p, k) {   // move towards a pose; k = 1 gets there at once
  const f = c.face; f.want = p.mood; f.wantOpen = p.open; f.wink = p.wink || 0; f.lick = p.lick || 0; f.lx = f.ly = 0;
  c.arms.forEach((a, i) => { const s = i ? 1 : -1, up = p.arms[i], wag = p.wave && up && !calm ? Math.sin(B.t * 9) * 0.22 : 0; a.rotation.z = lerp(a.rotation.z, s * (up * 2.2 + wag), k); a.rotation.x = lerp(a.rotation.x, -up * 0.35, k); a.position.z = lerp(a.position.z, 0.05 + up * 0.35, k); a.scale.setScalar(lerp(a.scale.x, 1 + up * 0.35, k)); });
  c.head.rotation.z = lerp(c.head.rotation.z, p.tilt || 0, k); c.root.position.y = p.bounce && !calm ? Math.abs(Math.sin(B.t * 6)) * 0.13 : 0;
}
const stillFace = c => { c.face.blink = 3; for (let i = 0; i < 8; i++) c.face.tick(0.3, 0); c.face.blink = 3; };
function aimBooth(low, high) { const mid = (low + high) / 2, d = (high - low) / 2 / Math.tan(shotCam.fov * Math.PI / 360); shotCam.position.set(0, mid + d * 0.05, d + 0.5); shotCam.lookAt(0, mid, 0); shotCam.updateMatrixWorld(); }
function drawBooth() {
  const r = $('finder').getBoundingClientRect(); booth.background = backTex(B.back); aimBooth(...B.fit);
  const y = innerHeight - r.bottom; renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height); renderer.setScissorTest(true); renderer.render(booth, shotCam); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function boothFrame(dt) {
  const c = G.client; B.t += dt; B.turn = lerp(B.turn, B.want, 1 - Math.exp(-dt * 10)); strike(c, B.pose, 1 - Math.exp(-dt * 9)); c.root.rotation.y = B.turn; if (G.petTurn) G.pet.tick(dt, clock, calm);
  c.root.updateWorldMatrix(true, true); c.hair.step(dt, c.head.matrixWorld, null); c.face.tick(dt, clock); drawBooth();
}
function openBooth() {
  if (G.phase !== 'result' || !G.client) return; const c = G.client, h = c.hair; G.phase = 'booth'; sound.start(); sound.pop(); handMirror.visible = false; $('bubble').hidden = true;
  B.was = { want: c.face.want, open: c.face.wantOpen, crying: c.crying }; c.crying = false; c.bounce = 0; c.ears.forEach(e => e.rotation.x = 0);
  booth.add(c.root, h.group); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); c.cape.visible = false; B.turn = B.want = 0; B.t = 0;
  c.root.updateWorldMatrix(true, true); h.settle(c.head.matrixWorld);
  // Stand far enough back for whatever is on this head, from any side.
  const pet = G.petTurn && G.pet; if (pet) { petBeside(c); pet.root.visible = false; }
  let top = 3.25, out = pet ? 2.1 : 1.35; for (let o = 0; o < h.p.length; o += 3) { top = Math.max(top, h.p[o + 1]); out = Math.max(out, Math.hypot(h.p[o], h.p[o + 2])); }
  const hat = new T.Box3().setFromObject(c.head); if (pet) hat.union(new T.Box3().setFromObject(pet.root)); top = Math.max(top, hat.max.y); const size = Math.max(top + 0.25, out * 2 + 0.2); B.fit = [0.15, 0.15 + size];
  aimBooth(0.8, 2.9); $('poses').innerHTML = BHS.POSES.map(p => { const [k, x] = sheet(144, 144); strike(c, p, 1); stillFace(c); c.root.updateWorldMatrix(true, true); h.settle(c.head.matrixWorld); shoot(144, '#ffe9d6', x, 0); return `<button aria-label="${p.name}"><img alt="" src="${k.toDataURL('image/jpeg', 0.9)}"></button>`; }).join('');
  $('poses').querySelectorAll('button').forEach((b, i) => b.onclick = () => { B.pose = BHS.POSES[i]; B.t = 0; sound.pop(); drawBoothButtons(); });
  if (pet) pet.root.visible = true; $('result').hidden = true; $('booth').hidden = false; strike(c, B.pose, 1); stillFace(c); drawBoothButtons(); drawAlbumButtons(); $('snap').focus({ preventScroll: true }); drawBooth();
}
function drawBoothButtons() {
  $('poses').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', BHS.POSES[i] === B.pose)); $('backs').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', BHS.BACKDROPS[i] === B.back));
  const x = $('b-front').getContext('2d'); x.clearRect(0, 0, 640, 640); x.drawImage(BHS.paintBackdrop(B.back, 'front'), 0, 0);
}
function closeBooth() {
  if (G.phase !== 'booth') return; const c = G.client, h = c.hair; $('booth').hidden = true; G.phase = 'result'; $('result').hidden = false; $('bubble').hidden = true; sound.click();
  strike(c, { mood: B.was.want, open: B.was.open, arms: [0, 0] }, 1); c.crying = B.was.crying; c.head.rotation.set(0, 0, 0); if (G.petTurn) { ownerStands(c); petOnTable(); } else { c.cape.visible = true; chair.seat.add(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); } scene.add(h.group);
  c.root.updateWorldMatrix(true, true); h.settle(c.head.matrixWorld); view.snap = true; $('r-next').focus({ preventScroll: true });
}
let snapping = false; async function snap() {
  if (snapping || G.phase !== 'booth') return; snapping = true; const c = G.client, [k, x] = sheet(640, 640);
  try {
    stillFace(c); aimBooth(...B.fit); shoot(640, backTex(B.back), x, 0); x.drawImage(BHS.paintBackdrop(B.back, 'front'), 0, 0); drawBooth();
    sound.shutter(); if (!calm) $('flash').animate([{ opacity: 1 }, { opacity: 0 }], 450); hang(k, 640);
    await BHS.album.add(G.petTurn ? `${c.info.name} and ${G.pet.info.name}` : c.info.name, k.toDataURL('image/jpeg', 0.88)); drawAlbumButtons(); if (!calm) $('b-album').animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], 400);
    if (!BHS.album.kept && !B.warned) { B.warned = true; say('This picture will be gone when the game closes.', 4); }
  } finally { snapping = false; }
}
$('backs').innerHTML = BHS.BACKDROPS.map(b => { const [c, x] = sheet(120, 120); for (const l of ['back', 'front']) x.drawImage(BHS.paintBackdrop(b, l), 0, 0, 120, 120); return `<button aria-label="${b.name}"><img alt="" src="${c.toDataURL('image/jpeg', 0.9)}"></button>`; }).join('');
$('backs').querySelectorAll('button').forEach((b, i) => b.onclick = () => { B.back = BHS.BACKDROPS[i]; sound.click(); drawBoothButtons(); });
$('finder').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; B.drag = [e.pointerId, e.clientX]; try { $('finder').setPointerCapture(e.pointerId); } catch { } });
$('finder').addEventListener('pointermove', e => { if (!B.drag || B.drag[0] !== e.pointerId) return; B.want += (e.clientX - B.drag[1]) * 0.01; B.drag[1] = e.clientX; });
for (const n of ['pointerup', 'pointercancel']) $('finder').addEventListener(n, () => B.drag = null);
document.querySelectorAll('#finder [data-b]').forEach(b => b.onclick = () => { B.want += b.dataset.b === 'left' ? -0.7 : 0.7; sound.click(); });
$('r-pic').onclick = openBooth; $('b-done').onclick = closeBooth; $('snap').onclick = snap;

/* ---------- photo album ---------- */
const photos = () => BHS.album.list; let shown = null, sure = false;
function drawAlbumButtons() { const l = photos(), p = l[l.length - 1]; for (const id of ['b-album', 'open-album']) { $(id).hidden = !p; if (p) $(id).querySelector('img').src = p.src; } }
function openAlbum() { sound.start(); sound.click(); $('album').hidden = false; drawAlbum(); }
function drawAlbum() {
  const l = photos().slice().reverse(), box = $('prints'); box.replaceChildren(...l.map(p => { const b = document.createElement('button'), i = new Image(); i.src = p.src; i.alt = 'Photo of ' + p.name; b.append(i, p.name); b.onclick = () => { sound.click(); showPicture(p); }; return b; })); $('a-none').hidden = !!l.length;
}
function showPicture(p) {
  shown = p; sure = false; const l = photos(), i = l.indexOf(p); $('picture').hidden = false; const m = $('p-img'); m.src = p.src; m.alt = 'Photo of ' + p.name; $('p-name').textContent = p.name;
  $('p-prev').disabled = i >= l.length - 1; $('p-next').disabled = i <= 0; $('p-bin').textContent = 'Throw away'; $('p-save').href = p.src; $('p-save').download = `${p.name} at Bunnies Hair Shop.jpg`;
}
const flip = d => { const p = photos()[photos().indexOf(shown) + d]; if (p) { sound.click(); showPicture(p); } };
$('p-prev').onclick = () => flip(1); $('p-next').onclick = () => flip(-1); $('p-close').onclick = () => { $('picture').hidden = true; sound.click(); };
$('p-bin').onclick = async () => { if (!sure) { sure = true; $('p-bin').textContent = 'Tap again to throw away'; return; } $('picture').hidden = true; sound.pop(); await BHS.album.remove(shown.id); drawAlbum(); drawAlbumButtons(); };
$('open-album').onclick = $('b-album').onclick = openAlbum; $('a-close').onclick = () => { $('album').hidden = true; sound.click(); };
// The newest photos hang on the salon wall from the start.
BHS.album.ready.then(() => { drawAlbumButtons(); for (const p of photos().slice(-3)) { const i = new Image(); i.onload = () => hang(i, i.naturalWidth); i.src = p.src; } });

/* ---------- tool shop ---------- */
function openStore() {
  $('store').hidden = false; cash();
  $('goods').innerHTML = TOOLS.filter(t => t.price).map(t => { const has = save.owned.includes(t.id), can = save.money >= t.price; return `<article style="background:${t.bg}"><img alt="" src="${icons[t.id]}"><div><h3>${t.name}</h3><p>${t.tip}</p><button data-buy="${t.id}" ${has || !can ? 'disabled' : ''}>${has ? 'Yours' : `<i class="coin"></i>${t.price}`}</button></div></article>`; }).join('');
  $('goods').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const t = TOOLS.find(t => t.id === b.dataset.buy); if (save.money < t.price || save.owned.includes(t.id)) return; save.money -= t.price; save.owned.push(t.id); store(); sound.coin(); G.bought = t.id; const y = $('store').firstElementChild.scrollTop; openStore(); $('store').firstElementChild.scrollTop = y; });
}
function closeStore() { $('store').hidden = true; resetAsk = false; $('reset').textContent = 'Start the shop over'; if (G.afterStore) { G.afterStore = false; nextClient(); } else { drawTray(); } if (G.bought && G.phase === 'style') chooseTool(G.bought); G.bought = null; }
let resetAsk = false; $('reset').onclick = () => { if (!resetAsk) { resetAsk = true; $('reset').textContent = 'Tap again to lose all your money and tools'; return; } save = { ...freshSave(), fur: save.fur, muted: save.muted, won: save.won }; store(); resetAsk = false; $('reset').textContent = 'Start the shop over'; openStore(); };
const hideSheets = () => ['result', 'store', 'zoomed', 'themes', 'booth', 'album', 'picture'].forEach(i => $(i).hidden = true);

/* ---------- buttons ---------- */
$('undo').onclick = undo; $('done').onclick = () => { sound.start(); if (G.phase !== 'pet') reveal(); else if (G.stage === 'wash') dressTime(); else petReveal(); };
$('r-next').onclick = nextClient; $('r-fix').onclick = fix; $('r-shop').onclick = () => { takeTip(); $('result').hidden = true; G.afterStore = true; openStore(); };
$('money').onclick = openStore; $('s-close').onclick = closeStore;
$('photo').onclick = () => $('zoomed').hidden = false; $('zoomed').onclick = () => $('zoomed').hidden = true;
const setMute = m => { save.muted = m; sound.mute(m); $('mute').setAttribute('aria-pressed', m); }; $('mute').onclick = () => { setMute(!save.muted); store(); }; setMute(save.muted);
const start = mode => { sound.start(); G.mode = mode; G.recent = []; petGap = 1; $('title').hidden = true; serve(); };
$('play-theme').onclick = () => { sound.start(); G.mode = 'theme'; openThemes(); }; $('t-close').onclick = goHome;
$('play-shop').onclick = () => start('shop'); $('play-free').onclick = () => start('free'); $('home').onclick = goHome;
function goHome() {
  newRun(); hideSheets(); $('hud').hidden = true; $('title').hidden = false; $('bubble').hidden = true; G.mode = 'title'; G.phase = 'title'; G.theme = null; G.zoom = 1; handMirror.visible = false; removeClient();
  $('theme-sub').textContent = save.won.length ? `${save.won.length} of ${BHS.THEMES.length} prizes won` : 'Three wishes, one prize';
  $('shop-sub').textContent = save.served ? `You have ${save.money} coins and ${save.owned.length} of ${TOOLS.length} tools` : 'Earn tips, buy new tools';
  const c = G.client = newClient('cat'), h = c.hair; BHS.applyStart(h, 'long', 0xd9762b); const s = Math.random() * 3 | 0;
  if (s === 0) h.each((i, x) => { h.curl[i] = 0.9; const q = new T.Color().setHSL((x * 0.5 + 1.42) % 1, 0.9, 0.58); h.setColor(i, q); }); else if (s === 1) BHS.PICTURES.find(p => p.id === 'pigtails').f(h); else BHS.PICTURES.find(p => p.id === 'sundae').f(h);
  if (s !== 2) for (const [t, k, i] of [['flower', 0xffffff, 60], ['butterfly', 0x3b8de0, 130], ['star', 0xffc02e, 90]]) h.addAcc(t, k, { i, k: 4 });
  h.touchAll(); chair.seat.add(c.root); c.root.position.set(0, 0, 0); c.cape.visible = true; c.face.want = 0.9; Object.assign(chair, { wantRot: 0.25, rot: 0.25, wantTilt: 0, wantH: 0, h: 0 }); chair.tick(0); chair.root.updateMatrixWorld(true); h.settle(c.head.matrixWorld);
}

/* ---------- frame ---------- */
function setQuality(level) {
  const L = LEVELS[Q.level = clamp(level, 0, 4)], sh = lights.sun.shadow; PR = Math.min(devicePixelRatio || 1, L.px); renderer.setPixelRatio(PR);
  lights.sun.castShadow = !!L.shadow; lights.rim.visible = !L.lean; if (L.shadow && sh.mapSize.x !== L.shadow) { sh.mapSize.set(L.shadow, L.shadow); if (sh.map) { sh.map.dispose(); sh.map = null; } } renderer.shadowMap.needsUpdate = true;
  BHS.hairDetail = { share: L.strands, coarse: !!L.lean }; if (G.client) G.client.hair.setDetail(BHS.hairDetail);
  Q.times = []; Q.skip = 700; Q.fast = 0; resize();
}
function watchSpeed(ms) {   // ms: real time since the last frame
  if (ms > 700) { Q.times = []; Q.skip = 700; return; }   // tab was hidden
  if ((Q.skip -= ms) > 0) return; Q.times.push(ms);
  if (Q.times.length < 12 || Q.times.reduce((a, b) => a + b) < 1500) return;
  Q.ms = Q.times.sort((a, b) => a - b)[Q.times.length >> 1]; Q.times = []; if (Q.locked) return;   // the median ignores one-off hiccups
  if (Q.ms > LEVELS[Q.level].slow) { Q.bad = Q.level; setQuality(Q.level + (Q.ms > 75 ? 2 : 1)); keepSpeed(); }
  else if (Q.ms < 18 && Q.level - 1 > Q.bad) { if (++Q.fast >= 6) { setQuality(Q.level - 1); keepSpeed(); } }
  else { Q.fast = 0; }
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); view.snap = true; if (G.frozen) G.redraw(); }
addEventListener('resize', resize);
const rest = V(), goal = V(); let frame = 0, prev = performance.now();
function tick(now) { requestAnimationFrame(tick); if (G.frozen) { prev = now; Q.skip = 700; } else { if (G.phase === 'booth') Q.skip = 700; else watchSpeed(now - prev); advance(now); } }
function advance(now) {
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now; clock += dt; frame++;
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= clock) timers.splice(i, 1)[0].ok();
  for (const t of tweens.slice()) { t.t = Math.min(1, t.t + dt / t.d); t.f(t.t); if (t.t >= 1) { const i = tweens.indexOf(t); if (i >= 0) tweens.splice(i, 1); t.ok(); } }
  if (!$('bubble').hidden && clock > sayT) $('bubble').hidden = true;
  const styling = G.phase === 'style', petting = G.phase === 'pet'; if (styling || petting) { if (heldBtn) nudge(heldBtn, dt); keys.forEach(k => nudge(k, dt)); }
  if (G.phase === 'title' && !calm) chair.wantRot = 0.25 + Math.sin(clock * 0.5) * 0.45;
  chair.tick(dt);
  if (G.phase === 'booth') return boothFrame(dt);

  // camera
  const a = camera.aspect, title = G.phase === 'title', wide = a > 1.05, tan = Math.tan(camera.fov * Math.PI / 360);
  const need = (title ? (wide ? 7.6 : 9.6) : G.phase === 'result' ? 7.6 : petting ? 5.9 : 6.2) / G.zoom, vis = Math.max(need, (title && wide ? 0 : 4.5 / G.zoom) / a), D = vis / 2 / tan;
  const tx = title && wide ? -Math.min(2.4, vis * a * 0.17) : title ? 0.7 : 0, at = title ? (wide ? 0.42 : 0.3) : G.phase === 'result' ? (wide ? 0.3 : 0.24) : wide ? 0.43 : 0.45, ty = 3.3 - vis * (0.5 - at) + (title ? -0.1 : petting ? -0.45 : 0.15);
  const k = view.snap ? 1 : 1 - Math.exp(-dt * 4); view.snap = false; view.x = lerp(view.x, tx, k); view.y = lerp(view.y, ty, k); view.d = lerp(view.d, D, k);
  camera.position.set(view.x, view.y + 0.9, view.d); camera.lookAt(view.x, view.y, 0); camera.updateMatrixWorld();

  // client
  const c = G.client; let wind = null, hot = false;
  if (c) {
    c.root.position.y += 0; if (c.root.parent === chair.seat) c.root.position.y = c.bounce || 0;
    const sad = c.crying ? 1 : 0; c.droop = lerp(c.droop, sad, 1 - Math.exp(-dt * 4)); const hx = c.droop * 0.22, hy = (c.look || 0) * 0.35; const hk = 1 - Math.exp(-dt * 6);
    c.head.rotation.x = Math.abs(c.head.rotation.x - hx) < 1e-3 ? hx : lerp(c.head.rotation.x, hx, hk); c.head.rotation.y = Math.abs(c.head.rotation.y - hy) < 1e-3 ? hy : lerp(c.head.rotation.y, hy, hk);
    c.ears.forEach((e, i) => e.rotation.x = -c.droop * 0.5 + (c.face.blink < 0 ? 0.05 : 0));
    c.root.updateWorldMatrix(true, true); const h = c.hair, M = c.head.matrixWorld;
    if (styling) {
      ptr.inv.copy(M).invert(); if (ptr.x >= 0 && !spin && fingers.size < 2 && !(ptr.touch && !ptr.down)) hot = lookUnder();
      if (ptr.down) { ptr.held += dt; if (hot || ptr.braid) wind = useTool(dt, ptr.first); ptr.first = false; }
      if (ptr.x >= 0 && ptr.lx >= 0 && dt > 0) { const s = view.d * 2 * tan / innerHeight / dt; tmpV.set((ptr.x - ptr.lx) * s, (ptr.ly - ptr.y) * s, 0).applyQuaternion(camera.quaternion).clampLength(0, 9); ptr.vel.lerp(tmpV, 0.6); } else ptr.vel.set(0, 0, 0);
      ptr.lx = ptr.x; ptr.ly = ptr.y; if (hot && !wind && ptr.vel.lengthSq() > 0.02) wind = sweepHair();
      const L = ptr.down && hot ? G.tool.loop : ''; sound.loop(L || '');
    } else if (!petting) sound.loop('');
    ptr.drag.set(0, 0, 0);
    if (frame % 15 === 0) for (let i = 0; i < h.N; i++) if (h.wet[i] > 0) { h.wet[i] = h.wet[i] < 0.03 ? 0 : h.wet[i] - 0.012; h.touch(i); h.colorDirty = true; }
    h.step(dt, M, wind);
    if (hot) { tmpV.copy(ptr.at).applyMatrix4(ptr.inv); c.face.lx = clamp(tmpV.x, -1, 1); c.face.ly = clamp(tmpV.y, -1, 1); } else { c.face.lx = (c.look || 0) * 0.8; c.face.ly = 0; }
    c.face.tick(dt, clock);
    if (c.crying && frame % 9 === 0) for (const s of [-1, 1]) dots.add({ p: c.head.localToWorld(V(s * 0.45, -0.08, 1)), v: V(s * 0.5, 0.7, 0.5), g: 7, life: 0.9, s: [0.045, 0.06, 0.045], c: new T.Color(0x7fd0ff) });
  }
  if (G.pet) hot = petFrame(dt, petting, vis * a / 2) || hot;
  // tool, paw and the bunny
  const half = vis * a / 2, bx = title ? (wide ? 2.75 : 2.7) : clamp(half * 0.66, 2.35, 3.3); bunny.root.position.x = lerp(bunny.root.position.x, bx, k); bunny.root.position.z = -0.7; bunny.root.rotation.y = title ? -0.3 : -0.55;
  bunny.cheer = Math.max(0, (bunny.cheer || 0) - dt); const jump = bunny.cheer && !calm ? Math.abs(Math.sin(clock * 9)) * 0.45 : 0; bunny.root.position.y = jump; if (!calm) { bunny.body.scale.y = 1 + Math.sin(clock * 2.2) * 0.012; bunny.ears.forEach((e, i) => { e.rotation.x = Math.sin(clock * 1.7 + i) * 0.06 - jump * 0.6; }); }
  bunny.face.want = c && c.crying ? -0.6 : 0.7; bunny.face.lx = -0.8; bunny.face.ly = 0.2; bunny.face.tick(dt, clock); bunny.root.updateMatrixWorld(true);
  const holding = (styling || (petting && G.stage === 'wash')) && G.tool, m = G.tool && models[G.tool.id]; held.visible = !!holding;
  if (handMirror.visible) {
    const q = G.mir || 0, sm = wide ? 1 : 0.72; handMirror.scale.setScalar(sm); handMirror.position.set(lerp(3.2, wide ? 1.75 : 1.15, q), lerp(0.8, wide ? 3.0 : 2.5, q), 2.1); handMirror.rotation.set(-0.05, wide ? -0.3 : -0.15, 0.12);
    handMirror.updateMatrixWorld(true); goal.set(0, -1.3, 0); handMirror.localToWorld(goal); paw.position.copy(goal);
  } else if (holding) {
    rest.set(-0.75, 1.9, 1.3); bunny.root.localToWorld(rest); if (hot) { goal.copy(ptr.at); tmpV.copy(camera.position).sub(goal).normalize(); goal.addScaledVector(tmpV, G.tool.id === 'balloon' ? 0.5 : 0.16); } else goal.copy(rest);
    held.position.lerp(goal, 1 - Math.exp(-dt * (hot ? 28 : 9))); held.rotation.set(0, 0, 0.62); if (m.userData.tick) m.userData.tick(clock, ptr.down && hot, dt); held.updateMatrixWorld(true);
    const p = m.userData.paw || [0, -0.8, 0.02]; paw.position.set(...p); held.localToWorld(paw.position);
  } else { goal.set(-1.25, title ? 2.5 + Math.sin(clock * 5) * (calm ? 0 : 0.16) : 0.95, title ? 0.5 : 0.6); if (bunny.cheer) goal.y = 2.7; bunny.root.localToWorld(goal); paw.position.lerp(goal, 1 - Math.exp(-dt * 9)); }
  bunny.armR.visible = false; bunny.reach(paw.position);
  if (hot && !ptr.touch) { const r = (petting ? SCRUB : brush()) * innerHeight / (2 * tan * camera.position.distanceTo(ptr.at)); Object.assign(ring.style, { display: 'block', width: r * 2 + 'px', height: r * 2 + 'px', translate: `${ptr.x - r}px ${ptr.y - r}px` }); } else ring.style.display = 'none';
  canvas.classList.toggle('tool', !!hot);
  for (const p of [clippings, dots, confetti, hearts]) p.tick(dt);

  if (handMirror.visible && c && (Q.level < 3 || frame % 3 === 0)) { handMirror.visible = false; const f = V(0.15, 0.1, 4.6).applyMatrix4(c.head.matrixWorld); mirrorCam.position.copy(f); mirrorCam.lookAt(c.head.getWorldPosition(tmpV)); const s = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(mirrorRT); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = s; handMirror.visible = true; }
  standMirror.g.visible = wide && innerWidth > 820 && !title && LEVELS[Q.level].mirror > 0; if (standMirror.g.visible && (frame % LEVELS[Q.level].mirror === 1 || (Q.level === 0 && G.phase !== 'style'))) { standMirror.render(renderer, scene, camera); }
  const ev = LEVELS[Q.level].every; if (ev && frame % ev === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
}
setQuality(Q.level); buildIcons(); goHome();
$('furs').innerHTML = FURS.map((f, i) => `<button aria-label="${['White', 'Caramel', 'Grey', 'Pink', 'Cocoa'][i]} fur" style="background:#${f.toString(16).padStart(6, '0')}"></button>`).join('');
const drawFur = () => { bunny.fur.color.set(save.fur); $('furs').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', FURS[i] === save.fur)); };
$('furs').querySelectorAll('button').forEach((b, i) => b.onclick = () => { sound.start(); save.fur = FURS[i]; store(); drawFur(); sound.pop(); }); drawFur();
$('loading').remove(); document.querySelectorAll('.modes,.furs').forEach(e => e.hidden = false);
requestAnimationFrame(tick);
// Hooks for dev mode (js/dev.js).
G.freeze = on => { G.frozen = on; if (on) { endStroke(); fingers.clear(); spin = null; heldBtn = null; keys.clear(); canvas.classList.remove('drag'); sound.loop(''); } sound.pause(on); };
G.stepFrame = () => { prev = performance.now() - 33; advance(prev + 33); };
G.redraw = () => G.phase === 'booth' ? drawBooth() : renderer.render(scene, camera);
G.speed = Q; G.setQuality = (level, locked) => { Q.locked = locked; setQuality(level); };
Object.assign(G, { renderer, ptr, chair, camera, save, serve, reveal, nextClient, chooseTool, turn, view, portrait, start });
}
