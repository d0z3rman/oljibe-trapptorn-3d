import * as THREE from 'three';
import { OrbitControls } from './addons/OrbitControls.js';

// Koordinater: x = öster längs norra fasaden (0 = husets NV-hörn), y = höjd, z = norrut (väggen i z = 0, huset ligger i z < 0).
// Hela scenen ligger i gruppen `world` som speglas i x så att kameran från norr ser väst till höger (som i verkligheten).
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
{
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4f86c6'); gr.addColorStop(0.55, '#a9cdee'); gr.addColorStop(1, '#e6eef4');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog(0xcfe0ee, 120, 520);
{ // miljökarta (himmel + mark) så att metall blir ljus
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#5b8fcb'); gr.addColorStop(0.45, '#bcd6ee'); gr.addColorStop(0.5, '#e8eef2'); gr.addColorStop(0.52, '#7d9a5a'); gr.addColorStop(1, '#5f7a42');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.02).texture; scene.environmentIntensity = 0.9;
}
const world = new THREE.Group(); world.scale.x = -1; scene.add(world);   // spegling (x = öster)
const labelGroup = new THREE.Group(); scene.add(labelGroup);               // etiketter (ej speglade)

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 1200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 0.8; controls.maxDistance = 170;

// ---------- ljus ----------
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x6b7b4a, 0.9));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.7);
sun.position.set(-4 + 12, 20, 26);          // värld (speglad x): sol från NV, högt
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 220 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.target.position.set(-3, 3, 1); scene.add(sun, sun.target);

// ---------- hjälpare ----------
function noiseTex(base, speck, n, size = 512, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size);
  let s = 12345; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { g.fillStyle = speck[Math.floor(r() * speck.length)]; g.fillRect(r() * size, r() * size, 1 + r() * 2.5, 1 + r() * 2.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
function box(w, h, d, m, x, y, z, parent = world, cast = true, recv = true) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z); me.castShadow = cast; me.receiveShadow = recv; parent.add(me); return me;
}
const UP = new THREE.Vector3(0, 1, 0);
function tube(a, b, r, m, parent = world, seg = 10) {
  a = new THREE.Vector3(...a); b = new THREE.Vector3(...b);
  const d = b.clone().sub(a), L = d.length();
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m);
  me.position.copy(a).add(b).multiplyScalar(0.5);
  me.quaternion.setFromUnitVectors(UP, d.normalize());
  me.castShadow = true; me.receiveShadow = true; parent.add(me); return me;
}

// ---------- konstanter (Rev C) ----------
const L = 54.9, W = 30.6;                     // hus: längd (x) × bredd (z)
const A = THREE.MathUtils.degToRad(20), TA = Math.tan(A), CA = Math.cos(A), SA = Math.sin(A);
const OV = 0.50, HRO = 0.66, HRW = 0.15;      // takutstick, ytterkant ränna, rännans bredd
const BOT = 5.99, TOPE = 6.31;                // UK takkant, takyta vid kant
const WALL_H = BOT + OV * TA - 0.02;          // väggens överkant (≈ underkant tak vid vägg)
const NOCK_TOP = TOPE + (OV + W / 2) * TA;
const GAP = 1.15, KON = 0.39, DECK = GAP - KON;   // innerspira 1,15 · konsol 0,39 · däckkant 0,76
// tornet T1: spircentrum
const U0 = 1.065, U1 = U0 + 3.07, Z0 = GAP, Z1 = GAP + 1.40;
const rS = 0.024;
const LV = [2.0, 4.0, 6.0], TOP = 7.0;

