// The models: rounded solids, small machined parts, and the machines built from them.
// Everything static in a machine is merged by material (fuse), so detail costs almost nothing to draw.
import * as THREE from 'three';

// a box with rounded edges: a finely cut box whose corner strips are wrapped around a small sphere
function roundBox(w, h, d, r, cuts) {
  const n = cuts * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, nn = g.attributes.normal;
  const v = new THREE.Vector3(), core = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), half = 0.5 / n;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z);
    v.set(v.x - sx * half, v.y - sy * half, v.z - sz * half).normalize();
    nn.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, core.x * sx + v.x * r, core.y * sy + v.y * r, core.z * sz + v.z * r);
  }
  return g;
}

export function merge(parts) { // [[geometry, matrix], ...] into one geometry
  const pos = [], nor = [], uv = [], idx = [];
  for (const [src, m] of parts) {
    const g = src.clone().applyMatrix4(m), at = pos.length / 3, n = g.attributes.position.count;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    if (g.index) for (const i of g.index.array) idx.push(i + at); else for (let i = 0; i < n; i++) idx.push(i + at);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
export const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// a small studio to reflect: a dark room with three soft lights
export function studio(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x14171d, side: THREE.BackSide })));
  const lamp = (w, h, x, y, z, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  lamp(9, 5, -4, 5.5, 3, 5); lamp(5, 5, 9, 2, 2, 2.2); lamp(8, 2, 0, 2, -9, 2.6);
  const p = new THREE.PMREMGenerator(renderer), tex = p.fromScene(room, 0.03).texture;
  p.dispose();
  return tex;
}

