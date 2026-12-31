// Hair engine. Hair is ~400 "locks"; each is drawn as a bundle of fine strands.
// Locks are what the game cuts, styles and scores. Each lock has styling attributes
// (length, curl, lift, ...) from which a rest curve is computed; the drawn curve
// springs toward that rest curve, so hair bounces when the chair moves.
// Distances are in head radii. "Local" = head space (face looks toward +z).
window.BHS = window.BHS || {};
{
const SEG = 14, P = SEG + 1, RAD = 5;
const HR = [1, 0.94, 0.95];              // head ellipsoid
const ATTRS = ['len', 'curl', 'lift', 'fluff', 'swirl', 'frizz', 'wet', 'dirt', 'shine', 'cw'];
const BP = 15;                            // control points along a braid
const COARSE = matchMedia('(pointer: coarse)').matches, STRANDS = COARSE ? 14 : 24, SUB = 28;   // fine hairs drawn per lock, and pieces per hair
const COIL = 0.58, SHRINK = 0.36;         // hair used per turn of a ringlet, and how much shorter a ringlet hangs
const PLY_SEG = 54, PLY_RAD = 10, TUFTS = 9, TUFT_SEG = 10, BUN_TURNS = 2.4;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

// Lowest scalp height at a direction: high on the forehead, low at the nape.
const hairline = (x, z) => 0.5 - 0.88 * (1 - z / (Math.hypot(x, z) || 1)) / 2;

const bunSize = b => clamp(0.072 * Math.cbrt(b.mem.length * b.len), 0.17, 0.46);

// Sweep a ring along `n` points. Writes positions + normals at vertex offset vo.
const COS = {}, SIN = {};
for (const r of [5, 6, 7, 8, 10]) { COS[r] = []; SIN[r] = []; for (let i = 0; i < r; i++) { COS[r].push(Math.cos(i / r * 6.28318)); SIN[r].push(Math.sin(i / r * 6.28318)); } }
function sweep(pos, nor, vo, pts, po, n, radius, rad, nx, ny, nz) {
  const C = COS[rad], S = SIN[rad];
  let o = vo * 3;
  for (let k = 0; k < n; k++) {
    const a = po + Math.max(0, k - 1) * 3, b = po + Math.min(n - 1, k + 1) * 3, c = po + k * 3;
    let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2];
    let l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1e-6; tx /= l; ty /= l; tz /= l;
    let d = nx * tx + ny * ty + nz * tz;
    nx -= tx * d; ny -= ty * d; nz -= tz * d;
    l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l < 1e-3) { nx = ty; ny = -tx; nz = 0.01; l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; }
    nx /= l; ny /= l; nz /= l;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const r = radius(k);
    for (let j = 0; j < rad; j++) {
      const ux = nx * C[j] + bx * S[j], uy = ny * C[j] + by * S[j], uz = nz * C[j] + bz * S[j];
      pos[o] = pts[c] + ux * r; pos[o + 1] = pts[c + 1] + uy * r; pos[o + 2] = pts[c + 2] + uz * r;
      nor[o] = ux; nor[o + 1] = uy; nor[o + 2] = uz; o += 3;
    }
  }
}
function tubeIndex(out, vo, n, rad) {
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < rad; j++) {
    const a = vo + k * rad + j, b = vo + k * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    out.push(a, b, c, b, d, c);
  }
}
function tubeGeometry(vertexCount, index, colors) {
  const g = new THREE.BufferGeometry();
  const add = (n) => { const a = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); };
  add('position'); add('normal'); if (colors) { add('color'); g.setAttribute('streak', new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2)); }
  g.setIndex(index);
  return g;
}

/* ---------- materials ---------- */
// Braids and lock cores: ordinary tubes with fine painted-on streaks.
const HASH = 'float hh(float n){return fract(sin(n*127.1)*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i.x+i.y*57.),hh(i.x+1.+i.y*57.),f.x),mix(hh(i.x+i.y*57.+57.),hh(i.x+i.y*57.+58.),f.x),f.y);}';
function streakMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec2 streak;varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=streak;');
    s.fragmentShader = 'varying vec2 vS;' + HASH + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(vS.x>0.){float q=vn(vec2(vS.x,vS.y*.35))*.65+vn(vec2(vS.x*2.3,vS.y*.5+9.))*.35;diffuseColor.rgb*=.62+.72*q;}');
  };
  return m;
}
// Strands: camera-facing ribbons, lit mostly by the shape of the whole hairdo.
function strandMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `attribute vec4 strand;attribute vec2 rnd;uniform sampler2D tPos,tNor,tCol,tCurl;uniform mat4 toHead,fromHead;uniform float thick;uniform vec4 hat;uniform vec2 hatR;varying vec3 vC,vT,vW,vO;varying float vSh;
vec4 at(sampler2D s,float k){float a=floor(min(k,${SEG - 1}.));int r=int(strand.x+.5);return mix(texelFetch(s,ivec2(int(a),r),0),texelFetch(s,ivec2(int(a)+1,r),0),k-a);}
vec3 pt(int k){return texelFetch(tPos,ivec2(clamp(k,0,${SEG}),int(strand.x+.5)),0).xyz;}
vec3 curveAt(float k,out vec3 T){float a=floor(min(k,${SEG - 1}.)),t=k-a;int i=int(a);vec3 p0=pt(i-1),p1=pt(i),p2=pt(i+1),p3=pt(i+2);vec3 c1=p2-p0,c2=2.*p0-5.*p1+4.*p2-p3,c3=3.*p1-p0-3.*p2+p3;T=c1+2.*c2*t+3.*c3*t*t;return .5*(2.*p1+c1*t+c2*t*t+c3*t*t*t);}
\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `
float reach=1.-.13*rnd.x*rnd.x*(1.-.6*texelFetch(tCurl,ivec2(0,int(strand.x+.5)),0).x), t=position.y*reach, k=t*${SEG}.;
vec4 A=at(tPos,k),F=at(tNor,k);float L=F.w,s=t*L;
vec3 T;vec3 A0=curveAt(k,T);float run=length(T)*${SEG}./max(L,.01);T=run>1e-4?normalize(T):vec3(0.,1.,0.);
vec3 e1=normalize(F.xyz);e1=normalize(e1-T*dot(e1,T));vec3 e2=cross(T,e1);
// ringlets: wind round the lock's own line. Pulled long, a coil gets thinner, like a spring.
vec4 Q=texelFetch(tCurl,ivec2(0,int(strand.x+.5)),0);float cu=Q.x;vec3 ring=vec3(0.),T0=T;
if(cu>.01){float w=Q.z*6.283/${COIL.toFixed(2)},an=s*w+Q.y+Q.w*(1.-.8*smoothstep(.55,1.,t)),R=.15*cu*smoothstep(0.,.34,s)*(1.-.3*smoothstep(.7,1.,t))*clamp(1.7-.7*run/(1.-${SHRINK.toFixed(2)}*cu),.35,1.3);
ring=e1*cos(an)+e2*sin(an);A0+=ring*R;T=normalize(T*run+(e2*cos(an)-e1*sin(an))*R*w);}
float cq=texelFetch(tCurl,ivec2(0,int(strand.x+.5)),0).x,stray=rnd.y>.93?1.35-.4*cq:1.;
float spread=A.w*stray*mix(1.,.62,smoothstep(.35,1.,t)*smoothstep(.3,.9,L))*(1.-.45*cu*smoothstep(.1,.4,s))*(1.-.6*cu*smoothstep(.6,1.,t));
vec2 d=strand.yz*spread;float ph=strand.w*6.283;
d+=vec2(sin(s*5.+ph),cos(s*4.+ph*2.))*.014*min(1.,s*2.);
vec3 W=A0+e1*d.x+e2*d.y;
vec3 hl=(toHead*vec4(W,1.)).xyz;float hr=length(hl);if(hr<1.012){hl*=(1.012+.01*rnd.x)/hr;W=(fromHead*vec4(hl,1.)).xyz;}
// under a hat: flat against the head, or down below the brim (the same rule as Hair.tuck)
vec3 hq=hl*vec3(${HR.map(v => v.toFixed(2))});float hh=dot(hq,hat.xyz)-hat.w;if(hh>0.){float ro=length(hq-hat.xyz*(hh+hat.w));if(ro<hatR.y){if(ro<hatR.x)hl*=min(1.,1.045/length(hl));else hl=(hq-hat.xyz*hh)/vec3(${HR.map(v => v.toFixed(2))});W=(fromHead*vec4(hl,1.)).xyz;}}
vec3 mass=normalize(W-(fromHead*vec4(0.,-.25,0.,1.)).xyz);
vec3 clump=mix(e1*strand.y+e2*strand.z,ring*1.25,cu*smoothstep(.05,.35,s));
vec3 O=normalize(mass+clump*(.4+.45*cu));O=normalize(O-T*dot(O,T)*.55);
vec3 toCam=normalize(cameraPosition-W),side=cross(T,toCam);float sl=length(side);side=sl>1e-3?side/sl:e1;
float width=thick*mix(.0105,.0135,rnd.y)*(1.+.25*step(L,.25))*(1.-.75*smoothstep(.72,1.,position.y));
W+=side*position.x*width;
vec3 objectNormal=normalize(O+side*position.x*.35);
vec4 CC=at(tCol,k);vC=CC.rgb*(.86+.28*strand.w)*mix(mix(.8,.5,cu),1.06,smoothstep(-.8,.8,dot(clump,mass)));vSh=CC.a;vT=T;vW=W;vO=O;`)
      .replace('#include <begin_vertex>', 'vec3 transformed=W;');
    s.fragmentShader = 'varying vec3 vC,vT,vW,vO;varying float vSh;\n' + s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vC;')
      .replace('#include <opaque_fragment>', `