// ---------- mark ----------
const grassTex = noiseTex('#5f8f3a', ['#4f7d2e', '#6fa044', '#58872f', '#7aae4e'], 9000, 512, [300, 300]);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
const gravelM = new THREE.MeshStandardMaterial({ map: noiseTex('#8d8a85', ['#6e6b66', '#aaa7a1', '#7b7873', '#c0bdb6', '#5c5a56'], 14000, 512, [30, 2]), roughness: 1 });
box(L + 14, 0.05, 3.6, gravelM, L / 2 - 0.5, 0.025, 1.8, world, false, true);                 // grusyta längs norra fasaden
box(L + 14, 0.05, 3.6, gravelM, L / 2 - 0.5, 0.025, -W - 1.8, world, false, true);              // grusyta längs södra fasaden
box(3.6, 0.05, W + 7.2, gravelM, -3.5 - 1.8, 0.025, -W / 2, world, false, true);               // väster om annexet
box(3.6, 0.05, W + 7.2, gravelM, L + 1.8, 0.025, -W / 2, world, false, true);                 // öster om gaveln
// ---------- hus ----------
const house = new THREE.Group(); world.add(house);
const stucco = new THREE.MeshStandardMaterial({ map: noiseTex('#e8e4db', ['#ddd9cf', '#f0ece4', '#e2dfd5'], 12000, 512, [14, 2]), roughness: 0.95 });
const stuccoFlat = mat(0xe6e2d9, { roughness: 0.95 });
const trimM = mat(0xf2f0ea, { roughness: 0.7 });
const darkM = mat(0x3d4247, { roughness: 0.5, metalness: 0.5 });
const jointM = mat(0xc9c5bb, { roughness: 1 });
const roofTex = (() => {                         // profilerad plåt: ribbor längs fallet (v-led)
  const c = document.createElement('canvas'); c.width = 256; c.height = 8; const g = c.getContext('2d');
  g.fillStyle = '#b9bdc0'; g.fillRect(0, 0, 256, 8);
  for (let i = 0; i < 4; i++) { g.fillStyle = '#d5d8da'; g.fillRect(i * 64 + 4, 0, 10, 8); g.fillStyle = '#9ea3a6'; g.fillRect(i * 64 + 20, 0, 6, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((L + 1) / 1.0, 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})();
const roofM = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.55, metalness: 0.35 });
const roofSideM = mat(0x8e9396, { roughness: 0.6, metalness: 0.4 });
const faceMats = [roofSideM, roofSideM, roofM, roofSideM, roofSideM, roofSideM];   // BoxGeometry: +y = ovansida (index 2)

// väggar
box(L, WALL_H, 0.3, stucco, L / 2, WALL_H / 2, -0.15, house);                 // norra långsidan
box(L, WALL_H, 0.3, stuccoFlat, L / 2, WALL_H / 2, -W + 0.15, house);         // södra långsidan (portar 1–9)
function gable(x0) {                                                          // gavel: trekantsprofil, tjocklek 0,3
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.lineTo(-W, 0); sh.lineTo(-W, WALL_H); sh.lineTo(-W / 2, WALL_H + (W / 2) * TA); sh.lineTo(0, WALL_H); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); g.rotateY(-Math.PI / 2);
  const me = new THREE.Mesh(g, stuccoFlat); me.position.set(x0 + 0.3, 0, 0); me.castShadow = me.receiveShadow = true; house.add(me);
}
gable(0); gable(L - 0.3);
const sockelM = mat(0xb7b3aa, { roughness: 1 });
const zSide = (side, z) => side === 'N' ? z : -W - z;          // z-läge utåt från fasaden (side N/S)
const GXn = n => 0.45 + 6.0 * (n - 1);                          // rutnät 1–10
const STPR = { N: [1, 3, 5, 6, 8, 10], S: [3, 5, 6, 8, 10] };   // stuprör (rutnät) ur fasad C / A
const PORTS = Array.from({ length: 9 }, (_, k) => GXn(k + 1) + 3.0);   // portar 1–9 mitt i fack, S-fasaden, öppning 4,1 m
const PORT_W = 4.1, PORT_H = 4.3;
const portM = mat(0x56707e, { roughness: 0.5, metalness: 0.4 });
for (const side of ['N', 'S']) {
  box(L, 0.4, 0.34, sockelM, L / 2, 0.2, zSide(side, 0.0), house);       // sockel
  for (let i = 0; i <= 9; i++) box(0.03, WALL_H - 0.4, 0.02, jointM, GXn(1) + i * 6.0, 0.4 + (WALL_H - 0.4) / 2, zSide(side, 0.005), house, false, true);   // fasadfogar (rutnät)
  // takfotsplåt (fascia) mörk
  box(L + 0.8, TOPE - BOT, 0.03, darkM, L / 2, (TOPE + BOT) / 2, zSide(side, OV - 0.01), house);
  // hängränna: bredd ca 0,15, ytterkant 0,66 m från vägg
  const ln = L + 0.8, xc = L / 2, zi = HRO - HRW, y0 = 5.84, zg = zSide(side, (zi + HRO) / 2);
  box(ln, 0.012, HRW, darkM, xc, y0, zg, house);                                               // botten
  box(ln, 0.19, 0.012, darkM, xc, y0 + 0.095, zSide(side, HRO - 0.006), house);                // ytterkant
  box(ln, 0.15, 0.012, darkM, xc, y0 + 0.075, zSide(side, zi + 0.006), house);                 // innerkant
  for (let x = 0.6; x < L; x += 1.8) box(0.02, 0.012, 0.19, darkM, x, y0 - 0.012, zg, house);  // rännkrokar
  for (const n of STPR[side]) {                                                                // stuprör
    const x = GXn(n), r = 0.055;
    tube([x, y0 - 0.01, zg], [x, 5.1, zg], r, darkM, house);
    tube([x, 5.1, zg], [x, 4.75, zSide(side, 0.1)], r, darkM, house);
    tube([x, 4.75, zSide(side, 0.1)], [x, 0.25, zSide(side, 0.1)], r, darkM, house);
    tube([x, 0.25, zSide(side, 0.1)], [x, 0.12, zSide(side, 0.2)], r, darkM, house);
    for (const y of [1.5, 3.0, 4.4]) box(0.07, 0.04, 0.05, darkM, x, y, zSide(side, 0.06), house);
  }
}
// gångdörr i norra fasaden (läge antaget, ca mitt på) + portar 1–9 i södra
function doorAt(u, w, h, side, m) {
  box(w + 0.2, h + 0.1, 0.06, trimM, u, (h + 0.1) / 2, zSide(side, 0.0), house);
  box(w, h, 0.08, m, u, h / 2, zSide(side, 0.01), house);
}
doorAt(27.5, 1.0, 2.1, 'N', mat(0x4a5a63, { roughness: 0.4, metalness: 0.5 }));
PORTS.forEach((u, i) => {
  doorAt(u, PORT_W, PORT_H, 'S', portM);
  for (let k = 1; k < 8; k++) box(0.02, PORT_H - 0.1, 0.02, darkM, u - PORT_W / 2 + k * PORT_W / 8, PORT_H / 2, zSide('S', 0.065), house, false, false);   // portblad (lameller)
});
// FÖ (fästöglor på taket) – lägen ur takplan del 1/2: (x, y i plan; y = W − z-avstånd)
const FO = [['FÖ NV', GXn(1) + 1.14, 'N', 1.3], ['FÖ NÖ', GXn(10) - 1.75, 'N', 1.55], ['FÖ SV', GXn(1) + 1.4, 'S', 1.5], ['FÖ SÖ', GXn(10) - 1.7, 'S', 1.5]];
for (const [nm, x, side, d] of FO) {
  const z = zSide(side, -d), sg = side === 'N' ? 1 : -1, y = TOPE + (OV + d) * TA;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = A * sg; house.add(g);
  const sm = mat(0xc7cacc, { metalness: 0.9, roughness: 0.3 });
  box(0.12, 0.02, 0.12, sm, 0, 0.01, 0, g);
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), sm); t.position.y = 0.09; t.castShadow = true; g.add(t);
  tube([0, 0.02, 0], [0, 0.04, 0], 0.016, sm, g);
}

// tak
function roofSlab(sign) {                       // sign +1 = norra fallet, −1 = södra
  const run = OV + W / 2, len = run / CA + 0.15;
  const m = new THREE.Mesh(new THREE.BoxGeometry(L + 0.8, 0.32, len), faceMats);
  const zc = sign > 0 ? (OV - (len / 2 - 0.0) * CA) + 0.0 : 0;
  // ovansidans kant (z=OV, y=TOPE) → uppåt längs fallet
  const dirz = -sign * CA, diry = SA;
  const startZ = sign > 0 ? OV : -W - OV, startY = TOPE;
  const nz = sign * SA, ny = CA;                 // normal uppåt
  m.position.set(L / 2, startY + diry * (len / 2) - ny * 0.16, startZ + dirz * (len / 2) * (sign > 0 ? 1 : 1) - nz * 0.16);
  m.rotation.x = sign > 0 ? A : -A;          // lutning
  m.castShadow = m.receiveShadow = true; house.add(m);
}
roofSlab(1); roofSlab(-1);
box(L + 0.8, 0.12, 0.5, mat(0x8f9498, { metalness: 0.5, roughness: 0.5 }), L / 2, NOCK_TOP + 0.02, -W / 2, house);   // nockplåt

