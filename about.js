// About & contact: a stack of the tools I use (pick one to see where), my company's two sides, and a letter you write, fold and send.
import { createStage, THREE, $, C, clamp, easeInOut, reduce } from './stage.js';
import { merge, at } from './models.js';
import { step } from './stack.js';
import { layout } from './handwriting.js';

const USED = {
  Python: ['Accounts AI', 'AJSMGPT', 'Estimation AI', 'the files assistant'],
  Oracle: ['Accounts AI', 'AJSMGPT', 'Estimation AI', 'the files assistant'],
  FastAPI: ['AJSMGPT', 'the files assistant'],
  Flask: ['Accounts AI', 'Estimation AI'],
  OCR: ['Accounts AI', 'Estimation AI', 'the files assistant'],
  LLMs: ['AJSMGPT', 'the files assistant'],
  Qdrant: ['AJSMGPT', 'the files assistant'],
  Ollama: ['the files assistant, running Qwen3 and Gemma on the company’s own server'],
  React: ['the files assistant'],
  JavaScript: ['Accounts AI', 'Estimation AI'],
};
const list = (a) => (a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const chips = [...document.querySelectorAll('#chips .chip')];
const toolMsg = $('#tool-msg');
let selected = null;
function select(name) {
  selected = selected === name ? null : name;
  chips.forEach((c) => c.setAttribute('aria-pressed', String(c.textContent === selected)));
  toolMsg.textContent = selected ? `${selected}: used in ${list(USED[selected])}.` : 'Pick a tool, here or in the stack, to see where I used it.';
  toolMsg.className = 'msg' + (selected ? ' good' : '');
}
chips.forEach((c) => c.addEventListener('click', () => select(c.textContent)));

// Folio: which of its two sides is showing
const SIDES = {
  B2B: 'For businesses: internal tools, portals and platforms that replace spreadsheets, email chains and manual approvals.',
  D2C: 'For customers: apps and shops people enjoy using, from the first screen to checkout.',
};
const sideChips = [...document.querySelectorAll('#sides .chip')];
let side = 'B2B';
function turnTo(name) {
  side = name;
  sideChips.forEach((c) => c.setAttribute('aria-pressed', String(c.textContent === side)));
  $('#side-msg').textContent = SIDES[side];
}
sideChips.forEach((c) => c.addEventListener('click', () => turnTo(c.textContent)));

// the letter form works without WebGL as a plain mailto
const form = $('#letter-form'), note = $('#note');
const mailto = () => `mailto:tarunflash20@gmail.com?subject=${encodeURIComponent('Something to automate')}&body=${encodeURIComponent(note.value)}`;
let foldAndSend = null;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (foldAndSend && !reduce) foldAndSend(); else location.href = mailto();
});