export function createModels({ M, label, textTexture, lite }) {
  const geos = {};
  function add(geo, m, x, y, z, parent) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    if (parent) parent.add(o);
    return o;
  }
  // thin sheets and boxes with a picture on one side keep plain edges
  function boxGeo(w, h, d, plain) {
    const s = Math.min(w, h, d); plain ||= lite || s < 0.08; // no graphics chip: plain edges and fewer sides
    return geos[[w, h, d, plain]] ??= plain ? new THREE.BoxGeometry(w, h, d) : roundBox(w, h, d, Math.min(0.05, s * 0.2), 2);
  }
  const box = (w, h, d, m, x = 0, y = 0, z = 0, parent) => add(boxGeo(w, h, d, Array.isArray(m)), m, x, y, z, parent);
  // a disc with chamfered rims
  function discGeo(r, h) {
    const b = Math.min(0.035, h * 0.25, r * 0.2), seg = lite ? 20 : 48, c = (top, bot, hh) => new THREE.CylinderGeometry(top, bot, hh, seg, 1, true);
    const cap = new THREE.CircleGeometry(r - b, seg).rotateX(-Math.PI / 2);
    return geos['d' + [r, h]] ??= merge([[c(r, r, h - 2 * b), at(0, 0, 0)], [c(r - b, r, b), at(0, h / 2 - b / 2, 0)], [c(r, r - b, b), at(0, -h / 2 + b / 2, 0)], [cap, at(0, h / 2, 0)]]);
  }
  const disc = (r, h, m, x = 0, y = 0, z = 0, parent) => add(discGeo(r, h), m, x, y, z, parent);
  function rod(r, len, m, x, y, z, parent, axis = 'y') {
    const o = add(geos['r' + [r, len]] ??= new THREE.CylinderGeometry(r, r, len, lite ? 6 : 18), m, x, y, z, parent);
    if (axis === 'x') o.rotation.z = Math.PI / 2; else if (axis === 'z') o.rotation.x = Math.PI / 2;
    return o;
  }
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
  function fuse(g) { // merge the group's solid parts, one mesh per material
    g.updateMatrixWorld(true);
    const inv = g.matrixWorld.clone().invert(), by = new Map();
    g.userData.src = []; // what it was made of, so it can be shown being put together
    g.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && !o.material.transparent && !o.material.map) by.set(o.material, [...(by.get(o.material) ?? []), o]); });
    by.forEach((list, m) => {
      const geo = merge(list.map((o) => [o.geometry, inv.clone().multiply(o.matrixWorld)]));
      list.forEach((o) => { g.userData.src.push({ geometry: o.geometry, material: m, matrix: inv.clone().multiply(o.matrixWorld) }); o.removeFromParent(); });
      add(geo, m, 0, 0, 0, g);
    });
    return g;
  }
  // a thin raised line on a flat top, from (x0, z0) to (x1, z1)
  function stroke(g, m, y, x0, z0, x1, z1, t = 0.03) {
    const o = box(Math.hypot(x1 - x0, z1 - z0) + t * 0.6, 0.014, t, m, (x0 + x1) / 2, y, (z0 + z1) / 2, g);
    o.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  }
  // a flat picture, such as a screen or a printed form
  function picture(w, h, draw, parent, x, y, z, lit = true) {
    const map = textTexture((c, pw, ph) => { c.scale(2, 2); draw(c, pw / 2, ph / 2); }, 1408, 2 * Math.round((704 * h) / w));
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    o.position.set(x, y, z); parent?.add(o);
    return o;
  }

  /* ---------- machines ---------- */
  function gantry(parent, x, depth, height, name, eyes = 0) {
    const g = group(parent, x);
    for (const s of [-1, 1]) {
      const z = (s * depth) / 2;
      box(0.16, height, 0.16, M.metal, 0, height / 2, z, g);
      box(0.4, 0.06, 0.36, M.dark, 0, 0.03, z, g);
      for (const bx of [-0.13, 0.13]) rod(0.03, 0.04, M.steel, bx, 0.075, z + s * 0.11, g);
      box(0.24, 0.1, 0.24, M.steel, 0, height - 0.2, z, g); // collar under the head
    }
    box(0.5, 0.32, depth + 0.16, M.metal, 0, height, 0, g);
    box(0.36, 0.04, depth - 0.2, M.dark, 0, height + 0.17, 0, g);
    for (let i = 0; i < 5; i++) box(0.3, 0.02, 0.05, M.metal, 0, height + 0.195, -0.24 + i * 0.12, g); // cooling fins
    for (let i = 0; i < eyes; i++) { // cameras looking down
      const z = eyes === 1 ? 0 : (i - (eyes - 1) / 2) * (depth * 0.3);
      box(0.34, 0.16, 0.5, M.dark, 0, height - 0.23, z, g);
      rod(0.11, 0.06, M.steel, 0, height - 0.33, z, g);
      rod(0.08, 0.07, M.glass, 0, height - 0.335, z, g);
      for (const s of [-1, 1]) box(0.22, 0.02, 0.07, M.paper, 0, height - 0.315, z + s * 0.19, g);
    }
    box(name.length * 0.15 + 0.3, 0.38, 0.08, M.dark, 0, height, depth / 2 + 0.11, g); // name plate
    label(name, 1.5, { parent: g, y: height, z: depth / 2 + 0.156 });
    return fuse(g);
  }
  function dbStack(parent, x, z, disks, r = 0.8, name = 'Database') {
    const g = group(parent, x, 0, z), body = M.metal;
    disc(r * 1.12, 0.05, M.dark, 0, 0.025, 0, g);
    for (let i = 0; i < disks; i++) {
      const y = 0.175 + i * 0.3;
      disc(r, 0.24, body, 0, y, 0, g);
      if (i < disks - 1) disc(r * 0.93, 0.07, M.dark, 0, y + 0.15, 0, g);
      for (const a of [-0.95, -0.75, 0.75, 0.95]) { // drive bays either side of the name
        const bay = group(g, 0, y, 0); bay.rotation.y = a;
        box(r * 0.15, 0.1, 0.02, M.rubber, 0, 0, r - 0.002, bay);
        box(0.02, 0.02, 0.02, M.steel, r * 0.04, -0.02, r + 0.008, bay);
      }
    }
    disc(r * 0.5, 0.03, M.dark, 0, disks * 0.3 - 0.005, 0, g); disc(r * 0.18, 0.04, M.steel, 0, disks * 0.3, 0, g);
    if (name) label(name, 1.4, { parent: g, y: 0.475, z: r + 0.02 });
    fuse(g);
    return disks * 0.3 + 0.015;
  }
  function scanner(parent, x) {
    const g = group(parent, x);
    box(1.3, 0.12, 1.9, M.rubber, 0, 0.06, 0, g);
    box(1.4, 0.94, 2, M.metal, 0, 0.59, 0, g);
    box(1.34, 0.04, 1.94, M.dark, 0, 1.07, 0, g);
    box(1.4, 0.38, 2, M.metal, 0, 1.27, 0, g);
    box(0.04, 0.28, 1.36, M.rubber, 0.69, 0.78, 0, g); // where the paper comes out
    box(0.16, 0.04, 1.42, M.steel, 0.76, 0.57, 0, g);
    for (const s of [-1, 1]) box(0.12, 0.3, 0.06, M.steel, 0.74, 0.74, s * 0.72, g);
    const tray = group(g, -0.2, 1.68, 0); tray.rotation.z = -0.5;
    box(1.05, 0.05, 1.5, M.dark, 0, 0, 0, tray);
    for (const s of [-1, 1]) box(1.05, 0.14, 0.05, M.steel, 0, 0.05, s * 0.74, tray);
    for (let i = 0; i < 4; i++) box(0.9, 0.012, 1.18, M.paper, -0.02 + i * 0.015, 0.04 + i * 0.016, (i % 2) * 0.03, tray);
    box(0.1, 0.42, 1.2, M.dark, -0.5, 1.6, 0, g);
    box(1.06, 0.3, 0.04, M.dark, 0, 0.5, 1, g); // control panel
    box(0.42, 0.18, 0.02, M.glass, -0.26, 0.5, 1.025, g);
    for (let i = 0; i < 3; i++) stroke2(g, -0.42, 0.55 - i * 0.05, 0.14 + (i % 2) * 0.1);
    for (let i = 0; i < 3; i++) rod(0.045, 0.03, i === 2 ? M.blue : M.steel, 0.1 + i * 0.15, 0.5, 1.025, g, 'z');
    for (let i = 0; i < 3; i++) box(0.9, 0.025, 0.02, M.rubber, 0, 0.2 + i * 0.055, 1.0, g);
    label('Scan', 1.4, { parent: g, y: 1.27, z: 1.012 });
    return fuse(g);
    function stroke2(p, sx, sy, len) { box(len, 0.018, 0.006, M.steel, sx + len / 2, sy, 1.037, p); }
  }
  function beltFrame(parent, cx, len, y) {
    const g = group(parent, cx);
    box(len, 0.36, 1.5, M.dark, 0, y - 0.28, 0, g);
    for (const s of [-1, 1]) {
      box(len, 0.1, 0.07, M.steel, 0, y - 0.02, s * 0.89, g);
      rod(0.15, 1.66, M.steel, (s * len) / 2, y - 0.16, 0, g, 'z');
      rod(0.05, 1.82, M.rubber, (s * len) / 2, y - 0.16, 0, g, 'z');
      for (let i = 0; i < 12; i++) rod(0.06, 0.04, M.steel, -len / 2 + 0.5 + (i * (len - 1)) / 11, y - 0.28, s * 0.75, g, 'z');
    }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const x = -len / 2 + 0.9 + (i * (len - 1.8)) / 3;
      box(0.14, y - 0.4, 0.14, M.metal, x, (y - 0.4) / 2, s * 0.6, g);
      box(0.26, 0.04, 0.26, M.rubber, x, 0.02, s * 0.6, g);
    }
    return fuse(g);
  }
  function bin(parent, x, z) {
    const g = group(parent, x, 0, z);
    box(1.7, 0.1, 1.3, M.dark, 0, 0.05, 0, g);
    for (const s of [-1, 1]) {
      box(1.78, 0.38, 0.08, M.metal, 0, 0.21, s * 0.65, g); box(0.08, 0.38, 1.3, M.metal, s * 0.85, 0.21, 0, g);
      box(1.82, 0.05, 0.12, M.steel, 0, 0.41, s * 0.65, g); box(0.12, 0.05, 1.3, M.steel, s * 0.85, 0.41, 0, g);
      rod(0.03, 0.5, M.steel, s * 0.95, 0.28, 0, g, 'z');
      for (const e of [-1, 1]) rod(0.025, 0.1, M.steel, s * 0.92, 0.28, e * 0.24, g, 'x');
    }
    label('Rescan', 1.2, { parent: g, y: 0.2, z: 0.695, size: 64 });
    return fuse(g);
  }
  function kiosk(parent, x) { // where a question is typed, with a tray on top for the answer
    const g = group(parent, x);
    box(1.2, 0.1, 0.84, M.dark, 0, 0.05, 0, g);
    box(1.34, 0.74, 0.94, M.metal, 0, 0.47, 0, g);
    box(1.2, 0.03, 0.8, M.dark, 0, 0.855, 0, g);
    for (const s of [-1, 1]) { box(1.34, 0.09, 0.06, M.steel, 0, 0.87, s * 0.44, g); box(0.06, 0.09, 0.94, M.steel, s * 0.64, 0.87, 0, g); }
    box(1.18, 0.56, 0.04, M.dark, 0, 0.48, 0.46, g);
    picture(1.1, 0.48, (c, w, h) => {
      c.fillStyle = '#0e1115'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ededeb'; c.font = '500 84px "Clash Grotesk", sans-serif'; c.fillText('Ask', 44, 112);
      c.fillStyle = '#232833'; c.fillRect(44, 160, w - 88, 96);
      c.fillStyle = '#ededeb'; c.font = '400 44px "Clash Grotesk", sans-serif'; c.fillText('Which orders are open?', 68, 223);
      c.fillStyle = '#2f5cff'; c.fillRect(540, 178, 6, 60);
    }, g, 0, 0.48, 0.484);
    return fuse(g);
  }
  function lane(parent, x, z, len, top) { // rails and legs round a lane whose bed is `top`
    const g = group(parent, x, 0, z);
    for (const s of [-1, 1]) {
      box(len, 0.06, 0.05, M.steel, 0, top + 0.02, s * 0.165, g);
      for (const e of [-1, 1]) { box(0.1, top - 0.1, 0.08, M.metal, e * (len / 2 - 0.3), (top - 0.1) / 2, s * 0.12, g); }
      box(0.1, 0.16, 0.42, M.metal, s * (len / 2), top - 0.03, 0, g);
    }
    for (const e of [-1, 1]) box(0.28, 0.04, 0.46, M.dark, e * (len / 2 - 0.3), 0.02, 0, g);
    return fuse(g);
  }
  function padlock(parent, x, y, z) {
    const g = group(parent, x, y, z);
    box(0.34, 0.27, 0.1, M.steel, 0, 0, 0, g);
    add(new THREE.TorusGeometry(0.11, 0.03, 8, 20, Math.PI), M.steel, 0, 0.16, 0, g);
    rod(0.035, 0.02, M.rubber, 0, 0.02, 0.055, g, 'z'); box(0.022, 0.09, 0.02, M.rubber, 0, -0.04, 0.052, g);
    return fuse(g);
  }
  function tray(parent, x, z, w, d) {
    const g = group(parent, x, 0, z);
    box(w, 0.05, d, M.dark, 0, 0.025, 0, g);
    for (const s of [-1, 1]) { box(w + 0.12, 0.12, 0.08, M.metal, 0, 0.06, s * (d / 2), g); box(0.08, 0.12, d, M.metal, s * (w / 2), 0.06, 0, g); }
    return fuse(g);
  }

  /* ---------- icons, lying on a block's top: p is the light material, k the dark one ---------- */
  const page = (g, p, k, n = 3) => { box(0.34, 0.05, 0.46, p, 0, 0.025, 0, g); for (let i = 0; i < n; i++) stroke(g, k, 0.055, -0.1, -0.08 + i * 0.09, i % 2 ? 0.04 : 0.1, -0.08 + i * 0.09); };
  const bubble = (g, p) => { box(0.48, 0.06, 0.32, p, 0, 0.03, -0.04, g); const t = box(0.13, 0.06, 0.13, p, -0.11, 0.03, 0.11, g); t.rotation.y = Math.PI / 4; };
  const ICONS = {
    email(g, p, k) { box(0.5, 0.06, 0.36, p, 0, 0.03, 0, g); stroke(g, k, 0.066, -0.21, -0.14, 0, 0.04); stroke(g, k, 0.066, 0, 0.04, 0.21, -0.14); },
    form(g, p, k) { page(g, p, k); box(0.17, 0.05, 0.08, M.steel, 0, 0.065, -0.2, g); },
    message(g, p, k) { bubble(g, p); for (let i = -1; i < 2; i++) rod(0.032, 0.014, k, i * 0.12, 0.066, -0.04, g); },
    morning(g, p, k) { disc(0.23, 0.06, p, 0, 0.03, 0, g); stroke(g, k, 0.066, 0, 0, 0, -0.15); stroke(g, k, 0.066, 0, 0, 0.1, 0.05); },
    file(g, p, k) { page(g, p, k); const f = box(0.13, 0.014, 0.13, k, 0.12, 0.056, -0.18, g); f.rotation.y = 0; },
    payment(g, p, k) { box(0.52, 0.05, 0.34, p, 0, 0.025, 0, g); box(0.52, 0.014, 0.075, k, 0, 0.055, -0.075, g); box(0.1, 0.014, 0.075, M.steel, -0.15, 0.055, 0.07, g); },
    lead(g, p) { disc(0.1, 0.07, p, 0, 0.035, -0.12, g); const s = disc(0.2, 0.06, p, 0, 0.03, 0.13, g); s.scale.z = 0.62; },
    stock(g, p, k) { box(0.36, 0.24, 0.36, p, 0, 0.12, 0, g); box(0.08, 0.014, 0.362, k, 0, 0.242, 0, g); },
    update(g, p) { for (let i = 0; i < 3; i++) disc(0.19, 0.07, p, 0, 0.04 + i * 0.09, 0, g); disc(0.16, 0.2, M.ink, 0, 0.11, 0, g); },
    reply(g, p, k) { bubble(g, p); stroke(g, k, 0.066, -0.13, -0.04, 0.14, -0.04); stroke(g, k, 0.066, -0.13, -0.04, -0.04, -0.12); stroke(g, k, 0.066, -0.13, -0.04, -0.04, 0.04); },
    report(g, p, k) { box(0.5, 0.04, 0.36, k, 0, 0.02, 0, g); [0.1, 0.2, 0.3].forEach((h, i) => box(0.11, h, 0.11, p, -0.15 + i * 0.15, 0.04 + h / 2, 0.06, g)); },
    meeting(g, p, k) { box(0.42, 0.05, 0.42, p, 0, 0.025, 0, g); box(0.42, 0.014, 0.1, k, 0, 0.056, -0.16, g); for (let i = 0; i < 6; i++) box(0.065, 0.014, 0.065, i === 4 ? M.blue : k, -0.12 + (i % 3) * 0.12, 0.056, 0.0 + Math.floor(i / 3) * 0.12, g); },
    alert(g, p, k) { disc(0.23, 0.06, p, 0, 0.03, 0, g); stroke(g, k, 0.066, 0, -0.13, 0, 0.04, 0.05); rod(0.033, 0.014, k, 0, 0.066, 0.12, g); },
    invoice(g, p, k) { page(g, p, k, 2); box(0.24, 0.014, 0.07, k, 0, 0.055, 0.15, g); },
    reorder(g, p, k) { box(0.28, 0.2, 0.28, p, -0.1, 0.1, 0.09, g); box(0.06, 0.014, 0.282, k, -0.1, 0.202, 0.09, g); box(0.22, 0.16, 0.22, p, 0.14, 0.08, -0.12, g); box(0.05, 0.014, 0.222, k, 0.14, 0.162, -0.12, g); },
    flag(g, p, k, f) { box(0.05, 0.05, 0.48, p, -0.16, 0.025, 0, g); box(0.36, 0.05, 0.24, f, 0.04, 0.03, -0.11, g); },
  };
  const icon = (id, p, k, f) => { const g = new THREE.Group(); ICONS[id](g, p, k, f); return fuse(g); };

  return { box, boxGeo, disc, discGeo, rod, add, group, fuse, stroke, picture, gantry, dbStack, scanner, beltFrame, bin, kiosk, lane, padlock, tray, icon };
}