// annexet vid västgaveln (lägre byggnadsdel, schematiskt)
const annex = new THREE.Group(); house.add(annex);
{
  const AH = 4.1, AD = 14.4, AW = 3.5;
  box(AW, AH, AD, stuccoFlat, -AW / 2, AH / 2, -AD / 2, annex);
  box(AW + 0.2, 0.18, AD + 0.2, mat(0x45494c, { roughness: 0.8 }), -AW / 2 - 0.02, AH + 0.05, -AD / 2 + 0.0, annex);
  box(AW + 0.3, 0.3, 0.12, darkM, -AW / 2, AH - 0.1, 0.06, annex);
}
// ---------- träd ----------
{
  const trunk = mat(0x6b5a48), leaf = new THREE.MeshStandardMaterial({ color: 0x4d7a35, roughness: 1 });
  for (const [x, z, h] of [[-22, 22, 7], [30, 50, 8], [70, 24, 7], [-14, 40, 9], [10, 58, 6], [80, -40, 8], [-30, -50, 7], [40, -60, 9]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, h * 0.5, 8), trunk); t.position.set(x, h * 0.25, z); t.castShadow = true; world.add(t);
    const l = new THREE.Mesh(new THREE.SphereGeometry(h * 0.33, 14, 12), leaf); l.position.set(x, h * 0.65, z); l.castShadow = true; world.add(l);
  }
}

// ---------- trapptorn T1 (MonZon Modular 3,07 × 1,40) ----------
const tower = new THREE.Group();   // prototyp (lokal), bakas och instansieras för T1–T3
const STD = mat(0xb9bec3, { roughness: 0.35, metalness: 0.9 });
const LED = mat(0xd9651b, { roughness: 0.5, metalness: 0.4 });
const LEDD = mat(0x8a3d0f, { roughness: 0.5, metalness: 0.5 });
const DIAG = mat(0x8e949a, { roughness: 0.5, metalness: 0.7 });
const PLANK = mat(0xc9ced3, { roughness: 0.45, metalness: 0.5 });
const PLANKD = mat(0x9ba1a7, { roughness: 0.5, metalness: 0.7 });
const KONM = mat(0xe08a1e, { roughness: 0.45, metalness: 0.5 });      // konsoler markeras
const KPLANK = mat(0xf0b04a, { roughness: 0.45, metalness: 0.5 });
const ALU = mat(0xe3e6e8, { roughness: 0.35, metalness: 0.85 });
const TOE = mat(0xb08a4a, { roughness: 0.8 });
const ROSE = mat(0xc4501a, { roughness: 0.5, metalness: 0.5 });
const HOLE = mat(0x222222, { roughness: 0.9 });
const SOLE = mat(0xa57c4b, { roughness: 0.9 });
const xs = [U0, U1], zs = [Z0, Z1];
const XL = U0 - rS, XR = U1 + rS, ZF = Z0 - rS, ZB = Z1 + rS;
const mid = (XL + XR) / 2;

for (const x of xs) for (const z of zs) {
  tower.add(box(0.80, 0.05, 0.26, SOLE, x + (x < mid ? 0.28 : -0.28), 0.025, z, tower));
  box(0.15, 0.012, 0.15, DIAG, x, 0.056, z, tower);
  tube([x, 0.06, z], [x, 0.42, z], 0.016, STD, tower);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), DIAG); nut.position.set(x, 0.2, z); nut.castShadow = true; tower.add(nut);
  tube([x, 0.38, z], [x, 0.82, z], 0.0295, STD, tower);
  tube([x, 0.78, z], [x, TOP, z], rS, STD, tower);
  for (const y of [2.0, 4.0, 6.0]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.1, 12), STD); sl.position.set(x, y + 0.02, z); sl.castShadow = true; tower.add(sl); }
}
function rosette(x, y, z) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.01, 18), ROSE); ring.position.set(x, y, z); ring.castShadow = true; tower.add(ring);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), HOLE); h.position.set(x + Math.cos(a) * 0.045, y, z + Math.sin(a) * 0.045); tower.add(h); }
}
for (const x of xs) for (const z of zs) for (let y = 0.5; y <= TOP - 0.5; y += 0.5) rosette(x, y, z);
function ledger(a, b, m = LED, g = tower) {
  tube(a, b, 0.0205, m, g);
  for (const p of [a, b]) box(0.06, 0.075, 0.06, LEDD, p[0], p[1], p[2], g);
}
function ledAt(y, wallOpen = false) {
  ledger([xs[0] + 0.06, y, zs[1]], [xs[1] - 0.06, y, zs[1]]);
  if (!wallOpen) ledger([xs[0] + 0.06, y, zs[0]], [xs[1] - 0.06, y, zs[0]]);
  for (const x of xs) ledger([x, y, zs[0] + 0.06], [x, y, zs[1] - 0.06]);
}
[0.5, ...LV].forEach(y => ledAt(y));
ledAt(LV[0] + 0.5); ledAt(LV[0] + 1.0); ledAt(LV[1] + 0.5); ledAt(LV[1] + 1.0);
ledAt(LV[2] + 0.5, true); ledAt(LV[2] + 1.0, true);                 // toppen: väggsidan avgränsas av innerräcket på konsolen
function diag(p, q) { tube(p, q, 0.012, DIAG, tower); for (const c of [p, q]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), DIAG); s.position.set(...c); tower.add(s); } }
diag([xs[0], 0.5, zs[1]], [xs[1], 2.5, zs[1]]); diag([xs[1], 2.5, zs[1]], [xs[0], 4.5, zs[1]]); diag([xs[0], 4.5, zs[1]], [xs[1], 6.5, zs[1]]);
diag([xs[1], 0.5, zs[0]], [xs[0], 2.5, zs[0]]); diag([xs[0], 2.5, zs[0]], [xs[1], 4.5, zs[0]]);
diag([xs[0], 0.5, zs[1]], [xs[0], 2.5, zs[0]]); diag([xs[0], 2.5, zs[1]], [xs[0], 4.5, zs[0]]); diag([xs[0], 4.5, zs[1]], [xs[0], 6.5, zs[0]]);
diag([xs[1], 0.5, zs[0]], [xs[1], 2.5, zs[1]]); diag([xs[1], 2.5, zs[0]], [xs[1], 4.5, zs[1]]); diag([xs[1], 4.5, zs[0]], [xs[1], 6.5, zs[1]]);

