// Home: a live automation workflow. Eight kinds of work come in on the left, run through AI, company data,
// rules and (when it matters) a person, and finish as eight kinds of result on the right.
import { createStage, THREE, $, C, reduce, clamp } from './stage.js';
import { merge } from './models.js';
import { takeApart, arrive } from './assemble.js';

/* ---------- the workflow, as data ---------- */
const NODES = {
  // triggers (x = -5.6)
  email: 'New email', form: 'Form filled', message: 'Customer message', morning: 'Every morning',
  file: 'File uploaded', payment: 'Payment received', lead: 'New lead', stock: 'Stock running low',
  // core
  ai: 'AI understands', data: 'Company data', rules: 'Rules check', approve: 'You approve',
  // results (x = 5)
  update: 'Update records', reply: 'Reply to customer', report: 'Send report', meeting: 'Book a meeting',
  alert: 'Alert the team', invoice: 'Create invoice', reorder: 'Reorder stock', flag: 'Flag for review',
};
const TRIGGERS = ['email', 'form', 'message', 'morning', 'file', 'payment', 'lead', 'stock'];
const RESULTS = ['update', 'reply', 'report', 'meeting', 'alert', 'invoice', 'reorder', 'flag'];
const R = (route, text) => ({ route: route.split(' '), text });
const RECIPES = [
  R('email ai rules update', 'When an order arrives by email, AI reads it and the order is entered for you.'),
  R('email ai approve reply', 'When a client emails, AI drafts the reply and you approve it before it goes out.'),
  R('email ai rules flag', 'When an email looks off, it is flagged for a person instead of guessed at.'),
  R('form ai rules update', 'When a form is filled in, AI checks every field and updates the records.'),
  R('form ai meeting', 'When someone asks for a call, AI finds a free slot and books the meeting.'),
  R('form ai rules approve invoice', 'When an order form comes in, the invoice is drafted and waits for your approval.'),
  R('message ai data reply', 'When a customer asks a question, AI finds the answer in company data and replies with the source.'),
  R('message ai alert', 'When a customer is unhappy, AI alerts the team straight away.'),
  R('morning data report', 'Every morning the numbers are pulled from company data and the report is sent.'),
  R('morning data rules alert', 'Every morning overdue payments are checked and the team is told who to call.'),
  R('morning data invoice', 'Every morning recurring invoices are created from company data.'),
  R('file ai rules update', 'When a file is uploaded, AI pulls out the details and updates the records.'),
  R('file ai rules flag', 'When an uploaded file is missing something, it is flagged for review.'),
  R('payment ai rules update', 'When a payment comes in, AI matches it to the invoice and updates the books.'),
  R('payment ai rules flag', 'When a payment matches no invoice, it is flagged for review.'),
  R('lead ai meeting', 'When a new lead arrives, AI scores it and books a meeting.'),
  R('lead ai data alert', 'When a lead is already a customer, the right person on the team is alerted.'),
  R('stock rules approve reorder', 'When stock runs low, a reorder is drafted and waits for your approval.'),
  R('stock data alert', 'When stock runs low, the team is told which orders are affected.'),
];
const IDX = (...ids) => RECIPES.map((r, i) => [r, i]).filter(([r]) => ids.some((id) => r.route.join(' ') === id)).map(([, i]) => i);
// recipes each scroll stop keeps running (hero and intro: everything)
const ALL = RECIPES.map((_, i) => i);
const POOLS = [ALL, ALL,
  IDX('email ai rules update', 'form ai rules update', 'file ai rules update'),          // typing data
  IDX('message ai data reply', 'lead ai data alert'),                                    // hunting for information
  IDX('payment ai rules update', 'payment ai rules flag'),                               // checking and matching
  IDX('morning data report', 'morning data rules alert'),                                // waiting for reports
  IDX('email ai rules flag', 'file ai rules flag', 'payment ai rules flag', 'stock rules approve reorder', 'form ai rules approve invoice'), // mistakes
];