const S = await createStage();
if (S) {
  const { M, mat, box, boxGeo, disc, label, island, group, fuse, rod, stroke, renderer } = S;

  /* ---------- tool stack ---------- */
  const A = island(0);
  const rows = [['Python', 'Oracle', 'FastAPI', 'Flask'], ['OCR', 'LLMs', 'Qdrant'], ['Ollama', 'React'], ['JavaScript']];
  const blocks = [];
  rows.forEach((row, r) => {
    const widths = row.map((n) => 0.7 + n.length * 0.17);
    const total = widths.reduce((a, b) => a + b, 0) + (row.length - 1) * 0.08;
    let x = -total / 2;
    row.forEach((name, i) => {
      const w = widths[i];
      // a block with a raised frame round its face and a grip cut into each end
      const bar = (bw, bh, bx, by) => [boxGeo(bw, bh, 0.04, true), at(bx, by, 0.46)];
      const geo = merge([[boxGeo(w, 0.62, 0.9), at(0, 0, 0)], bar(w - 0.1, 0.035, 0, 0.25), bar(w - 0.1, 0.035, 0, -0.25), bar(0.035, 0.5, w / 2 - 0.067, 0), bar(0.035, 0.5, 0.067 - w / 2, 0)]);
      const m = new THREE.Mesh(geo, mat(C.metal, { roughness: 0.42, metalness: 0.35 }));
      for (const s of [-1, 1]) for (const z of [-0.22, 0, 0.22]) box(0.02, 0.34, 0.07, M.rubber, s * w / 2, 0, z, m);
      m.castShadow = m.receiveShadow = true;
      m.position.set(x + w / 2, 0, 0);
      label(name, w - 0.2, { parent: m, z: 0.458, size: 120 / (w - 0.2) }).userData.block = m;
      m.userData.name = name;
      A.add(m);
      blocks.push({ m, name, x: x + w / 2, w, y: 5 + blocks.length * 0.9, v: 0, out: 0, vOut: 0 });
      x += w + 0.08;
    });
  });
  const meshes = blocks.map((b) => b.m);
  S.onTap(() => {
    if (S.active === 2) { if (S.pick([table])) turnTo(side === 'B2B' ? 'D2C' : 'B2B'); return; }
    const hit = S.pick(meshes);
    const m = hit && (hit.object.userData.block || hit.object);
    if (m && m.userData.name) { select(m.userData.name); return; }
    if (S.active < 2) blocks.forEach((b, i) => { b.v += 4 + ((i * 7) % 5) * 0.7; }); // tap empty space: the stack jumps
  });
  function updateA(dt) {
    const hover = S.pointerOnStage() && S.active < 2 ? S.pick(meshes) : null;
    const hovered = hover && (hover.object.userData.block || hover.object);
    $('#gl').style.cursor = hovered ? 'pointer' : '';
    step(blocks, dt);
    blocks.forEach((b) => {
      const on = b.name === selected, to = on ? 0.5 : hovered === b.m ? 0.14 : 0; // the chosen block slides out of the stack
      b.vOut += ((to - b.out) * 120 - b.vOut * 18) * dt; b.out += b.vOut * dt;
      b.m.position.set(b.x, b.y, b.out);
      b.m.material.color.setHex(on ? C.blue : C.metal);
    });
  }

  /* ---------- Folio: its logo on a turntable, one side for businesses and one for their customers ---------- */
  const F = island(20), TOP = 0.26;
  { const g = group(F); disc(3.05, 0.1, M.rubber, 0, 0.05, 0, g); disc(2.98, 0.05, M.steel, 0, 0.115, 0, g); fuse(g); }
  const table = group(F), forB2B = group(table), forD2C = group(table); // each side's things sink into the table when turned away
  { // what doesn't change colour
    const g = group(table);
    disc(2.9, 0.12, M.dark, 0, 0.2, 0, g);
    for (const x of [-1, 1]) { rod(0.07, 0.5, M.steel, x, TOP + 0.25, 0, g); disc(0.2, 0.05, M.steel, x, TOP + 0.025, 0, g); }
    // for businesses: a portal with its list of work, one line flagged
    const b = group(forB2B, 1.35, TOP, 1.62); b.rotation.y = -0.16;
    box(0.7, 0.05, 0.42, M.metal, 0, 0.025, -0.05, b); box(0.12, 0.3, 0.06, M.metal, 0, 0.17, -0.1, b);
    const s = group(b, 0, 0.78, 0); s.rotation.x = -0.08;
    box(1.8, 1.15, 0.08, M.metal, 0, 0, 0, s); box(1.7, 1.05, 0.02, M.glass, 0, 0, 0.041, s);
    box(1.7, 0.13, 0.012, M.lane, 0, 0.46, 0.052, s); box(0.34, 0.045, 0.012, M.unread, -0.62, 0.46, 0.06, s);
    [0.24, 0.04, -0.16].forEach((y, i) => { box(0.1, 0.1, 0.012, i === 1 ? M.flag : M.blue, -0.72, y, 0.056, s); box([0.8, 0.62, 0.72][i], 0.05, 0.012, M.unread, -0.56 + [0.8, 0.62, 0.72][i] / 2, y, 0.056, s); box(0.22, 0.05, 0.012, M.metal, 0.66, y, 0.056, s); });
    box(0.44, 0.14, 0.02, M.blue, 0.55, -0.39, 0.058, s);
    // for their customers, on the far side: a shop on a phone, and the parcel
    const c = group(forD2C, 1.6, TOP, 1.62); c.rotation.y = -0.2;
    box(0.5, 0.07, 0.36, M.metal, 0, 0.035, -0.04, c);
    const p = group(c, 0, 0.76, 0); p.rotation.x = -0.14;
    box(0.8, 1.42, 0.09, M.metal, 0, 0, 0, p); box(0.72, 1.32, 0.02, M.glass, 0, 0, 0.046, p);
    box(0.6, 0.56, 0.012, M.lane, 0, 0.28, 0.058, p); disc(0.16, 0.05, M.paper, 0, 0.28, 0.07, p).rotation.x = Math.PI / 2;
    box(0.44, 0.05, 0.012, M.unread, -0.08, -0.1, 0.058, p); box(0.26, 0.05, 0.012, M.metal, -0.17, -0.21, 0.058, p);
    box(0.6, 0.16, 0.02, M.blue, 0, -0.46, 0.06, p);
    const k = group(forD2C, 0.55, TOP, 1.95); k.rotation.y = 0.35;
    box(0.6, 0.42, 0.46, M.unread, 0, 0.21, 0, k); box(0.1, 0.424, 0.464, M.ink, 0, 0.21, 0, k);
    fuse(g); fuse(forB2B); fuse(forD2C); forD2C.rotation.y = Math.PI;
  }
  // the logo: two overlapping discs with one round hole through both
  const logo = group(table, 0, TOP + 0.45 + 1.4, 0);
  const [near, far] = (() => {
    const s = new THREE.Shape(), a = Math.atan2(0.6595, 1.235), h = Math.atan2(0.6595, 0.235); // where the hole's edge crosses the disc's
    s.absarc(-1, 0, 1.4, a, 2 * Math.PI - a, false); s.absarc(0, 0, 0.7, -h, h, true);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.28, curveSegments: 72, bevelEnabled: false }); // a bevel would leave spurs on the thin tips
    geo.translate(0, 0, 0.01);
    return [0, 1].map((i) => {
      const m = new THREE.Mesh(geo, mat(C.paper, { roughness: 0.95, envMapIntensity: 0.6 }));
      m.rotation.set(0, i * Math.PI, 0); m.castShadow = m.receiveShadow = true; logo.add(m); return m;
    });
  })();
  const FRONT = new THREE.Color(0xffffff), REAR = new THREE.Color(0x70757f);
  let spin = 0, vSpin = 0;
  function updateF(dt) {
    const to = side === 'B2B' ? 0 : Math.PI;
    for (let i = 0; i < 4; i++) { const h = dt / 4; vSpin += ((to - spin) * 34 - vSpin * 9) * h; spin += vSpin * h; }
    if (reduce) { spin = to; vSpin = 0; }
    table.rotation.y = spin;
    const f = (Math.cos(spin) + 1) / 2; // whichever disc is in front is the bright one
    forB2B.position.y = -1.8 * (1 - THREE.MathUtils.smoothstep(f, 0.15, 0.7)); forD2C.position.y = -1.8 * (1 - THREE.MathUtils.smoothstep(1 - f, 0.15, 0.7));
    near.material.color.lerpColors(REAR, FRONT, f); far.material.color.lerpColors(FRONT, REAR, f);
    if (S.active === 2 && S.pointerOnStage() && S.pick([table])) $('#gl').style.cursor = 'pointer';
  }

  /* ---------- the letter ---------- */
  const B = island(40), W = 2.2, H = 2.9, LEAN = -0.3, BASE = new THREE.Vector3(0, 0.24, 0.55); // where the sheet stands
  { // the desk: a writing board leaning on its stand, and an envelope
    const g = group(B);
    box(4.3, 0.12, 2.9, M.dark, 0, 0.06, 0, g); box(4.4, 0.05, 3, M.rubber, 0, 0.025, 0, g);
    const board = group(g, 0, BASE.y, BASE.z); board.rotation.x = LEAN;
    box(W + 0.36, H + 0.36, 0.08, M.metal, 0, H / 2 + 0.06, -0.08, board);
    box(W + 0.36, 0.09, 0.3, M.metal, 0, -0.045, 0.05, board); // the ledge the sheet rests on
    for (const x of [-1, 1]) for (const y of [0, 1]) rod(0.035, 0.03, M.steel, x * (W / 2 + 0.09), 0.06 + y * H, -0.035, board, 'z');
    for (const x of [-0.8, 0.8]) { box(0.14, 0.12, 2, M.dark, x, 0.17, -0.2, g); const leg = box(0.12, 2.2, 0.1, M.dark, x, 1.15, -0.75, g); leg.rotation.x = 0.33; }
    const env = group(g, -1.71, 0.135, 0.72); env.rotation.y = 0.2; env.scale.set(0.78, 1, 0.78);
    box(0.9, 0.03, 0.58, M.paper, 0, 0, 0, env); stroke(env, M.unread, 0.016, -0.43, -0.27, 0, 0.05, 0.02); stroke(env, M.unread, 0.016, 0, 0.05, 0.43, -0.27, 0.02);
    fuse(g);
  }
  // the pen: its nib is at the group's origin and its body runs up the y axis
  const pen = group(B);
  {
    const cone = (r0, r1, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 24), m); o.position.y = y + h / 2; o.castShadow = true; pen.add(o); };
    cone(0.004, 0.028, 0.09, M.steel, 0); cone(0.028, 0.055, 0.12, M.ink, 0.09); cone(0.055, 0.06, 0.2, M.ink, 0.21);
    cone(0.064, 0.064, 0.03, M.steel, 0.41); cone(0.06, 0.06, 0.6, M.paper, 0.44); cone(0.06, 0.045, 0.05, M.steel, 1.04);
    box(0.025, 0.36, 0.02, M.steel, 0, 0.86, 0.08, pen); box(0.025, 0.03, 0.06, M.steel, 0, 1.03, 0.06, pen);
    fuse(pen);
  }
  const letter = new THREE.Group(); B.add(letter);
  const atRest = () => { letter.position.copy(BASE); letter.rotation.set(LEAN, 0, 0); letter.scale.setScalar(1); };
  atRest();

  /* the sheet: one picture across two halves that fold */
  const PW = 900, PH = 1200, X0 = 72, Y0 = 270, canvas = document.createElement('canvas'); canvas.width = PW; canvas.height = PH;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.9, envMapIntensity: 0.4 });
  const half = (from) => {
    const geo = new THREE.PlaneGeometry(W, H / 2), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, from + uv.getY(i) / 2);
    const m = new THREE.Mesh(geo, paper); m.castShadow = m.receiveShadow = true; m.position.y = H / 4;
    const back = new THREE.Mesh(geo, M.paper); back.rotation.y = Math.PI; back.position.y = H / 4;
    return [m, back];
  };
  const hinge = group(letter, 0, H / 2, 0);
  letter.add(...half(0)); hinge.add(...half(0.5));
  const seal = box(0.36, 0.36, 0.02, M.blue, 0, H / 4, 0.03, letter); seal.visible = false;

  /* the pen writes what's typed: ink.n points of the note are on the paper, and the pen is on its way to the next */
  const measure = (t) => { g.font = '400 54px "Clash Grotesk", sans-serif'; return g.measureText(t).width / 2.7; };
  const plan = (t) => layout(t, PW - 2 * X0, PH - Y0 - 60, measure);
  let chars = [...note.value], ink = { ...plan(note.value), n: 0 }, carry = 0, idle = 99, up = 0, lift = 0.1;
  ink.n = ink.pts.length; // a note kept from before a reload is already written
  // sending the whole sheet to the graphics card is slow, so while writing only the patch under the nib goes
  const PATCH = 192, small = document.createElement('canvas'); small.width = small.height = PATCH;
  const sg = small.getContext('2d', { willReadFrequently: true }), patch = new THREE.CanvasTexture(small), spot = new THREE.Vector2();
  patch.colorSpace = THREE.SRGBColorSpace;
  function show(from, to) {
    let x0 = PW, y0 = PH, x1 = 0, y1 = 0;
    for (let i = Math.max(0, from - 1); i < to; i++) { const p = ink.pts[i]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x + (p.width ?? 0)); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    if (x1 - x0 > PATCH - 64 || y1 - y0 > PATCH - 64) { map.needsUpdate = true; return; }
    const x = Math.round(clamp(X0 + (x0 + x1 - PATCH) / 2, 0, PW - PATCH)), y = Math.round(clamp(Y0 + (y0 + y1 - PATCH) / 2, 0, PH - PATCH));
    sg.drawImage(canvas, x, y, PATCH, PATCH, 0, 0, PATCH, PATCH);
    renderer.state.activeTexture(renderer.getContext().TEXTURE0); // three r170 copies into whichever slot was last used
    renderer.copyTextureToTexture(patch, map, null, spot.set(x, PH - y - PATCH));
  }
  function trace(from, to) {
    g.strokeStyle = g.fillStyle = '#1d2540'; g.lineWidth = 1.9 * ink.k; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    for (let i = from; i < to; i++) {
      const p = ink.pts[i], x = X0 + p.x, y = Y0 + p.y;
      if (p.word) { g.font = `400 ${20 * ink.k}px "Clash Grotesk", sans-serif`; g.fillText(p.word, x, y, p.width); }
      if (p.down) { const q = ink.pts[i - 1]; g.moveTo(X0 + q.x, Y0 + q.y); g.lineTo(x, y); }
    }
    g.stroke();
  }
  function draw() { // the whole sheet, up to where the pen has got
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, PW, PH);
    g.fillStyle = '#e0ddd4'; for (let y = Y0 + ink.step * 0.28; y < PH - 50; y += ink.step) g.fillRect(X0, y, PW - 2 * X0, 2);
    g.fillStyle = '#2b2f37'; g.font = '500 60px "Clash Grotesk", sans-serif'; g.fillText('To: Tarun', X0, 136);
    if (!chars.length) { g.fillStyle = '#8f9299'; g.font = '400 50px "Clash Grotesk", sans-serif'; g.fillText('Start typing and the pen writes.', X0, Y0); }
    trace(0, ink.n);
    map.needsUpdate = true;
  }
  draw();
  note.addEventListener('input', () => {
    const was = chars, old = ink;
    chars = [...note.value];
    let same = 0; while (same < was.length && same < chars.length && was[same] === chars[same]) same++;
    ink = { ...plan(note.value), n: 0 };
    // keep what was written of the part that didn't change
    const startOld = old.at[same] ?? old.pts.length, startNew = ink.at[same] ?? ink.pts.length;
    if (old.n >= startOld) ink.n = startNew;
    else { let c = 0; while (c + 1 < same && old.at[c + 1] <= old.n) c++; ink.n = Math.min(startNew, (ink.at[c] ?? 0) + old.n - (old.at[c] ?? 0)); }
    if (reduce) ink.n = ink.pts.length;
    carry = 0; idle = 0;
    const last = old.n - 1, a = old.pts[last], b = ink.pts[last]; // typing on, with nothing written needing to move: the sheet is right as it is
    if (!(a && b && same === was.length && ink.n === old.n && a.x === b.x && a.y === b.y && !old.pts.some((p) => p.word))) draw();
  });
  const Y = new THREE.Vector3(0, 1, 0), turn = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(x, y, z).normalize());
  const HOME = new THREE.Vector3(1.5, 0.185, 1.15), LYING = turn(0.42, 0, -1), HELD = turn(0.55, -0.42, 0.72);
  const nib = new THREE.Vector3();
  function movePen(dt, time) {
    const left = ink.pts.length - ink.n;
    const busy = send.t < 0 && left > 0, want = !reduce && (busy || (send.t < 0 && idle < 2.2));
    up = clamp(up + (want ? dt / 0.5 : -dt / 0.7), 0, 1);
    if (!busy) idle += dt;
    let i = ink.n, down = false, part = 0;
    if (busy && up === 1) { // write: faster the further behind the typing it is, and quick through the air
      const from = i;
      carry += Math.max(900, left * 22) * dt;
      for (; i < ink.pts.length; i++) {
        const p = ink.pts[i], q = ink.pts[i - 1];
        const cost = q ? Math.hypot(p.x - q.x, p.y - q.y) / (p.down || p.near ? 1 : 3) : 0;
        if (carry < cost) { part = carry / cost; break; }
        carry -= cost;
      }
      ink.n = i; if (i > from) { trace(from, i); show(from, i); }
      if (i === ink.pts.length) { carry = 0; idle = 0; }
      down = !!ink.pts[i]?.down || i > from;
    }
    // the nib's place on the sheet, then in the room
    const a = ink.pts[i - 1] ?? { x: 0, y: 0 }, b = ink.pts[i] ?? a;
    const x = X0 + a.x + (b.x - a.x) * part, y = Y0 + a.y + (b.y - a.y) * part;
    lift += ((busy && up === 1 ? (down ? 0 : 0.06) : 0.16 + Math.sin(time * 2.2) * 0.015) - lift) * (1 - Math.exp(-dt * 22));
    letter.updateMatrix();
    nib.set((x / PW - 0.5) * W + lift * 0.5, (1 - y / PH) * H, 0.012 + lift).applyMatrix4(letter.matrix);
    const e = easeInOut(up), arc = Math.sin(Math.PI * e);
    pen.position.lerpVectors(HOME, nib, e); pen.position.y += arc * 0.35; pen.position.z += arc * 0.45;
    pen.quaternion.slerpQuaternions(LYING, HELD, e);
  }

  const send = { t: -1 };
  const sendBtn = $('#send');
  foldAndSend = () => {
    innerWidth > 860 ? $('#contact').scrollIntoView({ block: 'nearest' }) : form.scrollIntoView({ block: 'end' });
    if (send.t >= 0) return;
    send.t = 0; sendBtn.disabled = true;
    trace(ink.n, ink.pts.length); ink.n = ink.pts.length; map.needsUpdate = true; // the rest of the note, at once
  };
  function updateB(dt, time) {
    movePen(dt, time);
    if (send.t < 0 || (send.t === 0 && up > 0.35)) return; // the pen gets out of the way first
    send.t += dt;
    const fold = easeInOut(clamp(send.t / 0.7, 0, 1));
    hinge.rotation.x = fold * (Math.PI - 0.01); hinge.position.z = fold * 0.004; // folded, the halves don't quite touch
    seal.visible = send.t > 0.7 && send.t < 2.2;
    const fly = easeInOut(clamp((send.t - 0.95) / 0.9, 0, 1)), out = Math.sin(Math.PI * fly); // toward you first, clear of the board, then away
    letter.position.set(BASE.x + fly * 3.4, BASE.y + fly * 3.6, BASE.z - fly * 7 + out * 3.4);
    letter.rotation.set(LEAN - fly * 0.5, fly * 0.8, fly * 0.3);
    letter.scale.setScalar(1 - fly * 0.6);
    letter.visible = send.t < 1.9 || send.t > 2.2;
    if (send.t > 1.9 && !send.sent) { send.sent = true; location.href = mailto(); }
    if (send.t > 2.2) { // a fresh sheet slides up from the ledge
      hinge.rotation.x = hinge.position.z = 0; atRest(); letter.scale.y = Math.max(0.001, easeInOut(clamp((send.t - 2.2) / 0.5, 0, 1)));
    }
    if (send.t > 2.7) { Object.assign(send, { t: -1, sent: false }); atRest(); sendBtn.disabled = false; }
  }

  S.run([
    { el: $('#about-title'), look: [0.3, 1.2, 0], off: [3.2, 5.2, 15], fx: -0.27, mfy: -1 }, // on phones the stack rises in once the buttons have scrolled clear
    { el: $('#tool-msg'), look: [0.3, 1.2, 0], off: [3.2, 5.2, 15], fx: -0.27, mfy: -0.3 },
    { el: $('#folio'), look: [20, 1.55, 0.2], off: [0.9, 2.7, 14], fx: -0.22, fy: 0.02, mfy: 0.24 },
    // on phones the desk rides in the gap between the words and the form, down to where the sheet would leave the screen
    { el: $('#contact'), look: [40, 1.5, 0.3], off: [-1.2, 2.2, 9.2], fx: -0.245, fy: 0.06,
      mfy: () => { const f = form.getBoundingClientRect().top, s = $('#contact .sub').getBoundingClientRect().bottom; return Math.min(0.325, 0.5 - (f + s) / 2 / innerHeight); } },
  ], (dt, time) => { updateA(dt); updateF(dt); updateB(dt, time); });
}