// golv
const LW = 0.61;
const wallLane = [ZF + 0.02, ZF + 0.02 + 0.73], stairLane = [ZB - 0.02 - LW, ZB - 0.02];
function planks(xa, xb, za, zb, y, n, m = PLANK) {
  n = n || Math.max(1, Math.round((zb - za) / 0.32)); const w = (zb - za) / n;
  for (let i = 0; i < n; i++) {
    const zc = za + w * (i + 0.5), Ln = xb - xa - 0.01;
    box(Ln, 0.045, w - 0.012, m, (xa + xb) / 2, y - 0.0225, zc, tower);
    box(Ln, 0.012, 0.03, PLANKD, (xa + xb) / 2, y + 0.002, zc, tower);
    for (const ex of [xa, xb]) box(0.06, 0.05, w - 0.02, PLANKD, ex + (ex === xa ? 0.03 : -0.03), y - 0.05, zc, tower);
  }
}
function toeX(xa, xb, z, y, g = tower) { box(xb - xa, 0.15, 0.025, TOE, (xa + xb) / 2, y + 0.075, z, g); }
function toeZ(za, zb, x, y, g = tower) { box(0.025, 0.15, zb - za, TOE, x, y + 0.075, (za + zb) / 2, g); }
const S0 = XL + 0.45, S1 = XR - 0.50;
for (const d of LV) planks(XL + 0.03, XR - 0.03, wallLane[0], wallLane[1], d);
for (const d of [LV[0], LV[1]]) { toeX(XL, XR, ZF + 0.02, d); }
planks(XR - 0.50, XR - 0.03, stairLane[0], stairLane[1], LV[0]); planks(XL + 0.03, XL + 0.48, stairLane[0], stairLane[1], LV[0]);
planks(XR - 0.50, XR - 0.03, stairLane[0], stairLane[1], LV[1]); planks(XL + 0.03, XL + 0.48, stairLane[0], stairLane[1], LV[1]);
planks(XR - 0.50, XR - 0.03, stairLane[0], stairLane[1], LV[2]);
for (const d of LV) { toeZ(ZF + 0.02, ZB, XL + 0.01, d); toeZ(ZF + 0.02, ZB, XR - 0.01, d); toeX(XL, XR, ZB - 0.01, d); }

// ---- U-konsol 0,39 (206.039) + U-Plank 19 (319.307) på topplan +6,0 ----
const konsol = new THREE.Group(); tower.add(konsol);
for (const x of xs) {
  // konsolen hakar på innerspiran vid +6,0 och sticker 0,39 m mot väggen; snedstag ned till spiran
  tube([x, LV[2] - 0.04, zs[0]], [x, LV[2] - 0.04, zs[0] - KON], 0.02, KONM, konsol);
  box(0.06, 0.07, 0.06, LEDD, x, LV[2] - 0.04, zs[0] - KON, konsol);
  tube([x, LV[2] - 0.5, zs[0]], [x, LV[2] - 0.04, zs[0] - KON + 0.02], 0.011, KONM, konsol);
  box(0.07, 0.09, 0.06, KONM, x, LV[2] - 0.04, zs[0], konsol);
}
{ // 2 × U-Plank 19 (bredd 0,19 vardera, längd 3,07) – 0,76 → 1,15 m från väggen
  const za = zs[0] - KON + 0.0, w = KON / 2;
  for (let i = 0; i < 2; i++) {
    const zc = za + w * (i + 0.5);
    box(3.07 + 0.06 - 0.01, 0.045, w - 0.01, KPLANK, mid, LV[2] - 0.0225, zc, konsol);
    box(3.07, 0.012, 0.03, PLANKD, mid, LV[2] + 0.002, zc, konsol);
  }
  toeX(XL, XR, zs[0] - KON + 0.015, LV[2], konsol);
}
// innerräcke på konsolkanten (0,76 m från vägg) med grind
const inner = new THREE.Group(); tower.add(inner);
const gateG = new THREE.Group(); inner.add(gateG);
{
  const zr = zs[0] - KON + 0.04, gx0 = mid - 0.45, gx1 = mid + 0.45, yb = LV[2];
  const post = (x, g = inner) => { tube([x, yb, zr], [x, yb + 1.0, zr], 0.021, LED, g); };
  for (const x of [XL + 0.02, gx0, gx1, XR - 0.02]) post(x);
  for (const y of [0.5, 1.0]) { ledger([XL + 0.02, yb + y, zr], [gx0, yb + y, zr], LED, inner); ledger([gx1, yb + y, zr], [XR - 0.02, yb + y, zr], LED, inner); }
  toeX(XL, gx0, zr, yb, inner); toeX(gx1, XR, zr, yb, inner);
  for (const x of [XL + 0.02, XR - 0.02]) { const zz = zr; tube([x, yb + 0.5, zz], [x, yb + 0.5, zs[0]], 0.016, LED, inner); tube([x, yb + 1.0, zz], [x, yb + 1.0, zs[0]], 0.016, LED, inner); }
  // grind: självstängande, svänger inåt mot tornet (gångjärn vid gx0)
  gateG.position.set(gx0, yb, zr);
  const gw = gx1 - gx0;
  for (const y of [0.5, 1.0]) tube([0, y, 0], [gw, y, 0], 0.017, LEDD, gateG);
  for (const x of [0, gw]) tube([x, 0, 0], [x, 1.0, 0], 0.017, LEDD, gateG);
  tube([0, 0.1, 0], [gw, 0.9, 0], 0.011, LEDD, gateG);
  box(gw, 0.12, 0.02, TOE, gw / 2, 0.08, 0, gateG);
}