const runMsg = $('#run-msg');
const S = await createStage();
if (S) {
  const { scene, M, box, label, mat, disc, rod, stroke, icon, group, fuse, boxGeo } = S;

  /* ---------- nodes ---------- */
  const node = {};
  const BASE = new THREE.Color(C.metal), DIM = new THREE.Color(0x14171c), BLUE = new THREE.Color(C.blue), FLAG = new THREE.Color(C.flag);
  const METAL = { roughness: 0.42, metalness: 0.35 };
  // text: where the label sits on the top, as [width, x, z]; extra: details added to the block
  function addNode(id, x, z, w, h, d, text = [w - 0.1, 0, 0], extra) {
    const g = group(scene, x, 0, z), m = mat(C.metal, METAL);
    const light = mat(C.paper, { roughness: 0.8 }), orange = mat(C.flag), paints = [[m, BASE], [light, light.color.clone()], [orange, orange.color.clone()]];
    box(w + 0.12, 0.07, d + 0.12, M.dark, 0, 0.035, 0, g);
    box(w, h - 0.05, d, m, 0, (h + 0.05) / 2, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(0.022, 0.02, M.steel, sx * (w / 2 - 0.07), h + 0.004, sz * (d / 2 - 0.07), g); // screws
    extra?.(g, light, h);
    if (TRIGGERS.includes(id) || RESULTS.includes(id)) { const ic = icon(id, light, M.ink, orange); ic.position.set(-w / 2 + 0.42, h, 0); g.add(ic); }
    fuse(g);
    const l = label(NODES[id], text[0], { parent: g, x: text[1], y: h + 0.008, z: text[2], flat: true, size: text[3] ?? 72, color: '#ffffff', fog: false });
    l.scale.y = 1.18; // a little taller, since it's seen at an angle
    g.traverse((o) => { o.userData.id = id; });
    node[id] = { id, g, m, l, paints, w, d, h, lift: 0, liftV: 0, flash: 0, flashC: BLUE, dim: 0, hover: 0, x, z };
  }
  const TX = -5.3, RX = 4.85, ZS = 0.92, z0 = -((TRIGGERS.length - 1) * ZS) / 2, W = 3.0, TEXT = [2.16, 0.36, 0, 60];
  TRIGGERS.forEach((id, i) => addNode(id, TX, z0 + i * ZS, W, 0.32, 0.78, TEXT));
  RESULTS.forEach((id, i) => addNode(id, RX, z0 + i * ZS, W, 0.32, 0.78, TEXT));
  // AI: a chip, with legs along both sides and a raised die
  addNode('ai', -1.7, -0.5, 2.1, 0.6, 1.4, [2.0, 0, 0, 68], (g, p, h) => {
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { box(0.1, 0.06, 0.2, M.steel, -0.81 + i * 0.27, 0.3, s * 0.76, g); box(0.1, 0.26, 0.06, M.steel, -0.81 + i * 0.27, 0.19, s * 0.85, g); }
    box(1.9, 0.05, 1.1, M.dark, 0, h - 0.02, 0, g);
    rod(0.05, 0.02, M.steel, -0.8, h + 0.01, 0.42, g);
  });
  // rules: a row of ticked boxes above the name
  addNode('rules', 1.35, -0.5, 1.9, 0.5, 1.3, [2.0, 0, 0.28, 74], (g, p, h) => {
    for (let i = -1; i < 2; i++) { box(0.3, 0.03, 0.3, M.dark, i * 0.42, h + 0.005, -0.26, g); stroke(g, p, h + 0.026, i * 0.42 - 0.08, -0.26, i * 0.42 - 0.02, -0.19, 0.035); stroke(g, p, h + 0.026, i * 0.42 - 0.02, -0.19, i * 0.42 + 0.09, -0.34, 0.035); }
  });
  // you approve: a push button above the name
  const button = mat(C.paper, { roughness: 0.5 });
  addNode('approve', 1.35, 2.1, 1.9, 0.42, 1.3, [2.0, 0, 0.34, 72], (g, p, h) => { disc(0.3, 0.08, M.dark, 0, h + 0.02, -0.2, g); disc(0.34, 0.03, M.steel, 0, h, -0.2, g); });
  const cap = disc(0.23, 0.14, button, 0, 0.42 + 0.1, -0.2, node.approve.g); cap.userData.id = 'approve';
  // company data: a stack of disks, labelled on the floor in front
  {
    const g = group(scene, -1.7, 0, 2.3), m = mat(C.metal, METAL);
    disc(0.68, 0.05, M.dark, 0, 0.025, 0, g);
    for (let i = 0; i < 3; i++) {
      disc(0.6, 0.2, m, 0, 0.16 + i * 0.26, 0, g); if (i < 2) disc(0.56, 0.08, M.dark, 0, 0.29 + i * 0.26, 0, g);
      for (const a of [-0.5, -0.17, 0.17, 0.5]) { const bay = group(g, 0, 0.16 + i * 0.26, 0); bay.rotation.y = a; box(0.13, 0.08, 0.02, M.rubber, 0, 0, 0.598, bay); box(0.02, 0.02, 0.02, M.steel, 0.035, -0.015, 0.606, bay); }
    }
    disc(0.3, 0.03, M.dark, 0, 0.785, 0, g); disc(0.1, 0.04, M.steel, 0, 0.795, 0, g);
    fuse(g);
    const l = label('Company data', 2.1, { parent: g, y: 0.005, z: 1.02, flat: true, size: 72, color: '#ffffff', fog: false });
    node.data = { id: 'data', g, m, l, paints: [[m, BASE]], w: 1.2, d: 1.2, h: 0.8, lift: 0, liftV: 0, flash: 0, flashC: BLUE, dim: 0, hover: 0, x: -1.7, z: 2.3 };
  }
  label('When…', 2.2, { x: TX, y: 0.005, z: z0 - 0.95, flat: true, size: 74, color: '#a3a7b0', fog: false, parent: scene });
  label('Then…', 2.2, { x: RX, y: 0.005, z: z0 - 0.95, flat: true, size: 74, color: '#a3a7b0', fog: false, parent: scene });

  /* ---------- pipes, built from the pairs the recipes use ---------- */
  const PY = 0.14, pipes = {}, UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
  function port(n, toward) { // a point on n's edge facing `toward` (another node)
    const dx = toward.x - n.x, dz = toward.z - n.z;
    if (Math.abs(dx) > Math.abs(dz) * 0.6) return [new THREE.Vector3(n.x + Math.sign(dx) * n.w / 2, PY, n.z), new THREE.Vector3(Math.sign(dx), 0, 0)];
    return [new THREE.Vector3(n.x, PY, n.z + Math.sign(dz) * n.d / 2), new THREE.Vector3(0, 0, Math.sign(dz))];
  }
  const key = (a, b) => a + '>' + b;
  for (const r of RECIPES) for (let i = 0; i < r.route.length - 1; i++) {
    const a = node[r.route[i]], b = node[r.route[i + 1]];
    console.assert(a && b, 'unknown node in recipe', r.route.join(' '));
    const k = key(a.id, b.id); if (pipes[k]) continue;
    const [p0, d0] = port(a, b), [p3, d3] = port(b, a);
    const reach = p0.distanceTo(p3) * 0.4;
    const curve = new THREE.CubicBezierCurve3(p0, p0.clone().addScaledVector(d0, reach), p3.clone().addScaledVector(d3, reach), p3);
    const m = new THREE.MeshStandardMaterial({ color: C.lane, roughness: 0.8 });
    // the pipe with a collar where it meets each block
    const collar = (p, d) => { const c = new THREE.CylinderGeometry(0.085, 0.085, 0.12, 16); return [c, new THREE.Matrix4().compose(p.clone().addScaledVector(d, 0.04), new THREE.Quaternion().setFromUnitVectors(UP, d), ONE)]; };
    const tube = new THREE.Mesh(merge([collar(p0, d0), [new THREE.TubeGeometry(curve, 48, 0.045, 10), new THREE.Matrix4()], collar(p3, d3)]), m);
    tube.receiveShadow = true; scene.add(tube);
    pipes[k] = { a, b, curve, m, mesh: tube, len: curve.getLength(), lit: 0 };
  }

  /* ---------- runs: packets travelling the pipes ---------- */
  const packetGeo = boxGeo(0.2, 0.2, 0.2), packets = [];
  const SPEED = 3.2, MAX = 16;
  let waitingUser = null; // a visitor's run parked at "You approve"
  function launch(ri, byUser = false) {
    if (packets.length >= MAX) packets.shift().mesh.removeFromParent();
    const mesh = new THREE.Mesh(packetGeo, new THREE.MeshStandardMaterial({ color: C.blue, roughness: 0.4 }));
    mesh.userData.sharp = true; // only shown while on a pipe in focus
    mesh.castShadow = true; scene.add(mesh);
    const p = { ri, seg: 0, t: 0, mesh, byUser, wait: 0 };
    packets.push(p); place(p); bump(RECIPES[ri].route[0]);
    return p;
  }
  function place(p) {
    const r = RECIPES[p.ri].route, pipe = pipes[key(r[p.seg], r[p.seg + 1])];
    p.mesh.position.copy(pipe.curve.getPointAt(Math.min(1, p.t))); p.mesh.position.y += 0.1;
  }
  function bump(id, colour) { const n = node[id]; n.liftV = 2.2; if (colour) { n.flash = 1; n.flashC = colour; } }
  function step(p, dt) {
    const r = RECIPES[p.ri].route;
    if (p.wait > 0) { // parked at a node
      if (p === waitingUser) return true;
      p.wait -= dt; return true;
    }
    const pipe = pipes[key(r[p.seg], r[p.seg + 1])];
    p.t += (SPEED * dt) / pipe.len;
    if (p.t >= 1) {
      const at = r[p.seg + 1];
      p.seg++; p.t = 0;
      if (p.seg >= r.length - 1) { bump(at, at === 'flag' ? FLAG : BLUE); return false; }
      bump(at);
      if (at === 'approve') { p.wait = 0.9; if (p.byUser) { waitingUser = p; say(RECIPES[p.ri].text + ' Click “You approve” to let it through.'); } }
      if (r[p.seg + 1] === 'flag') p.mesh.material.color.setHex(C.flag);
    }
    place(p); return true;
  }

  /* ---------- the visitor: tap a trigger, approve a run ---------- */
  const say = (t) => { if (runMsg) runMsg.textContent = t; };
  const nextOf = {}; // which recipe a trigger runs next
  let focus = null, focusT = 0; // a tapped recipe's route stays lit for a moment
  function runTrigger(id) {
    const own = ALL.filter((i) => RECIPES[i].route[0] === id);
    const ri = own[(nextOf[id] = ((nextOf[id] ?? -1) + 1) % own.length)];
    focus = ri; focusT = 4;
    const needsYou = RECIPES[ri].route.includes('approve');
    say(RECIPES[ri].text + (needsYou && reduce ? ' It waits at “You approve”.' : ''));
    if (!reduce) { if (waitingUser) waitingUser.wait = 0, waitingUser = null; launch(ri, true); }
  }
  const pickable = [];
  scene.traverse((o) => { if (o.isMesh && o.userData.id && (TRIGGERS.includes(o.userData.id) || o.userData.id === 'approve')) pickable.push(o); });
  S.onTap(() => {
    const id = S.pick(pickable)?.object.userData.id; if (!id) return;
    if (building) assemble(99); // can't wait: finish it now
    if (id === 'approve') {
      if (waitingUser) { const r = RECIPES[waitingUser.ri]; waitingUser.wait = 0; waitingUser = null; say(r.text + ' Approved.'); }
      bump('approve', BLUE);
    } else runTrigger(id);
  });

  /* ---------- on arrival: the blocks come together from left to right, then get wired up ---------- */
  const LOCKED = 1.25, COLLAR = 192, RING = 60; // seconds for a block; a collar's and one slice of pipe's points
  let building = !reduce, clock = 0;
  const plugGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.22, 16);
  if (building) {
    Object.values(node).forEach((n, i) => {
      n.start = ((n.x - TX) / (RX - TX)) * 0.9 + ((n.z - z0) / ZS) * 0.06;
      n.solid = n.g.children.filter((o) => o !== n.l);
      n.parts = takeApart(n.g, i * 7).sort((a, b) => a.home.y - b.home.y);
      n.parts.forEach((q) => { q.out.x *= 0.3; q.out.z *= 0.25; q.tilt = q.tilt.map((r, j) => r * [0.5, 0.22, 0.3][j]); }); // the rows are close together
      n.solid.forEach((o) => { o.visible = false; });
      n.shown = 0;
    });
    for (const p of Object.values(pipes)) {
      p.start = Math.max(p.a.start, p.b.start) + LOCKED;
      p.takes = 0.35 + p.len * 0.07;
      p.plug = new THREE.Mesh(plugGeo, M.blue); scene.add(p.plug); p.grown = 0;
    }
  }
  function assemble(dt) {
    clock += dt; building = false;
    for (const n of Object.values(node)) {
      const t = clock - n.start;
      n.shown = clamp((t - LOCKED + 0.2) / 0.3, 0, 1);
      if (n.shown < 1) building = true;
      if (!n.parts) continue;
      n.parts.forEach((q, k) => arrive(q, clamp(t - k * 0.05, 0, 1)));
      if (t < LOCKED) continue;
      n.parts.forEach((q) => { q.p.removeFromParent(); q.p.children.forEach((o) => o.geometry.dispose()); });
      n.parts = null; n.solid.forEach((o) => { o.visible = true; }); n.liftV = 1.4;
    }
    for (const p of Object.values(pipes)) {
      if (p.grown === 1) continue;
      p.grown = clamp((clock - p.start) / p.takes, 0, 1);
      const slices = Math.round(p.grown * 48), on = p.grown > 0 && p.grown < 1;
      p.mesh.visible = p.grown > 0; p.plug.visible = on;
      p.mesh.geometry.setDrawRange(0, p.grown === 1 ? Infinity : COLLAR + slices * RING);
      if (on) { p.curve.getPointAt(slices / 48, p.plug.position); p.plug.quaternion.setFromUnitVectors(UP, p.curve.getTangentAt(slices / 48)); }
      if (p.grown < 1) building = true; else { p.plug.removeFromParent(); bump(p.b.id, p.b.id === 'flag' ? FLAG : BLUE); p.b.liftV = p.b.flash = 0.6; }
    }
  }

  /* ---------- scroll stops ---------- */
  const problems = [...document.querySelectorAll('.problem')];
  const routeSet = (ids) => { const n = new Set(), p = new Set(); ids.forEach((i) => { const r = RECIPES[i].route; r.forEach((x) => n.add(x)); for (let j = 0; j < r.length - 1; j++) p.add(key(r[j], r[j + 1])); }); return { n, p }; };
  const sets = POOLS.map(routeSet);
  // each problem zooms in on the step its note points at, plus the steps either side of it
  function zoomTo(el, poolI, dir) {
    const at = el.dataset.node, near = new Set([at]);
    // the step after it if there is one (where the work goes next), otherwise the step before it
    POOLS[poolI].forEach((ri) => { const r = RECIPES[ri].route, j = r.indexOf(at); if (j >= 0 && j < r.length - 1) near.add(r[j + 1]); });
    if (near.size === 1) POOLS[poolI].forEach((ri) => { const r = RECIPES[ri].route, j = r.indexOf(at); if (j > 0) near.add(r[j - 1]); });
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    near.forEach((id) => { const n = node[id]; x0 = Math.min(x0, n.x - n.w / 2); x1 = Math.max(x1, n.x + n.w / 2); z0 = Math.min(z0, n.z - n.d / 2); z1 = Math.max(z1, n.z + n.d / 2); });
    const ext = Math.max(x1 - x0, (z1 - z0) * 1.6), d = Math.min(22, Math.max(9, ext * 1.75 + 2.5));
    const p = new Set(Object.keys(pipes).filter((k) => { const [a, b] = k.split('>'); return near.has(a) && near.has(b) && sets[poolI].p.has(k); }));
    sets[poolI] = { n: near, p };
    const v = new THREE.Vector3(...dir).normalize().multiplyScalar(d);
    return { el, fx: -0.19, mfy: 0.13, look: [(x0 + x1) / 2, 0.2, (z0 + z1) / 2], off: v.toArray() };
  }
  const stops = [
    { el: $('#top'), look: [0, 0, 0.4], off: [0, 25, 13.6], fx: -0.235, fy: 0.02, mfy: -0.26 },
    { el: $('#problems'), look: [0, 0, 0.2], off: [-7, 20, 20], fx: -0.22 },
    ...problems.map((el, i) => zoomTo(el, i + 2, [[-3, 9, 9], [3, 8, 10], [-2, 10, 7], [-3, 8, 10], [3, 9, 8]][i])),
    { el: $('.plain'), end: true, look: [0, 0, 0.2], off: [5, 12, 14], fx: 0, mfy: 0 },
  ];

  /* ---------- focus: the problem's route stays sharp, everything else is darkened and blurred ---------- */
  let layerStop = -1, spawnT = 0.3;
  function updateLayers(stop) {
    const set = stop > 1 ? sets[stop] : null;
    for (const n of Object.values(node)) n.g.userData.sharp = !set || set.n.has(n.id);
    for (const [kk, p] of Object.entries(pipes)) p.mesh.userData.sharp = !set || set.p.has(kk);
  }
  // the note: the problem's line points at the back edge of its block, clear of the block's label
  const notePt = new THREE.Vector3();
  function drawNote() {
    const el = problems[S.active - 2], n = el && node[el.dataset.node];
    S.note(el, n && notePt.set(n.x, n.h + n.g.position.y + 0.02, n.z - n.d * 0.42), el?.dataset.note);
  }

  const PAPER = new THREE.Color(C.paper), LIT = new THREE.Color(0x56606f), OFF = new THREE.Color(0x121418), LANE = new THREE.Color(C.lane);
  S.run(stops, (dt) => {
    const stop = Math.min(S.active, POOLS.length - 1), pool = POOLS[stop];
    if (building) assemble(dt * (stop ? 2.5 : 1));
    focusT -= dt;
    const lit = focus !== null && focusT > 0 ? routeSet([focus]) : stop > 1 ? sets[stop] : null;
    if (stop !== layerStop) { layerStop = stop; updateLayers(stop); }
    S.blur += ((stop > 1 ? 1 : 0) - S.blur) * Math.min(1, dt * 3);
    // out-of-focus packets are hidden, so the blur never turns them into glowing blobs
    for (const p of packets) { const r = RECIPES[p.ri].route; p.mesh.visible = stop < 2 || !S.ended && sets[stop].p.has(key(r[p.seg], r[p.seg + 1] ?? r[p.seg])); }

    // keep work flowing
    if (!reduce && !building && (spawnT -= dt) <= 0) { spawnT = stop > 1 ? 0.9 : 0.55; launch(pool[Math.floor(Math.random() * pool.length)]); }
    for (let i = packets.length - 1; i >= 0; i--) if (!step(packets[i], dt)) { packets[i].mesh.removeFromParent(); packets.splice(i, 1); }

    // hover
    const hov = S.pointerOnStage() ? S.pick(pickable)?.object.userData.id : null;
    $('#gl').style.cursor = hov ? 'pointer' : '';

    const k = Math.min(1, dt * 6);
    for (const n of Object.values(node)) {
      n.liftV += (-n.lift * 90 - n.liftV * 12) * dt; n.lift += n.liftV * dt;
      n.hover += ((hov === n.id ? 1 : 0) - n.hover) * k;
      n.g.position.y = n.lift + n.hover * 0.12 + (n.id === 'approve' && waitingUser ? Math.abs(Math.sin(performance.now() / 260)) * 0.12 : 0);
      n.dim += ((lit && !lit.n.has(n.id) ? 1 : 0) - n.dim) * k;
      n.flash = Math.max(0, n.flash - dt * 1.4);
      for (const [m, c] of n.paints) m.color.copy(c).lerp(DIM, n.dim * 0.95);
      n.m.color.lerp(n.flashC, n.flash * (1 - n.dim));
      n.l.material.opacity = (1 - n.dim * 0.8) * (n.shown ?? 1);
    }
    button.color.copy(waitingUser ? BLUE : PAPER).lerp(DIM, node.approve.dim * 0.95);
    for (const [kk, p] of Object.entries(pipes)) {
      p.lit += ((lit ? (lit.p.has(kk) ? 1 : -1) : 0) - p.lit) * k;
      p.m.color.copy(LANE).lerp(p.lit >= 0 ? LIT : OFF, Math.abs(p.lit));
      p.mesh.position.y = ((p.mesh.userData._s ?? 1) - 1) * 0.2; // out of focus: sinks under the floor, clear of the lit route
    }
    drawNote();
  });
}