vec3 H=normalize(normalize(vec3(.42,.72,.55))+normalize(cameraPosition-vW));float th=dot(normalize(vT+vO*.12),H);
float band=pow(sqrt(max(0.,1.-th*th)),70.)*smoothstep(.1,.8,dot(normalize(vO),H));
outgoingLight+=(vC*1.1+.05)*band*(.38+.9*vSh);
#include <opaque_fragment>`);
  };
  return m;
}

class Hair {
  // earAt: array of [x,y,z,r] scalp spots that must stay hair-free
  constructor(scene, earAt = []) {
    this.scene = scene;
    const roots = [];
    const M = 960, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < M; i++) {
      const y = 1 - 2 * (i + 0.5) / M, r = Math.sqrt(1 - y * y), x = Math.cos(i * ga) * r, z = Math.sin(i * ga) * r;
      if (y < hairline(x, z)) continue;
      if (earAt.some(e => Math.hypot(x - e[0], y - e[1], z - e[2]) < e[3])) continue;
      roots.push(x, y, z);
    }
    const N = this.N = roots.length / 3;
    this.n = new Float32Array(roots);
    this.root = this.n.map((v, i) => v * HR[i % 3] * 0.985);
    for (const a of ATTRS) this[a] = new Float32Array(N);
    this.comb = new Float32Array(N * 3);
    this.col = new Float32Array(N * P * 3);
    this.natural = new Float32Array(N * 3);
    this.braidOf = new Int16Array(N).fill(-1);
    this.jit = new Float32Array(N).map(() => Math.random());
    // Ringlets: neighbouring locks share a leader, and curly ones wind together round one line.
    const lead = []; this.lead = new Uint16Array(N); this.phase = new Float32Array(N); this.hand = new Float32Array(N);
    const far = (a, b) => Math.hypot(roots[a * 3] - roots[b * 3], roots[a * 3 + 1] - roots[b * 3 + 1], roots[a * 3 + 2] - roots[b * 3 + 2]) + (roots[a * 3] * roots[b * 3] < 0 && roots[a * 3 + 2] > -0.2 ? 0.2 : 0);
    for (let j = 0; j < N; j++) { const i = (j * 157) % N; if (!lead.some(l => far(i, l) < 0.36)) lead.push(i); }
    const start = lead.map(() => Math.random() * 6.28);
    for (let i = 0; i < N; i++) {
      let b = 0; for (let l = 1; l < lead.length; l++) if (far(i, lead[l]) < far(i, lead[b])) b = l;
      this.lead[i] = lead[b]; this.hand[i] = roots[lead[b] * 3] < 0 ? -1 : 1; this.phase[i] = start[b];
    }
    this.noise = new Float32Array(1021).map(() => Math.random() * 2 - 1);
    this.rest = new Float32Array(N * P * 3);     // local
    this.p = new Float32Array(N * P * 3);        // world
    this.v = new Float32Array(N * P * 3); this.was = new Float32Array(N * P * 3);
    this.dirty = new Uint8Array(N).fill(1);
    this.braids = []; this.nextBraid = 1;
    this.acc = []; this.glit = [];
    this.worn = new THREE.Group(); this.wear = { hat: null, glasses: null }; this.hat = null; this.eyes = { x: 0.36, y: 0.06, z: 0.86 };   // caller parents `worn` to the head
    this.hatU = { value: new THREE.Vector4(0, 1, 0, 99) }; this.hatR = { value: new THREE.Vector2() };
    this.grav = [0, -1, 0];
    this.awake = 1; this.colorDirty = true;
    this.lastM = new THREE.Matrix4();