// trappor
const flights = [[0.0, LV[0]], [LV[0], LV[1]], [LV[1], LV[2]]];
function flight(xa, xb, ya, yb, n) {
  const rise = yb - ya, zc = (stairLane[0] + stairLane[1]) / 2;
  for (const z of [stairLane[0] + 0.02, stairLane[1] - 0.02]) {
    tube([xa, ya - 0.04, z], [xb, yb - 0.04, z], 0.03, ALU, tower);
    tube([xa, ya - 0.1, z], [xb, yb - 0.1, z], 0.012, ALU, tower);
  }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = xa + (xb - xa) * t, y = ya + rise * (i + 1) / n, dx = Math.abs(xb - xa) / n;
    box(dx + 0.02, 0.035, LW - 0.02, ALU, x, y - 0.02, zc, tower);
    for (const g of [-0.16, 0, 0.16]) box(dx * 0.7, 0.008, 0.012, PLANKD, x, y, zc + g, tower);
  }
  for (const z of [stairLane[0] + 0.01, stairLane[1] - 0.01]) {
    tube([xa, ya + 0.95, z], [xb, yb + 0.95, z], 0.02, LED, tower);
    tube([xa, ya + 0.5, z], [xb, yb + 0.5, z], 0.014, LED, tower);
    for (const t of [0.04, 0.35, 0.65, 0.96]) { const x = xa + (xb - xa) * t, y = ya + rise * t; tube([x, y - 0.02, z], [x, y + 0.95, z], 0.014, LED, tower); }
  }
}
for (const [ya, yb] of flights) flight(S0, S1, ya, yb, 12);
{ // skyddsräcke mot trapphålet
  const zm = (wallLane[1] + stairLane[0]) / 2;
  for (const Lv of LV) {
    for (const y of [Lv + 0.5, Lv + 1.0]) tube([S0, y, zm], [S1, y, zm], 0.018, LED, tower);
    tube([S0, Lv, zm], [S0, Lv + 1.0, zm], 0.015, LED, tower); tube([S1, Lv, zm], [S1, Lv + 1.0, zm], 0.015, LED, tower);
  }
}
// väggstag +4,0 / +5,5 (rör + väggfäste), under takfot/ränna
for (const ty of [4.0, 5.5]) for (const x of xs) {
  tube([x, ty, zs[0]], [x, ty, 0.015], 0.02, DIAG, tower);
  box(0.12, 0.12, 0.012, DIAG, x, ty, 0.006, tower);
  box(0.07, 0.07, 0.07, DIAG, x, ty, zs[0], tower);
}

// ---------- KLÄTTERSKYDD (OPTION): TRP 2,5 m + låsbar plywooddörr ----------
const kskydd = new THREE.Group();
const TRPM = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
const KH = 2.5;
function trpGeom(w, h) {
  const sh = new THREE.Shape(); const hh = 0.02; let x = -w / 2; sh.moveTo(x, 0);
  while (x < w / 2 - 1e-6) { for (const [d, y] of [[0.02, 0], [0.01, hh], [0.04, hh], [0.01, 0], [0.02, 0]]) { x = Math.min(x + d, w / 2); sh.lineTo(x, y); if (x >= w / 2) break; } }
  sh.lineTo(w / 2, -0.002); sh.lineTo(-w / 2, -0.002); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g;
}
function trp(w, h, x, y, z, ry) { const me = new THREE.Mesh(trpGeom(w, h), TRPM); me.position.set(x, y, z); me.rotation.y = ry; me.castShadow = me.receiveShadow = true; kskydd.add(me); return me; }
function fast(x, y, z) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8), DIAG); s.position.set(x, y, z); s.rotation.x = Math.PI / 2; kskydd.add(s); }
const xo = XL - 0.03, xr = XR + 0.03, zo = ZB + 0.03, zw = ZF - 0.03;
for (const y of [1.0, 2.0, 2.5]) {
  for (const z of zs) ledger([xs[0] + 0.06, y, z], [xs[1] - 0.06, y, z], LED, kskydd);
  for (const x of xs) { if (y < 2.5 && x === xs[0]) continue; ledger([x, y, zs[0] + 0.06], [x, y, zs[1] - 0.06], LED, kskydd); }
}
const nL = Math.ceil((XR - XL) / 1.05), wL = (XR - XL) / nL;
for (let i = 0; i < nL; i++) {
  const xc = XL + wL * (i + 0.5);
  trp(wL - 0.01, KH, xc, 0.0, zo, Math.PI);
  trp(wL - 0.01, KH, xc, 0.0, zw, 0);
  for (const y of [0.5, 1.5, 2.4]) for (const dx of [-0.3, 0.3]) { fast(xc + dx, y, zo + 0.025); fast(xc + dx, y, zw - 0.025); }
}
trp(ZB - ZF - 0.01, KH, xr, 0.0, (ZF + ZB) / 2, -Math.PI / 2);
// västra kortsidan = ingång (trappan börjar här): plåt + dörröppning 0,8 × 2,0 vid trapplöpet
const DW = 0.8, DH = 2.0, dz1 = ZB - 0.07, dz0 = dz1 - DW;
trp(dz0 - ZF - 0.01, KH, xo, 0.0, (ZF + dz0) / 2, Math.PI / 2);
trp(DW, KH - DH, xo, DH, (dz0 + dz1) / 2, Math.PI / 2);
trp(0.06, KH, xo, 0.0, dz1 + 0.035, Math.PI / 2);
const PLY = new THREE.MeshStandardMaterial({ map: noiseTex('#d1ad76', ['#c19a62', '#dcbb86', '#b58c54'], 5000, 256, [1, 2]), roughness: 0.8 });
const FRM = mat(0x8c6a3f, { roughness: 0.9 });
const doorPivot = new THREE.Group(); doorPivot.position.set(xo - 0.025, 0.02, dz1); kskydd.add(doorPivot);
{
  const d = new THREE.Group(); d.position.set(0, 0, -DW / 2); doorPivot.add(d);
  const add = (w, h, dd, m, x, y, z) => { const b = box(w, h, dd, m, x, y, z, d); return b; };
  add(0.018, DH - 0.02, DW - 0.02, PLY, 0, DH / 2, 0);
  for (const y of [0.04, DH - 0.04]) add(0.045, 0.07, DW - 0.02, FRM, 0.03, y, 0);
  for (const z of [-DW / 2 + 0.05, DW / 2 - 0.05]) add(0.045, DH - 0.02, 0.07, FRM, 0.03, DH / 2, z);
  const br = add(0.045, 0.06, Math.hypot(DH - 0.3, DW - 0.3), FRM, 0.03, DH / 2, 0); br.rotation.x = -Math.atan2(DH - 0.3, DW - 0.3);
  add(0.015, 0.06, 0.18, DIAG, -0.016, 1.05, -DW / 2 + 0.12);
  add(0.04, 0.07, 0.05, mat(0xd2a21b, { roughness: 0.4, metalness: 0.8 }), -0.04, 1.0, -DW / 2 + 0.1);
  const sh = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12, Math.PI), DIAG); sh.position.set(-0.04, 1.04, -DW / 2 + 0.1); d.add(sh);
  add(0.03, 0.02, 0.12, DIAG, -0.025, 1.0, DW / 2 - 0.12);
  for (const y of [0.35, 1.75]) { const hk = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), DIAG); hk.position.set(0.03, y, DW / 2); hk.rotation.x = Math.PI / 2; d.add(hk); }
}


// ---------- mått & etiketter ----------
// ---------- bakar tornprototypen (färre ritanrop) och instansierar T1–T3 ----------
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
function bake(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map();
  group.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(o.matrixWorld);
    const key = o.material.uuid; if (!byMat.has(key)) byMat.set(key, { m: o.material, gs: [] }); byMat.get(key).gs.push(g);
  });
  const out = [];
  for (const { m, gs } of byMat.values()) {
    const me = new THREE.Mesh(mergeGeometries(gs, false), m); me.castShadow = me.receiveShadow = true; out.push(me);
  }
  return out;
}
const GATE_OPEN = THREE.MathUtils.degToRad(-85);
gateG.removeFromParent(); doorPivot.removeFromParent();
const towerMeshes = bake(tower), kMeshes = bake(kskydd);
const TW = [   // spircentrum x0 (3,07 m långt), sida – Rev C
  { name: 'T1', side: 'N', x0: 1.065 }, { name: 'T2', side: 'N', x0: 49.965 }, { name: 'T3', side: 'S', x0: 0.90 - 3.07 },
];
const gates = [], doors = [], klGroups = [];
let klatterOn = false, doorOpen = false;
for (const tw of TW) {
  const inst = new THREE.Group(); inst.position.set(tw.x0 - U0, 0, tw.side === 'N' ? 0 : -W); inst.scale.z = tw.side === 'N' ? 1 : -1;
  world.add(inst); tw.inst = inst;
  for (const m of towerMeshes) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = c.receiveShadow = true; inst.add(c); }
  const g = gateG.clone(); g.rotation.y = GATE_OPEN; inst.add(g); gates.push(g);
  const kg = new THREE.Group(); kg.visible = false; inst.add(kg); klGroups.push(kg);
  for (const m of kMeshes) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = c.receiveShadow = true; kg.add(c); }
  const d = doorPivot.clone(); kg.add(d); doors.push(d);
  tw.P = (x, y, z) => [x + tw.x0 - U0, y, tw.side === 'N' ? z : -W - z];     // lokal → plan
}
window.setGate = open => gates.forEach(g => { g.rotation.y = open ? GATE_OPEN : 0; });
function setDoor(o) { doorOpen = o; doors.forEach(d => { d.rotation.y = o ? THREE.MathUtils.degToRad(-100) : 0; }); }
setDoor(false);
window.setKlatter = on => { klatterOn = on; klGroups.forEach(k => { k.visible = on; }); klab.visible = on && labelsOn; };
window.setDoor = setDoor;