    const idx = [];
    for (let i = 0; i < N; i++) tubeIndex(idx, i * P * RAD, P, RAD);
    this.geo = tubeGeometry(N * P * RAD, idx, true);
    this.mat = streakMaterial();
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group = new THREE.Group(); this.group.add(this.mesh); scene.add(this.group);
    this.buildCap(earAt);
    this.buildStrands();
    this.buildGlitter();
  }

  // A thin skin of stubble under the locks, so gaps read as hair, not scalp.
  buildCap() {
    const g = new THREE.SphereGeometry(1, 72, 54), pos = g.attributes.position, idx = g.index.array, keep = [];
    const ok = i => pos.getY(i) >= hairline(pos.getX(i), pos.getZ(i)) + 0.045;
    for (let t = 0; t < idx.length; t += 3) if (ok(idx[t]) && ok(idx[t + 1]) && ok(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    g.setIndex(keep);
    this.capNear = new Uint16Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let best = 9, bi = 0;
      for (let s = 0; s < this.N; s++) { const d = (pos.getX(i) - this.n[s * 3]) ** 2 + (pos.getY(i) - this.n[s * 3 + 1]) ** 2 + (pos.getZ(i) - this.n[s * 3 + 2]) ** 2; if (d < best) { best = d; bi = s; } }
      this.capNear[i] = bi;
    }
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    this.cap = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    this.cap.scale.set(HR[0] * 1.012, HR[1] * 1.012, HR[2] * 1.012);
    this.cap.receiveShadow = true;       // caller parents this to the head
  }
  // Fine hairs. The vertex shader bends each one along its lock, whose points,
  // frame and colours arrive as three small textures (one row per lock).
  buildStrands() {
    const { N } = this, tex = (w = P) => { const t = new THREE.DataTexture(new Float32Array(N * w * 4), w, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.tex = { pos: tex(), nor: tex(), col: tex(), curl: tex(1) };
    const g = new THREE.InstancedBufferGeometry(), v = [];
    for (let k = 0; k <= SUB; k++) v.push(-1, k / SUB, 0, 1, k / SUB, 0);
    const ladder = step => { const x = []; for (let k = 0; k < SUB; k += step) { const a = k * 2, b = a + step * 2; x.push(a, a + 1, b, a + 1, b + 1, b); } return new THREE.Uint16BufferAttribute(x, 1); };
    this.ladders = [ladder(1), ladder(2)];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(this.ladders[0]);
    // ordered so that the first N * n strands are n evenly spread strands for every lock
    const M = N * STRANDS, a = new Float32Array(M * 4), b = new Float32Array(M * 2);
    for (let i = 0; i < M; i++) { const q = Math.floor(i / N), an = q * 2.4 + Math.random(), d = Math.sqrt((q * 0.7549 + 0.4 + Math.random() * 0.15) % 1); a.set([i % N, Math.cos(an) * d, Math.sin(an) * d, Math.random()], i * 4); b.set([Math.random(), Math.random()], i * 2); }
    g.setAttribute('strand', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = M;
    this.thick = { value: 1 }; this.toHead = { value: new THREE.Matrix4() }; this.fromHead = { value: new THREE.Matrix4() };
    this.fine = new THREE.Mesh(g, strandMaterial({ tPos: { value: this.tex.pos }, tNor: { value: this.tex.nor }, tCol: { value: this.tex.col }, tCurl: { value: this.tex.curl }, toHead: this.toHead, fromHead: this.fromHead, thick: this.thick, hat: this.hatU, hatR: this.hatR }));
    this.fine.frustumCulled = false; this.fine.receiveShadow = true; this.group.add(this.fine); this.setDetail(BHS.hairDetail);
  }
  // Fewer, thicker strands for slower machines. share: 0..1 of the full count.
  // Ringlets need every piece of a hair to look round, so they give up some hairs instead.
  setDetail({ share, coarse }) {
    if (coarse && this.curly) { share *= 0.62; coarse = false; }
    const n = Math.max(4, Math.round(STRANDS * share)), g = this.fine.geometry; g.instanceCount = this.N * n; g.setIndex(this.ladders[coarse ? 1 : 0]);
    this.thick.value = Math.pow(24 / n, 0.62);
  }
  buildGlitter() {
    this.gm = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: 0xffffff }), 420);
    this.gm.count = 0; this.gm.frustumCulled = false; this.group.add(this.gm);
    this.gm.setColorAt(0, new THREE.Color(1, 1, 1));
  }

  each(f) { const n = this.n; for (let i = 0; i < this.N; i++) f(i, n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); }
  touch(i) { this.dirty[i] = 1; this.awake = 1; const b = this.braidOf[i]; if (b >= 0) { const br = this.braidById(b); if (br) br.dirty = true; } }
  touchAll() { this.dirty.fill(1); this.braids.forEach(b => b.dirty = true); this.awake = 1; this.colorDirty = true; }
  braidById(id) { return this.braids.find(b => b.id === id); }

  setColor(i, c, k0 = 0, k1 = SEG) { for (let k = k0; k <= k1; k++) { const o = (i * P + k) * 3; this.col[o] = c.r; this.col[o + 1] = c.g; this.col[o + 2] = c.b; } this.touch(i); this.colorDirty = true; }

  // Default lie of the hair. fringe=true lets the front fall over the face.
  neatComb(i, fringe) {
    const x = this.n[i * 3], y = this.n[i * 3 + 1], z = this.n[i * 3 + 2], c = this.comb, o = i * 3;
    let dx, dy, dz;
    if (z > -0.2 && !fringe) { dx = (x >= 0 ? 1 : -1) * 0.95; dy = 0.05; dz = -0.35; }
    else { const h = Math.hypot(x, z + 0.25) || 1; dx = x / h; dy = -0.4; dz = (z + 0.25) / h; }
    const d = dx * x + dy * y + dz * z; dx -= d * x; dy -= d * y; dz -= d * z;
    const l = Math.hypot(dx, dy, dz) || 1; c[o] = dx / l; c[o + 1] = dy / l; c[o + 2] = dz / l; this.cw[i] = z > -0.2 && !fringe ? 1.9 : 0.75;
  }

  // Generic hanging curve used by both locks and braids. Writes n points.
  curve(out, oo, n, rx, ry, rz, nx, ny, nz, cx, cy, cz, cw, L, lift, fluff, shell, curl, frizz, seed) {
    const ds = L * (1 - SHRINK * curl) / (n - 1), g = this.grav;
    const stub = clamp((0.5 - L) / 0.2);   // very short hair stands off the head
    const upr = clamp((0.75 - L) / 0.3) * Math.min(1, lift + stub) * clamp(ny * 2 - 0.5);   // and short tops stand straight up, like a brush
    cw *= 1 - stub * 0.85;
    if (upr > 0) { nx *= 1 - upr * 0.75; nz *= 1 - upr * 0.75; ny = lerp(ny, 1, upr); }
    let px = rx, py = ry, pz = rz;
    for (let k = 0; k < n; k++) {
      const s = k * ds;
      const a = 0.95 * Math.exp(-s / 0.16) + lift * 2.4 + fluff * 0.95 * Math.exp(-s / 0.9);
      const b = cw * 1.0 * Math.exp(-s / 0.75);
      const d = (1 - Math.max(lift * 0.98, stub * 0.92)) * Math.min(1, s / 0.32) * 1.1;
      let dx = nx * a + cx * b + g[0] * d, dy = ny * a + cy * b + g[1] * d, dz = nz * a + cz * b + g[2] * d;
      let l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
      if (k) { px += dx * ds; py += dy * ds; pz += dz * ds; }
      // keep out of the head, then out of the shoulders
      let ex = px / HR[0], ey = py / HR[1], ez = pz / HR[2], r = Math.sqrt(ex * ex + ey * ey + ez * ez);
      const sh = k ? Math.min(shell, 0.99 + s * 0.8) : 0.98;
      if (r < sh) { const f = sh / r; px *= f; py *= f; pz *= f; }
      const by = py + 1.85, bd = Math.sqrt(px * px + by * by + pz * pz), br = 1.13 + (shell - 1);
      if (bd < br) { const f = br / bd; px *= f; pz *= f; py = by * f - 1.85; }
      let ox = 0, oy = 0, oz = 0;
      if (frizz > 0.01 && k) { const m = frizz * 0.1 * Math.min(1, s / 0.3), q = seed * 7 + k * 3; ox += this.noise[q % 1021] * m; oy += this.noise[(q + 331) % 1021] * m; oz += this.noise[(q + 662) % 1021] * m; }
      const o = oo + k * 3; out[o] = px + ox; out[o + 1] = py + oy; out[o + 2] = pz + oz;
    }
  }

  curlOf(i) { return this.braidOf[i] >= 0 ? 0 : this.curl[i] * (1 - this.wet[i] * 0.6) * (1 - this.swirl[i]); }
  computeRest(i) {
    const o = i * 3, oo = i * P * 3, R = this.root, n = this.n, out = this.rest;
    if (this.braidOf[i] >= 0) {
      const b = this.braidById(this.braidOf[i]);
      if (b) {   // run over the scalp to where the braid starts
        for (let k = 0; k < P; k++) {
          const t = k / SEG; let x = lerp(R[o], b.base[0], t), y = lerp(R[o + 1], b.base[1], t), z = lerp(R[o + 2], b.base[2], t);
          const r = Math.hypot(x / HR[0], y / HR[1], z / HR[2]) || 1, sh = 0.985 + 0.06 * Math.sin(Math.min(1, t * 2.5) * 1.57) + t * 0.09;
          const f = sh / r; const q = oo + k * 3; out[q] = x * f; out[q + 1] = y * f; out[q + 2] = z * f;
        }
        this.tuckAll(out, oo, P); return;
      }
      this.braidOf[i] = -1;
    }
    const L = this.len[i], c = this.comb, wet = this.wet[i];
    const lift = this.lift[i] * (1 - wet * 0.7), fl = this.fluff[i] * (1 - wet);
    const cu = this.curlOf(i), j = this.lead[i], to = j * 3, bunch = clamp((cu - 0.2) / 0.5) * 0.9, fr = this.frizz[i] * (1 - wet) * (1 - bunch * 0.7);
    const from = (out, oo, r, m) => this.curve(out, oo, P, R[r], R[r + 1], R[r + 2], n[r], n[r + 1], n[r + 2], c[o], c[o + 1], c[o + 2], this.cw[i],
      L, lift, fl, 1.015 + this.jit[m] * 0.075 + fl * 0.12 + cu * 0.11, cu, fr, i);
    from(out, oo, o, i);
    if (bunch > 0 && j !== i) {   // slide over to the ringlet this lock belongs to
      const T = this._t || (this._t = new Float32Array(P * 3)); from(T, 0, to, j);
      for (let k = 1; k < P; k++) { const f = bunch * Math.min(1, k / SEG * L / 0.4); for (let e = 0; e < 3; e++) out[oo + k * 3 + e] = lerp(out[oo + k * 3 + e], T[k * 3 + e], f); }
    }
    const sw = this.swirl[i];
    if (sw > 0.01) {   // soft-serve: wind round the head's axis up to a peak
      const a0 = Math.atan2(R[o], R[o + 2]), r0 = Math.hypot(R[o], R[o + 2]), y0 = R[o + 1];
      for (let k = 0; k < P; k++) {
        const u = Math.min(1, k * L / SEG / 1.75), a = a0 + u * 4.6, rr = r0 * Math.pow(1 - u, 0.75);
        let x = Math.sin(a) * rr, z = Math.cos(a) * rr, y = lerp(y0, 2.25, Math.pow(u, 1.15));
        const r = Math.hypot(x / HR[0], y / HR[1], z / HR[2]), sh = k ? 1.06 + this.jit[i] * 0.05 : 0.98;
        if (r < sh) { const f = sh / r; x *= f; y *= f; z *= f; }
        const q = oo + k * 3; out[q] = lerp(out[q], x, sw); out[q + 1] = lerp(out[q + 1], y, sw); out[q + 2] = lerp(out[q + 2], z, sw);
      }
    }
    this.tuckAll(out, oo, P, sw > 0.3 ? 9 : 0);   // a swirl would climb over the hat, so all of it stays below
  }

  /* ---------- hats and glasses ---------- */
  // w: { type, color, size, turn }, or null to take it off.
  setWear(slot, w) {
    const old = this.wear[slot]; if (old) this.worn.remove(old.mesh);
    this.wear[slot] = null;
    if (w) { const mesh = new THREE.Group(), item = BHS.makeWear(w.type, w.color, this.eyes); mesh.add(item); this.worn.add(mesh); this.wear[slot] = { ...w, mesh, item }; }
    this.fitWear(slot);
  }
  // Put it in place for its size and turn. A wider hat sits further down the head.
  fitWear(slot) {
    const w = this.wear[slot], W = w && BHS.WEAR[w.type];
    if (slot === 'glasses') { if (w) { w.mesh.position.set(0, this.eyes.y, this.eyes.z + 0.17); w.mesh.rotation.z = w.turn; w.item.scale.setScalar(w.size); } return; }
    this.hat = null;
    if (w && W.open) {   // a tiara or a horn: hair grows up round it, so there is nothing to tuck
      const r = W.r * w.size; w.mesh.rotation.z = w.turn; if (W.at) w.item.position.set(...W.at); else w.item.position.y = HR[1] * 1.07 * Math.sqrt(Math.max(0.15, 1 - (r / 1.07) ** 2)); w.item.scale.setScalar(w.size);
    } else if (w) {   // it tilts round the middle of the head, so it stays on
      const t = W.spin ? 0 : w.turn, u = [-Math.sin(t), Math.cos(t), 0], r = W.r * w.size, top = Math.hypot(u[0] * HR[0], u[1] * HR[1]) * 1.07;
      const b = Math.max(0.42, top * Math.sqrt(Math.max(0, 1 - (r / 1.07) ** 2)));
      this.hat = { u, b, r, brim: W.brim * w.size }; w.mesh.rotation.z = t; w.item.position.y = b; w.item.rotation.y = W.spin ? w.turn : 0; w.item.scale.setScalar(w.size);
    }
    const h = this.hat; if (h) { this.hatU.value.set(...h.u, h.b); this.hatR.value.set(h.r, h.brim); } else this.hatU.value.w = 99;
    for (const b of this.braids) { this.placeBraid(b); b.fresh = true; }
    this.touchAll();
  }
  // Keep a head-space point out of the hat: flat against the head inside it, or down
  // below the brim. Returns how far down it went, or -1 if nothing had to move.
  tuck(a, o, brim = this.hat.brim) {
    const { u, b, r } = this.hat, x = a[o], y = a[o + 1], z = a[o + 2], h = x * u[0] + y * u[1] + z * u[2], d = h - b; if (d <= 0) return -1;
    const q = Math.hypot(x - u[0] * h, y - u[1] * h, z - u[2] * h); if (q >= brim) return -1;
    if (q < r) { const e = Math.hypot(x / HR[0], y / HR[1], z / HR[2]); if (e <= 1.02) return -1; const f = 1.02 / e; a[o] = x * f; a[o + 1] = y * f; a[o + 2] = z * f; return 0; }
    a[o] = x - u[0] * d; a[o + 1] = y - u[1] * d; a[o + 2] = z - u[2] * d; return d;
  }
  // Once a lock is bent down by a brim, the rest of it stays that much lower.
  tuckAll(a, oo, n, wide = 0) {
    if (!this.hat) return; const u = this.hat.u; let drop = 0;
    for (let k = 1; k < n; k++) { const o = oo + k * 3; for (let e = 0; e < 3; e++) a[o + e] -= u[e] * drop; drop += Math.max(0, this.tuck(a, o, wide || this.hat.brim)); }
  }
  underHat(p) {   // p: world point
    if (!this.hat) return false; const { u, b, r } = this.hat; V4.copy(p).applyMatrix4(M5.copy(this.lastM).invert());
    const h = V4.x * u[0] + V4.y * u[1] + V4.z * u[2]; return h > b - 0.03 && Math.hypot(V4.x - u[0] * h, V4.y - u[1] * h, V4.z - u[2] * h) < r + 0.06;
  }
  // Where a braid, ponytail or bun sits: where it was tied, or if a hat is in the way,
  // slid down behind the ears until it clears the hat. b.n stays put, for scoring and for when the hat comes off.
  placeBraid(b) {
    b.at = b.n; const H = this.hat;
    if (H) {
      const { u, r, brim } = H, n = b.n, half = b.bun ? bunSize(b) : b.w * 0.8, dot = n[0] * u[0] + n[1] * u[1] + n[2] * u[2];
      const most = Math.max(-0.25, brim > r * 1.2 ? (H.b - half * 0.9) / (1.1 + (b.bun ? half * 0.5 : 0)) : Math.cos(Math.asin(Math.min(1, r / 1.1)) + half / 1.1));
      if (dot > most) {
        const px = n[0] - u[0] * dot, pz = n[2] - u[2] * dot, a = Math.hypot(px, pz) < 0.15 ? 0 : clamp(Math.atan2(px, -pz), -1.15, 1.15);
        let x = Math.sin(a), y = 0, z = -Math.cos(a); const d = x * u[0]; x -= u[0] * d; y -= u[1] * d; const l = Math.hypot(x, y, z), s = Math.sqrt(1 - most * most) / l;
        b.at = [u[0] * most + x * s, u[1] * most + y * s, z * s];
      }
    }
    b.base = b.at.map((v, k) => v * HR[k] * 1.1);
  }

  /* ---------- braids ---------- */
  // Gather loose locks rooted within r of a scalp point (a side braid keeps to its side). woven 0 = ponytail.
  // bun: true winds the hair up into a bun instead of letting it hang.
  addBraid(x, y, z, r, woven = 0.8, tie = 0xff7a1a, bun = false) {
    const mem = [];
    this.each((i, a, b, c) => { if (this.braidOf[i] < 0 && this.len[i] > 0.22 && !(Math.abs(x) > 0.4 && a * x < 0) && Math.hypot(a - x, b - y, c - z) < r) mem.push(i); });
    if (mem.length < 5) return null;
    let sx = 0, sy = 0, sz = 0, L = 0;
    for (const i of mem) { sx += this.n[i * 3]; sy += this.n[i * 3 + 1]; sz += this.n[i * 3 + 2]; L += this.len[i]; }
    L /= mem.length;
    const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    const b = { id: this.nextBraid++, mem, n: [sx, sy, sz], len: Math.max(0.3, L * 0.95), woven, tie, bun };
    for (const i of mem) { this.braidOf[i] = b.id; this.swirl[i] = 0; this.lift[i] = 0; }
    this.initBraid(b); this.braids.push(b); mem.forEach(i => this.touch(i));
    return b;
  }
  initBraid(b) {
    b.w = clamp(0.03 * Math.sqrt(b.mem.length), 0.085, 0.25); this.placeBraid(b);
    b.rest = new Float32Array(BP * 3); b.p = new Float32Array(BP * 3); b.v = new Float32Array(BP * 3); b.was = new Float32Array(BP * 3);
    const idx = [], nv = 3 * PLY_SEG * PLY_RAD + TUFTS * TUFT_SEG * RAD;
    for (let k = 0; k < 3; k++) tubeIndex(idx, k * PLY_SEG * PLY_RAD, PLY_SEG, PLY_RAD);
    for (let k = 0; k < TUFTS; k++) tubeIndex(idx, 3 * PLY_SEG * PLY_RAD + k * TUFT_SEG * RAD, TUFT_SEG, RAD);
    b.mesh = new THREE.Mesh(tubeGeometry(nv, idx, true), this.mat);
    const st = b.mesh.geometry.attributes.streak.array; for (let i = 0; i < nv; i++) { const ply = i < 3 * PLY_SEG * PLY_RAD, j = ply ? i % PLY_RAD / PLY_RAD : (i - 3 * PLY_SEG * PLY_RAD) % RAD / RAD; st[i * 2] = Math.abs(j * 2 - 1) * (ply ? 26 : 12) + 1; st[i * 2 + 1] = ply ? Math.floor(i % (PLY_SEG * PLY_RAD) / PLY_RAD) * 0.16 : i * 0.01; }
    b.mesh.frustumCulled = false; b.mesh.castShadow = b.mesh.receiveShadow = true;
    b.tieMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.42, 8, 16), new THREE.MeshStandardMaterial({ color: b.tie, roughness: 0.6 }));
    this.group.add(b.mesh, b.tieMesh);
    b.dirty = true; b.fresh = true;
  }
  dropBraid(b) {
    this.braids = this.braids.filter(q => q !== b);
    this.group.remove(b.mesh, b.tieMesh); b.mesh.geometry.dispose(); b.tieMesh.geometry.dispose();
    for (const i of b.mem) { this.braidOf[i] = -1; this.touch(i); }
    this.acc = this.acc.filter(a => { if (a.b === b.id) { this.group.remove(a.mesh); return false; } return true; });
  }
  // A bun is one thick rope of hair, wound round and up a ball that sits on the head.
  // More hair makes a bigger ball.
  bunRest(b) {
    const n = b.at, R = b.R = bunSize(b), flat = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let ux = n[1] * flat[2] - n[2] * flat[1], uy = n[2] * flat[0] - n[0] * flat[2], uz = n[0] * flat[1] - n[1] * flat[0]; const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
    const vx = n[1] * uz - n[2] * uy, vy = n[2] * ux - n[0] * uz, vz = n[0] * uy - n[1] * ux;
    for (let k = 0; k < BP; k++) {
      const t = k / (BP - 1), a = t * BUN_TURNS * 6.283, up = lerp(-0.35, 1.45, t), r = R * 0.68 * Math.cos(up), h = R * (0.5 + 0.62 * Math.sin(up)), c = Math.cos(a) * r, s = Math.sin(a) * r;
      b.rest[k * 3] = b.base[0] + n[0] * h + ux * c + vx * s; b.rest[k * 3 + 1] = b.base[1] + n[1] * h + uy * c + vy * s; b.rest[k * 3 + 2] = b.base[2] + n[2] * h + uz * c + vz * s;
    }
  }
  braidRest(b) {
    if (b.bun) this.bunRest(b); else this.hangRest(b);
    // average colour of each third of the members, along the length
    b.cols = [0, 1, 2].map(q => {
      const m = b.mem.filter((_, j) => j % 3 === q), c = new Float32Array(P * 3);
      for (const i of m) for (let k = 0; k < P * 3; k++) c[k] += this.shade(i, k) / m.length;
      return c;
    });
  }
  hangRest(b) {
    const n = b.at, dy = -1; const d = dy * n[1]; let cx = -d * n[0], cy = dy - d * n[1], cz = -d * n[2];
    const l = Math.hypot(cx, cy, cz);
    if (l < 0.3) { cx = 0; cy = 0; cz = -1; } else { cx /= l; cy /= l; cz /= l; }
    this.curve(b.rest, 0, BP, b.base[0] * .97, b.base[1] * .97, b.base[2] * .97, n[0], n[1], n[2], cx, cy, cz, 0.35, b.len, 0, 0.1, 1.06 + b.w * 1.1, 0, 0, 0); this.tuckAll(b.rest, 0, BP);
  }
  shade(i, k3) {   // lock colour with dirt/wet mixed in, no root shadow
    const v = this.col[i * P * 3 + k3], mud = [0.075, 0.04, 0.02][k3 % 3];
    return lerp(v, mud, this.dirt[i] * 0.85) * (1 - this.wet[i] * 0.45);
  }
  drawBraid(b) {
    const S = 60, path = b.path || (b.path = new Float32Array(S * 3)), p = b.p;
    for (let k = 0; k < S; k++) {   // Catmull-Rom through control points
      const f = k / (S - 1) * (BP - 1), i = Math.min(BP - 2, f | 0), t = f - i, i0 = Math.max(0, i - 1) * 3, i1 = i * 3, i2 = i1 + 3, i3 = Math.min(BP - 1, i + 2) * 3;
      for (let a = 0; a < 3; a++) path[k * 3 + a] = 0.5 * (2 * p[i1 + a] + (p[i2 + a] - p[i0 + a]) * t + (2 * p[i0 + a] - 5 * p[i1 + a] + 4 * p[i2 + a] - p[i3 + a]) * t * t + (3 * p[i1 + a] - p[i0 + a] - 3 * p[i2 + a] + p[i3 + a]) * t * t * t);
    }
    const at = u => { const f = clamp(u) * (S - 1), i = Math.min(S - 2, f | 0), t = f - i, o = i * 3; return [lerp(path[o], path[o + 3], t), lerp(path[o + 1], path[o + 4], t), lerp(path[o + 2], path[o + 5], t)]; };
    const g = b.mesh.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array, col = g.attributes.color.array;
    const w0 = b.bun ? b.R * 0.36 : b.w, end = b.bun ? 1 : Math.max(0.1 / b.len, b.woven), N0 = b.nw;
    // frames along the woven part
    const F = []; let nx = N0[0], ny = N0[1], nz = N0[2];
    for (let k = 0; k < PLY_SEG; k++) {
      const u = k / (PLY_SEG - 1) * end, c = at(u), q = at(u + 0.02), r = at(Math.max(0, u - 0.02));
      let tx = q[0] - r[0], ty = q[1] - r[1], tz = q[2] - r[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      F.push([c, nx, ny, nz, ty * nz - tz * ny, tz * nx - tx * nz, tx * ny - ty * nx, tx, ty, tz]);
    }
    const tmp = this._tmp || (this._tmp = new Float32Array(PLY_SEG * 3)), turns = b.bun ? 3 : Math.max(0.5, b.len * end / (w0 * 4.4));
    const wAt = t => b.bun ? w0 * (1 - 0.25 * t) : w0 * (1 - 0.32 * t) * (0.75 + 0.25 * Math.min(1, t * 6)) * (1 - 0.45 * clamp((t - 0.93) / 0.07));
    for (let q = 0; q < 3; q++) {
      for (let k = 0; k < PLY_SEG; k++) {
        const t = k / (PLY_SEG - 1), th = t * turns * 6.283 + q * 2.0944, w = wAt(t), f = F[k], a = Math.sin(th) * w * (b.bun ? 0.5 : 0.8), d = b.bun ? Math.cos(th) * w * 0.5 : Math.sin(th * 2) * w * 0.42;
        for (let e = 0; e < 3; e++) tmp[k * 3 + e] = f[0][e] + f[4 + e] * a + f[1 + e] * d;
      }
      const vo = q * PLY_SEG * PLY_RAD;
      sweep(pos, nor, vo, tmp, 0, PLY_SEG, k => wAt(k / (PLY_SEG - 1)) * (b.bun ? 0.72 : 0.62), PLY_RAD, N0[0], N0[1], N0[2]);
      for (let k = 0; k < PLY_SEG; k++) {
        const t = k / (PLY_SEG - 1), c = Math.min(SEG, Math.round(t * end * SEG)) * 3, th = t * turns * 6.283 + q * 2.0944, sh = 0.82 + 0.2 * Math.sin(th * 2);
        for (let j = 0; j < PLY_RAD; j++) { const o = (vo + k * PLY_RAD + j) * 3; for (let e = 0; e < 3; e++) col[o + e] = b.cols[q][c + e] * sh; }
      }
    }
    if (b.bun) { this.bunCore(b, pos, nor, col, tmp); return; }
    // loose tail below the tie
    const last = F[PLY_SEG - 1], v1 = 3 * PLY_SEG * PLY_RAD, tl = 1 - end;
    for (let q = 0; q < TUFTS; q++) {
      const an = q / (TUFTS - 1) * 6.283, inner = q === TUFTS - 1 ? 0 : 1, cs = Math.cos(an) * inner, sn = Math.sin(an) * inner;
      for (let k = 0; k < TUFT_SEG; k++) {
        const t = k / (TUFT_SEG - 1), c = at(end - 0.01 + t * tl), sp = w0 * (tl > 0.3 ? 0.3 + Math.sin(Math.min(1, t * 1.25) * 2.6) : 0.28 + 0.42 * Math.sin(t * 2.7));
        for (let e = 0; e < 3; e++) tmp[k * 3 + e] = c[e] + (last[4 + e] * cs + last[1 + e] * sn) * sp;
      }
      const vo = v1 + q * TUFT_SEG * RAD, cc = b.cols[q % 3];
      sweep(pos, nor, vo, tmp, 0, TUFT_SEG, k => { const t = k / (TUFT_SEG - 1); return w0 * (tl > 0.3 ? 0.66 : 0.5) * (0.55 + 0.6 * Math.sin(t * 2.2)) * (1 - t * t * 0.96); }, RAD, N0[0], N0[1], N0[2]);
      for (let k = 0; k < TUFT_SEG; k++) { const c = Math.round((end + k / (TUFT_SEG - 1) * tl) * SEG) * 3; for (let j = 0; j < RAD; j++) { const o = (vo + k * RAD + j) * 3, sh = 0.8 + 0.22 * k / TUFT_SEG; for (let e = 0; e < 3; e++) col[o + e] = cc[Math.min(c, SEG * 3) + e] * sh; } }
    }
    for (const n of ['position', 'normal', 'color']) g.attributes[n].needsUpdate = true;
    b.tieMesh.position.set(...at(end));
    b.tieMesh.scale.setScalar(w0 * 0.58);
    b.tieMesh.quaternion.setFromUnitVectors(Z, V1.set(last[7], last[8], last[9]).normalize());
  }

  // The tail pieces become a solid middle, so no gaps show between the coils.
  bunCore(b, pos, nor, col, tmp) {
    const N0 = b.nw, v1 = 3 * PLY_SEG * PLY_RAD;
    for (let q = 0; q < TUFTS; q++) {
      for (let k = 0; k < TUFT_SEG; k++) { const h = b.R * (0.5 - 0.74 * Math.cos(k / (TUFT_SEG - 1) * 3.1416)); for (let e = 0; e < 3; e++) tmp[k * 3 + e] = b.root[e] + N0[e] * h; }
      const vo = v1 + q * TUFT_SEG * RAD, a = q / TUFTS * 1.2566;
      sweep(pos, nor, vo, tmp, 0, TUFT_SEG, k => b.R * 0.76 * Math.sin(k / (TUFT_SEG - 1) * 3.1416), RAD, Math.cos(a), Math.sin(a), 0.3);
      for (let j = 0; j < TUFT_SEG * RAD; j++) for (let e = 0; e < 3; e++) col[(vo + j) * 3 + e] = b.cols[q % 3][7 * 3 + e] * 0.7;
    }
    for (const n of ['position', 'normal', 'color']) b.mesh.geometry.attributes[n].needsUpdate = true;
    b.tieMesh.position.set(...b.root); b.tieMesh.scale.setScalar(b.R * 0.62); b.tieMesh.quaternion.setFromUnitVectors(Z, V1.set(...N0).normalize());
  }

  /* ---------- simulation ---------- */
  settle(M) { this.step(0, M, null, true); }
  step(dt, M, wind, snap) {
    const e = M.elements, moved = !snap && !M.equals(this.lastM); this.lastM.copy(M);
    // gravity in head space, so a reclined head lets hair fall back
    const g = [-e[1], -e[5], -e[9]], gl = Math.hypot(...g) || 1; g[0] /= gl; g[1] /= gl; g[2] /= gl;
    if (Math.abs(g[0] - this.grav[0]) + Math.abs(g[1] - this.grav[1]) + Math.abs(g[2] - this.grav[2]) > 0.02) { this.grav = g; this.dirty.fill(1); this.braids.forEach(b => b.dirty = true); this.awake = 1; }
    if (!(moved || snap || this.awake > 0 || wind)) { this.follow(dt); return; }
    const { rest, p, v, N } = this;
    for (const b of this.braids) if (b.dirty) this.braidRest(b);
    for (let i = 0; i < N; i++) if (this.dirty[i]) this.computeRest(i);
    const sub = Math.min(5, Math.max(1, Math.ceil(dt / 0.021))), h = Math.min(dt, 0.1) / sub, W = this._w || (this._w = new Float32Array(P * 3)), U = this._u || (this._u = new Float32Array(P * 3));
    M5.copy(M).invert(); const q = M5.elements; let energy = 0;
    // Swing one lock. Each point is pulled partly to its own resting place and
    // partly to where its parent carries it, so movement travels root to tip.
    //   was: where the resting points were last frame, so hair is partly carried along with the head.
    //   coil: 0 = straight hair, which cannot stretch; 1 = a ringlet, which bounces like a spring.
    //   stiff: 1 = normal, higher = springier.  follow: 0..1, how much the parent leads.
    const H3 = [0, 0, 0], swing = (rest, p, v, was, off, n, stiff, follow, snap, coil = 0, hat = this.hat) => {
      for (let k = 0; k < n; k++) {
        const o = off + k * 3, x = rest[o], y = rest[o + 1], z = rest[o + 2], j = k * 3;
        W[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (snap || !k) { p[o] = W[j]; p[o + 1] = W[j + 1]; p[o + 2] = W[j + 2]; v[o] = v[o + 1] = v[o + 2] = 0; }
      }
      for (let j = 0; j < n * 3; j++) { U[j] = snap || dt <= 0 ? 0 : clamp((W[j] - was[off + j]) / dt, -5, 5) * 0.55; was[off + j] = W[j]; }
      if (snap) return;
      for (let u = 0; u < sub; u++) for (let k = 1; k < n; k++) {
        const o = off + k * 3, a = o - 3, j = k * 3, t = k / (n - 1), px = p[o], py = p[o + 1], pz = p[o + 2];
        const dx = W[j] - W[j - 3], dy = W[j + 1] - W[j - 2], dz = W[j + 2] - W[j - 1], f = follow * Math.min(1, t * 3);
        const K = Math.min(1500, (900 * (1 - t) * (1 - t) + 135) * stiff), c = (1.05 - 0.3 * coil) * Math.sqrt(K * (1 - f)), cr = 9 * f;
        let ax = (lerp(W[j], p[a] + dx, f) - px) * K - (v[o] - U[j]) * c + (v[a] - v[o]) * cr;
        let ay = (lerp(W[j + 1], p[a + 1] + dy, f) - py) * K - (v[o + 1] - U[j + 1]) * c + (v[a + 1] - v[o + 1]) * cr;
        let az = (lerp(W[j + 2], p[a + 2] + dz, f) - pz) * K - (v[o + 2] - U[j + 2]) * c + (v[a + 2] - v[o + 2]) * cr;
        if (wind) {
          const gx = px - wind.x, gy = py - wind.y, gz = pz - wind.z, g = Math.exp(-(gx * gx + gy * gy + gz * gz) / (wind.r * wind.r)) * Math.min(1, t * 1.6);
          if (g > 0.01) {
            const w = g * (0.65 + 0.5 * Math.sin(wind.t * 23 + off * 0.13 + t * 5)), pl = (wind.pull || 0) * g, dr = (wind.drag || 0) * g;
            ax += wind.dx * w - gx * pl + (wind.vx - v[o]) * dr; ay += wind.dy * w - gy * pl + (wind.vy - v[o + 1]) * dr; az += wind.dz * w - gz * pl + (wind.vz - v[o + 2]) * dr;
          }
        }
        let x = px + (v[o] + ax * h) * h, y = py + (v[o + 1] + ay * h) * h, z = pz + (v[o + 2] + az * h) * h;
        // straight hair does not stretch, ringlets do a bit
        const sx = x - p[a], sy = y - p[a + 1], sz = z - p[a + 2], l = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1e-6, m = Math.sqrt(dx * dx + dy * dy + dz * dz) / l * clamp(l / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-12), 1 - 0.25 * coil, 1 + 0.3 * coil);
        x = p[a] + sx * m; y = p[a + 1] + sy * m; z = p[a + 2] + sz * m;
        if (k > 1) {   // nor does it swing through the head or shoulders
          let X = q[0] * x + q[4] * y + q[8] * z + q[12], Y = q[1] * x + q[5] * y + q[9] * z + q[13], Z = q[2] * x + q[6] * y + q[10] * z + q[14], hit = false;
          const r = Math.sqrt(X * X / (HR[0] * HR[0]) + Y * Y / (HR[1] * HR[1]) + Z * Z / (HR[2] * HR[2])); if (r < 1) { X /= r; Y /= r; Z /= r; hit = true; }
          const B = Y + 1.85, bd = Math.sqrt(X * X + B * B + Z * Z); if (bd < 1.1) { const g = 1.1 / bd; X *= g; Z *= g; Y = B * g - 1.85; hit = true; }
          if (hat) { H3[0] = X; H3[1] = Y; H3[2] = Z; if (this.tuck(H3, 0) >= 0) { X = H3[0]; Y = H3[1]; Z = H3[2]; hit = true; } }
          if (hit) { x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; }
        }
        v[o] = clamp((x - px) / h, -14, 14); v[o + 1] = clamp((y - py) / h, -14, 14); v[o + 2] = clamp((z - pz) / h, -14, 14); p[o] = x; p[o + 1] = y; p[o + 2] = z;
        energy = Math.max(energy, Math.abs(v[o]) + Math.abs(v[o + 1]) + Math.abs(v[o + 2]));
      }
    };
    for (let i = 0; i < N; i++) {   // short or gelled hair is stiff, long hair floppy; no two locks quite alike
      const inB = this.braidOf[i] >= 0, firm = (0.95 + this.jit[i] * 0.1) * (1 + 0.9 * clamp(0.9 - this.len[i]) + this.lift[i] * 1.6 + (inB ? 3 : 0));
      swing(rest, p, v, this.was, i * P * 3, P, firm, inB ? 0 : 0.74 - this.lift[i] * 0.3 - this.curlOf(i) * 0.36, snap, this.curlOf(i));
    }
    for (const b of this.braids) {
      const n = b.at; b.nw = [e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]];
      { const r = b.base; b.root = [0, 1, 2].map(k => e[k] * r[0] + e[4 + k] * r[1] + e[8 + k] * r[2] + e[12 + k]); }
      swing(b.rest, b.p, b.v, b.was, 0, BP, b.bun ? 9 : 1.1, b.bun ? 0 : 0.8, snap || b.fresh, 0, b.bun ? null : this.hat); b.fresh = false; this.drawBraid(b); b.dirty = false;
    }
    this.draw(e);
    this.dirty.fill(0);
    this.awake = energy > 0.05 ? 1 : this.awake - dt * 4;
    this.follow(dt);
  }
  draw(e) {
    const g = this.geo, pos = g.attributes.position.array, nor = g.attributes.normal.array, col = g.attributes.color.array, { p, N, n, len, tex } = this, tp = tex.pos.image.data, tn = tex.nor.image.data, tc = tex.col.image.data, tq = tex.curl.image.data;
    let curls = 0;
    for (let i = 0; i < N; i++) {
      const inB = this.braidOf[i] >= 0, cu = this.curlOf(i), j = cu > 0.05 ? this.lead[i] * 3 : i * 3, x = n[j], y = n[j + 1], z = n[j + 2];
      curls += cu; tq[i * 4] = cu; tq[i * 4 + 1] = this.phase[i]; tq[i * 4 + 2] = this.hand[i]; tq[i * 4 + 3] = (this.jit[i] - 0.5) * 2.1;
      const wide = (0.078 + this.fluff[i] * 0.085 + this.swirl[i] * 0.05) * (1 - this.wet[i] * 0.3) * (inB ? 0.8 : 1);
      const base = wide * 0.72 * clamp((len[i] - 0.05) / 0.45, 0.12, 1) * (1 - this.lift[i] * 0.45) * (1 - cu * 0.45);   // the core that fills in behind the strands
      sweep(pos, nor, i * P * RAD, p, i * P * 3, P, k => { const t = k / SEG; return base * (k === SEG ? 0.02 : (0.82 + 0.3 * Math.sin(t * 2.6)) * (1 - (inB ? 0.2 : 0.9) * t * t)); }, RAD,
        e[0] * z - e[8] * x + 0.01, e[1] * z - e[9] * x + y * 0.1, e[2] * z - e[10] * x);
      for (let k = 0; k < P; k++) { const q = (i * P + k) * 4, a = (i * P + k) * 3, b = (i * P + k) * RAD * 3; tp[q] = p[a]; tp[q + 1] = p[a + 1]; tp[q + 2] = p[a + 2]; tp[q + 3] = wide; tn[q] = nor[b]; tn[q + 1] = nor[b + 1]; tn[q + 2] = nor[b + 2]; tn[q + 3] = len[i]; }
      if (this.dirty[i] || this.colorDirty) {
        const tint = 0.95 + this.jit[i] * 0.1;
        for (let k = 0; k < P; k++) {
          const s = k / SEG * len[i], ao = 0.66 + 0.34 * Math.min(1, s / 0.4 + (inB || len[i] < 0.4 ? 0.6 : 0)), t = k / SEG;
          const gl = 1 + this.shine[i] * 0.4 * Math.exp(-(((t - 0.4) / 0.13) ** 2)), m = tint * ao * gl;
          const o3 = k * 3, r = this.shade(i, o3) * m, gr = this.shade(i, o3 + 1) * m, b = this.shade(i, o3 + 2) * m;
          const q = (i * P + k) * 4; tc[q] = r; tc[q + 1] = gr; tc[q + 2] = b; tc[q + 3] = this.shine[i];
          for (let j = 0; j < RAD; j++) { const o = ((i * P + k) * RAD + j) * 3; col[o] = r * 0.72; col[o + 1] = gr * 0.72; col[o + 2] = b * 0.72; }
        }
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true;
    tex.pos.needsUpdate = tex.nor.needsUpdate = tex.col.needsUpdate = tex.curl.needsUpdate = true;
    if (curls / N > 0.15 !== !!this.curly) { this.curly = curls / N > 0.15; this.setDetail(BHS.hairDetail); }
    this.fromHead.value.copy(this.lastM).scale(V1.set(...HR)); this.toHead.value.copy(this.fromHead.value).invert();
    if (this.colorDirty) {
      const a = this.cap.geometry.attributes.color;
      for (let i = 0; i < a.count; i++) { const s = this.capNear[i]; a.setXYZ(i, this.shade(s, 0) * 0.7, this.shade(s, 1) * 0.7, this.shade(s, 2) * 0.7); }
      a.needsUpdate = true; this.colorDirty = false;
    }
  }
  // Clips, bows and glitter ride on hair points.
  anchor(a, out) { const src = a.b ? this.braidById(a.b) : null, arr = src ? src.p : this.p, o = src ? a.k * 3 : (a.i * P + a.k) * 3; return out.set(arr[o], arr[o + 1], arr[o + 2]); }
  follow() {
    const t = performance.now() / 1000, c = V2.setFromMatrixPosition(this.lastM);
    for (const a of this.acc) {
      this.anchor(a, V1); V3.copy(V1).sub(c); V3.y -= a.type === 'crown' ? -9 : 0; V3.normalize();
      a.mesh.position.copy(V1).addScaledVector(V3, a.type === 'crown' ? 0.02 : 0.1);
      M4.lookAt(V3, ZERO, UP); a.mesh.quaternion.setFromRotationMatrix(M4);
      if (a.type === 'crown') a.mesh.quaternion.identity();
      a.mesh.visible = !this.underHat(V1);
      if (a.mesh.userData.tick) a.mesh.userData.tick(t + a.k);
    }
    const n = this.glit.length; this.gm.count = n;
    for (let j = 0; j < n; j++) {
      const q = this.glit[j]; this.anchor(q, V1); V3.copy(V1).sub(c).normalize();
      const s = this.underHat(V1) ? 0 : 0.45 + 0.85 * Math.abs(Math.sin(t * 2.4 + j * 1.7)); V1.addScaledVector(V3, 0.09);
      M4.makeScale(s, s, s); M4.setPosition(V1); this.gm.setMatrixAt(j, M4);
    }
    if (n) this.gm.instanceMatrix.needsUpdate = true;
  }
  addGlitter(i, k) {
    if (this.glit.length >= 420) this.glit.shift();
    this.glit.push({ i, k }); this.recolorGlitter();
  }
  recolorGlitter() { this.glit.forEach((q, j) => this.gm.setColorAt(j, C1.setHSL((q.i * 0.137) % 1, 1, 0.78))); if (this.gm.instanceColor) this.gm.instanceColor.needsUpdate = true; }
  addAcc(type, color, at) {
    if (this.acc.length >= 40) return false;
    const mesh = BHS.makeAccessory(type, color); this.group.add(mesh);
    this.acc.push({ type, color, mesh, ...at }); this.follow(); return true;
  }

  /* ---------- picking: which locks are under the brush on screen ---------- */
  pick(cam, mx, my, W, H, R, depth = 0.4) {
    M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const m = M4.elements, f = cam.projectionMatrix.elements[5] * H / 2;
    M5.copy(this.lastM).invert(); const q = M5.elements;
    const toLocal = (x, y, z) => [(q[0] * x + q[4] * y + q[8] * z + q[12]) / HR[0], (q[1] * x + q[5] * y + q[9] * z + q[13]) / HR[1], (q[2] * x + q[6] * y + q[10] * z + q[14]) / HR[2]];
    const c = toLocal(cam.position.x, cam.position.y, cam.position.z), cc = c[0] * c[0] + c[1] * c[1] + c[2] * c[2] - 0.93;
    const hidden = (x, y, z) => { const l = toLocal(x, y, z), dx = l[0] - c[0], dy = l[1] - c[1], dz = l[2] - c[2], a = dx * dx + dy * dy + dz * dz, b = c[0] * dx + c[1] * dy + c[2] * dz, D = b * b - a * cc; if (D <= 0) return false; const t = (-b - Math.sqrt(D)) / a; return t > 0 && t < 0.985; };
    let min = 1e9, near = null; const cand = [];
    const test = (arr, o, i, k, b) => {
      const x = arr[o], y = arr[o + 1], z = arr[o + 2], w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 0.1) return;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W - mx, sy = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * H - my, r = f / w * R, d = sx * sx + sy * sy;
      if (d > r * r || hidden(x, y, z)) return;
      cand.push({ i, k, b, w, d }); if (w < min) min = w;
    };
    for (let i = 0; i < this.N; i++) for (let k = 0; k < P; k++) test(this.p, (i * P + k) * 3, i, k, null);
    for (const b of this.braids) for (let k = 1; k < BP; k++) test(b.p, k * 3, -1, k, b);
    const locks = new Map(), braids = new Map(); let bd = 1e9;
    for (const h of cand) if (h.w < min + depth) {
      if (h.d + (h.w - min) * 400 < bd) { bd = h.d + (h.w - min) * 400; near = h; }
      const M = h.b ? braids : locks, key = h.b || h.i, l = M.get(key); if (l) l.push(h.k); else M.set(key, [h.k]);
    }
    return { locks, braids, near, any: cand.length > 0 };
  }

  /* ---------- edits ---------- */
  // Change a lock's length, keeping paint where it was.
  resize(i, L) {
    const old = this.len[i], c = this.col, o = i * P * 3; if (Math.abs(L - old) < 1e-4) return;
    const src = c.slice(o, o + P * 3);
    for (let k = 0; k < P; k++) { const f = Math.min(SEG, k * L / old), a = Math.min(SEG - 1, f | 0), t = f - a; for (let e = 0; e < 3; e++) c[o + k * 3 + e] = lerp(src[a * 3 + e], src[a * 3 + 3 + e], t); }
    // the part that is left stays where it was, then springs
    for (const arr of [this.p, this.v]) { const q = arr.slice(o, o + P * 3); for (let k = 0; k < P; k++) { const f = Math.min(SEG, k * L / old), a = Math.min(SEG - 1, f | 0), t = f - a; for (let e = 0; e < 3; e++) arr[o + k * 3 + e] = lerp(q[a * 3 + e], q[a * 3 + 3 + e], t); } }
    this.len[i] = L; this.touch(i);
  }
  kick(i, x, y, z) { for (let k = 2; k < P; k++) { const o = (i * P + k) * 3, t = k / SEG; this.v[o] += x * t; this.v[o + 1] += y * t; this.v[o + 2] += z * t; } this.awake = 1; }
  resizeBraid(b, L) { const f = L / b.len, wl = b.woven * b.len; for (const i of b.mem) this.resize(i, this.len[i] * f); b.len = L; b.woven = Math.min(0.9, wl / L); b.dirty = true; this.awake = 1; }

  save() {
    const s = {}; for (const a of [...ATTRS, 'comb', 'col', 'braidOf']) s[a] = this[a].slice();
    s.braids = this.braids.map(b => ({ id: b.id, mem: b.mem.slice(), n: b.n, len: b.len, woven: b.woven, tie: b.tie, bun: b.bun }));
    s.acc = this.acc.map(({ mesh, ...a }) => a); s.glit = this.glit.slice();
    s.wear = {}; for (const k in this.wear) { const w = this.wear[k]; s.wear[k] = w && { type: w.type, color: w.color, size: w.size, turn: w.turn }; } return s;
  }
  load(s) {
    for (const b of this.braids) { this.group.remove(b.mesh, b.tieMesh); b.mesh.geometry.dispose(); }
    for (const a of this.acc) this.group.remove(a.mesh);
    for (const a of [...ATTRS, 'comb', 'col', 'braidOf']) this[a].set(s[a]);
    this.braids = []; for (const k in s.wear) this.setWear(k, s.wear[k]);
    this.braids = s.braids.map(b => { const q = { ...b, mem: b.mem.slice() }; this.initBraid(q); return q; });
    this.acc = s.acc.map(a => { const mesh = BHS.makeAccessory(a.type, a.color); this.group.add(mesh); return { ...a, mesh }; });
    this.glit = s.glit.slice(); this.recolorGlitter(); this.touchAll();
  }
  dispose() { this.scene.remove(this.group); this.geo.dispose(); this.gm.dispose(); this.fine.geometry.dispose(); this.fine.material.dispose(); Object.values(this.tex).forEach(t => t.dispose()); this.braids.forEach(b => b.mesh.geometry.dispose()); this.cap.geometry.dispose(); this.cap.removeFromParent(); this.worn.removeFromParent(); }
}
const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), C1 = new THREE.Color();
BHS.hairDetail = { share: 1, coarse: false };
Object.assign(BHS, { Hair, SEG, P, BP, HR, clamp, lerp, sweep, tubeIndex, tubeGeometry });
}