// ---------- mått & etiketter ----------
const dimGroup = new THREE.Group(); world.add(dimGroup);
const klab = new THREE.Group(); labelGroup.add(klab); klab.visible = false;
const labGroup = new THREE.Group(); labelGroup.add(labGroup);
let labelsOn = true;
function label(text, x, y, z, s = 1.0, color = '#b3261e', parent = labGroup, maxD = 16, kmax = 2.4) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.roundRect(4, 4, 632, 88, 14); g.fill();
  g.fillStyle = color; let fs = 40; g.font = 'bold 40px system-ui,Arial'; while (g.measureText(text).width > 610 && fs > 14) { fs -= 2; g.font = 'bold ' + fs + 'px system-ui,Arial'; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 320, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  sp.userData.s = s; sp.userData.kmax = kmax; sp.scale.set(1.9 * s, 0.285 * s, 1); sp.position.set(-x, y, z); sp.renderOrder = 10; sp.userData.maxD = maxD; parent.add(sp); return sp;
}
const dimM = new THREE.LineBasicMaterial({ color: 0xb3261e, depthTest: false });
const distM = new THREE.LineBasicMaterial({ color: 0x1f6f6b, depthTest: false });
function dline(a, b, color = dimM, grp = dimGroup) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
  const l = new THREE.Line(g, color); l.renderOrder = 9; grp.add(l); return l;
}
function dimZ(x, y, z0, z1, text, ty, s = 0.8) {
  dline([x, y, z0], [x, y, z1]); for (const z of [z0, z1]) dline([x, y - 0.08, z], [x, y + 0.08, z]);
  label(text, x, ty ?? y + 0.3, (z0 + z1) / 2, s);
}
const distGroup = new THREE.Group(); world.add(distGroup);          // avstånd mellan torn / till hörn och portar (markplan)
function dimX(x0, x1, z, text, s = 1.0, col = distM, maxD = 200, kmax = 6, y = 0.12) {
  dline([x0, y, z], [x1, y, z], col, distGroup); for (const x of [x0, x1]) dline([x, y, z - 0.25], [x, y, z + 0.25], col, distGroup);
  return label(text, (x0 + x1) / 2, y + 0.45, z, s, '#1f6f6b', labGroup, maxD, kmax);
}
// ---- T1: takfot/konsol-mått (vägg → ...) ----
const NEAR_T1 = new THREE.Vector3(-2.6, 4, 1.85);
const nBefore = labGroup.children.length;
{
  const dx0 = U0 - 0.55;
  dimZ(dx0, 7.7, 0, OV, 'Takutstick 0,50 m (vägg→takkant)', 8.05, 0.9);
  dimZ(dx0, 7.3, 0, HRO, 'Ytterkant ränna 0,66 m från vägg', 7.62, 0.9);
  dimZ(dx0, 6.9, 0, DECK, 'Däckkant konsol 0,76 m från vägg', 7.22, 0.9);
  dimZ(dx0, 6.5, 0, GAP, 'Innerspira 1,15 m från vägg', 6.82, 0.85);
  for (const [z, yd, yf] of [[OV, 7.7, TOPE], [HRO, 7.3, 6.2], [DECK, 6.9, 6.05], [GAP, 6.5, 6.0]]) dline([dx0, yd, z], [dx0, yf, z]);
  label('+5,99 UK takkant', U1 + 0.3, 5.99, OV + 0.05, 0.9);
  label('+6,31 takyta vid kant', U1 + 0.2, 6.55, OV, 0.9);
  label('Hängränna bredd ca 0,15 m', U1 + 2.1, 5.82, HRO + 0.5, 0.95);
  label('+6,0 topplan (konsol 0,39 + 2×U-Plank 19)', U0 - 1.9, 6.0, DECK + 0.6, 0.95, '#d9651b');
  label('+7,0 räcke · innerräcke med grind', U0 - 1.6, 7.2, DECK + 0.5, 0.95);
  label('+4,0 / +5,5 väggstag', U1 + 1.7, 4.75, 0.9, 0.85, '#1f6f6b');
  label('+4,0 plan', U1 + 0.9, 4.0, Z1 + 0.3, 0.55); label('+2,0 plan', U1 + 0.9, 2.0, Z1 + 0.3, 0.55); label('+6,0 plan', U1 + 0.9, 6.0, Z1 + 0.3, 0.55);
  label('Takaccess: från konsolen över rännan (princip, ej löst här)', U0 + 0.9, 8.1, 0.2, 1.0, '#1f6f6b');
}
label('FÖ NV', 1.59, 7.4, -1.3, 0.75, '#1f6f6b', labGroup, 22);
labGroup.children.slice(nBefore).forEach(sp => { sp.userData.near = NEAR_T1; });
// ---- per torn: namn, konsol, klätterskydd ----
for (const tw of TW) {
  const P = tw.P, mx = (XL + XR) / 2, sg = tw.side === 'N' ? 1 : -1;
  const [px, , pz] = P(mx, 0, Z1);
  const tag = sp => { sp.userData.side = tw.side; if (!sp.userData.isName) sp.userData.near = new THREE.Vector3(...P(mx, 3, Z1)).multiply(new THREE.Vector3(-1, 1, 1)); return sp; };
  tag(Object.assign(label(`${tw.name} – trapptorn 3,07×1,40 (${tw.side === 'N' ? 'norra' : 'södra'} långsidan)`, px, 8.4, pz, 1.2, '#0f5a56', labGroup, 400, 14), { })); labGroup.children[labGroup.children.length - 1].userData.isName = true; labGroup.children[labGroup.children.length - 1].userData.near = null;
  if (tw.name !== 'T1') {
    const [a, , b] = P(mx, 0, 0.6); tag(label('+6,0 topplan: U-konsol 0,39 + 2×U-Plank 19 · däckkant 0,76 m från vägg', a, 7.6, b + sg * 0.4, 0.95, '#d9651b', labGroup, 24));
    const [c, , d] = P(mx, 0, 0.0); tag(label('Takutstick 0,50 · UK takkant +5,99 · ränna ytterkant 0,66 m', c, 6.6, d + sg * 0.1, 0.9, '#b3261e', labGroup, 20));
  }
  const [kx, , kz] = P(mx, 0, Z1 + 0.9); tag(label('Klätterskydd OPTION – TRP 2,5 m + låsbar plywooddörr', kx, 2.9, kz + sg * 0.0, 1.05, '#d9651b', klab, 20));
  const [dx_, , dz_] = P(XL - 0.3, 0, ZB + 0.4); tag(label('Dörr 0,8×2,0 (hakas av/på)', dx_, 2.2, dz_, 0.7, '#d9651b', klab, 14));
}
// ---- avstånd & hörn (markplan) ----
dimX(0, TW[0].x0 - rS, Z1 + 1.1, '1,07 m till V-hörn', 0.85, distM, 70, 3);
dimX(TW[0].x0 + 1.535, TW[1].x0 + 1.535, Z1 + 2.6, 'T1–T2: 48,9 m (c/c längs norra fasaden)', 1.5, distM, 400, 14).userData.minD = 18;
dimX(TW[1].x0 + 3.07 + rS, L, Z1 + 1.1, '1,87 m till Ö-hörn', 0.85, distM, 90, 3);
dimX(TW[2].x0 - rS, 0, -W - Z1 - 1.1, 'T3: 2,17 m förbi hörnet', 0.85, distM, 70, 3);
dimX(TW[2].x0 + 3.07, PORTS[0] - PORT_W / 2, -W - Z1 - 1.1, '0,50 m fritt till port 1', 0.85, distM, 70, 3);
{
  const c = tw => [tw.x0 + 1.535, 0.1, tw.side === 'N' ? Z1 - 0.7 : -W - Z1 + 0.7];
  const pairs = [[TW[0], TW[2], 'T1–T3: ≈ 34,5 m fågelväg · ≈ 40,6 m gångväg runt hörnet'], [TW[1], TW[2], 'T2–T3: ≈ 62,4 m fågelväg · ≈ 89,4 m gångväg']];
  for (const [a, b, t] of pairs) {
    const pa = c(a), pb = c(b);
    dline(pa, pb, distM, distGroup);
    const f = a === TW[0] ? 0.62 : 0.5;
    label(t, pa[0] + (pb[0] - pa[0]) * f, 0.6, pa[2] + (pb[2] - pa[2]) * f, 1.3, '#1f6f6b', labGroup, 400, 12).userData.minD = 18;
  }
}
// portnummer (syns på håll) + annex/dörr
PORTS.forEach((u, i) => { label(`Port ${i + 1}`, u, PORT_H + 0.55, zSide('S', 0.4), 0.8, i === 0 ? '#0f5a56' : '#555', labGroup, 130, 5).userData.side = 'S'; });
label('Portar 1–9 (södra långsidan) – alla fria från torn', 27.5, PORT_H + 1.6, zSide('S', 0.4), 1.4, '#0f5a56', labGroup, 400, 12);
label('Annex (lägre byggnadsdel)', -1.8, 4.6, 0.5, 0.8, '#555', labGroup, 60, 4).userData.annex = true;
label('Gångdörr norra fasaden (läge antaget)', 27.5, 2.6, 0.5, 0.8, '#555', labGroup, 70, 4);
label('Fristående torn – ballast/förankring: konstruktör, Fortifikationsverket', mid, 9.3, Z1 + 0.6, 1.1, '#b3261e', labGroup, 20);
for (const [nm, x, side] of FO) label(nm, x, TOPE + 1.6, zSide(side, -(FO.find(f => f[0] === nm)[3])), 0.7, '#1f6f6b', labGroup, 20);

// ---------- vyer & knappar ----------
const views = {
  'Översikt': { p: [-42, 36, 54], t: [27, 2, -8], fov: 46 },
  'T1': { p: [-10.5, 7.2, 14.5], t: [3.5, 3.6, 0], fov: 45 },
  'T2': { p: [62.0, 7.2, 14.5], t: [50.5, 3.6, 0.5], fov: 45 },
  'T3 och portar': { p: [-13.0, 6.0, -48.0], t: [6.0, 3.0, -W - 1.0], fov: 52 },
  'Södra sidan': { p: [27.0, 9.0, -W - 40.0], t: [27.0, 3.0, -W], fov: 62 },
  'Norra sidan': { p: [27.0, 9.0, 44.0], t: [27.0, 3.0, 0], fov: 62 },
  'Takfot och konsol (T1)': { p: [-1.2, 8.6, 6.0], t: [3.0, 6.0, 0.6], fov: 42 },
  'Takfot och konsol (T3)': { p: [-6.0, 8.6, -W - 6.2], t: [-0.6, 6.0, -W - 0.6], fov: 42 },
  'Sektion från väst': { p: [-16.0, 6.6, 0.8], t: [0, 6.3, 0.8], fov: 20, noAnnex: true },
  'Uppifrån': { p: [27.0, 75.0, -4.0], t: [27.0, 0.0, -14.0], fov: 45 },
  'Klätterskydd (T1)': { p: [-0.5, 2.6, 7.2], t: [2.6, 1.3, 1.6], fov: 45 },
  'Klätterskydd (T3)': { p: [-6.0, 2.6, -W - 7.4], t: [-0.6, 1.3, -W - 1.6], fov: 45 },
};
function setView(n) { const v = views[n]; annex.visible = !v.noAnnex; camera.position.set(-v.p[0], v.p[1], v.p[2]); controls.target.set(-v.t[0], v.t[1], v.t[2]); camera.fov = v.fov; camera.updateProjectionMatrix(); controls.update(); }
window.setView = setView;
const bar = document.getElementById('btns');
const mk = (txt, cls, fn) => { const b = document.createElement('button'); if (cls) b.className = cls; b.textContent = txt; b.onclick = () => fn(b); bar.appendChild(b); return b; };
for (const n of Object.keys(views)) mk(n, '', () => setView(n));
mk('Mått/etiketter av/på', 'alt', () => { labelsOn = !labelsOn; dimGroup.visible = labelsOn; distGroup.visible = labelsOn; labGroup.visible = labelsOn; klab.visible = labelsOn && klatterOn; });
mk('Dölj annex', 'alt', b => { annex.visible = !annex.visible; b.textContent = annex.visible ? 'Dölj annex' : 'Visa annex'; });
mk('Dölj hus', 'alt', b => { house.visible = !house.visible; b.textContent = house.visible ? 'Dölj hus' : 'Visa hus'; });
const isRoof = o => o.geometry && o.geometry.type === 'BoxGeometry' && o.geometry.parameters.depth > 16 && o.geometry.parameters.width > 50;
mk('Dölj tak', 'alt', b => { const on = b.textContent === 'Dölj tak'; house.children.forEach(o => { if (isRoof(o)) o.visible = !on; }); b.textContent = on ? 'Visa tak' : 'Dölj tak'; });
mk('Grind öppen/stängd', 'alt', () => { window.setGate(Math.abs(gates[0].rotation.y) < 0.01); });
mk('Option: Klätterskydd (alla torn) av/på', 'opt', () => window.setKlatter(!klatterOn));
mk('Dörr öppen/stängd', 'opt', () => { if (!klatterOn) window.setKlatter(true); window.setDoor(!doorOpen); });
mk('Delar', 'alt', () => { const p = document.getElementById('parts'); p.style.display = p.style.display === 'block' ? 'none' : 'block'; });
document.getElementById('bHide').onclick = e => { document.body.classList.toggle('compact'); e.target.textContent = document.body.classList.contains('compact') ? 'Mer info' : 'Dölj info'; };
const q = new URLSearchParams(location.search);
if (q.get('klatter')) window.setKlatter(true);
if (q.get('dorr') === 'open') window.setDoor(true);
if (q.get('grind') === 'closed') window.setGate(false);
if (q.get('noinfo')) document.body.classList.add('noinfo');
if (q.get('nodim')) { labelsOn = false; dimGroup.visible = false; distGroup.visible = false; labGroup.visible = false; }
if (q.get('notak')) house.children.forEach(o => { if (isRoof(o)) o.visible = false; });
setView(q.get('vy') && views[q.get('vy')] ? q.get('vy') : 'Översikt');
if (q.get('p')) { const [a, b, c] = q.get('p').split(',').map(Number); camera.position.set(-a, b, c); }
if (q.get('t')) { const [a, b, c] = q.get('t').split(',').map(Number); controls.target.set(-a, b, c); controls.update(); }
if (q.get('fov')) { camera.fov = +q.get('fov'); camera.updateProjectionMatrix(); }
if (q.get('compact') || innerWidth < 700) document.body.classList.add('compact');
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const SUN_OFF = new THREE.Vector3(12, 20, 26);
let frames = 0;
(function loop() {
  controls.update();
  const dist = camera.position.distanceTo(controls.target);
  // solens skuggkamera följer blickpunkten; täckning växer med avståndet
  const half = Math.min(52, Math.max(14, dist * 0.8));
  const sc = sun.shadow.camera;
  if (Math.abs(sc.right - half) > 0.5) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half }); sc.updateProjectionMatrix(); }
  sun.target.position.copy(controls.target); sun.target.position.y = Math.min(sun.target.position.y, 6);
  sun.position.copy(sun.target.position).add(SUN_OFF.clone().multiplyScalar(half > 30 ? 1.8 : 1.0));
  dimGroup.visible = labelsOn && camera.position.distanceTo(NEAR_T1) < 26; distGroup.visible = labelsOn;
  for (const grp of [labGroup, klab]) for (const sp of grp.children) {
    sp.visible = dist < sp.userData.maxD && !(sp.userData.minD && dist < sp.userData.minD) && !(sp.userData.near && camera.position.distanceTo(sp.userData.near) > 26) && !(sp.userData.annex && !annex.visible) && !(sp.userData.side && ((sp.userData.side === 'N') !== (camera.position.z > -W / 2)));
    const k = Math.min(sp.userData.kmax, Math.max(0.5, sp.position.distanceTo(camera.position) / 11));
    sp.scale.set(1.9 * sp.userData.s * k, 0.285 * sp.userData.s * k, 1);
  }
  renderer.render(scene, camera); if (++frames === 5) window.__ready = true; requestAnimationFrame(loop);
})();
