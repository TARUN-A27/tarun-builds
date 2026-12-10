// Work: four systems. Scrolling puts each one together, then runs it; its steps zoom in on one part at a time.
import { createStage, THREE, $, C, clamp, lerp, easeOut, easeInOut, reduce } from './stage.js';
import { merge } from './models.js';

const S = await createStage();
if (S) {
  const { scene, camera, M, mat, box, label, pageTexture, gantry, dbStack, island, scanner, beltFrame, bin, kiosk, lane, padlock, tray, group, fuse, disc, rod, stroke, add } = S;
  const X = [0, 18, 36, 54];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const floorTitle = (parent, text, z = -4.6) => label(text, 7, { parent, x: -1.9, y: 0.005, z, flat: true, color: '#323844', size: 96, align: 'left' });
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  // everything that moves in a system goes in one group, out of sight until the system is put together
  const live = (isl) => (isl.userData.live = group(isl));
  const lit = new THREE.MeshBasicMaterial({ color: C.blue });

  // a small surface whose words can change
  function sign(parent, w, h, px, draw) {
    const map = S.textTexture(() => {}, Math.round(w * px), Math.round(h * px)), c = map.image, g = c.getContext('2d');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
    let key = null;
    m.userData.set = (text, tone = '') => {
      if (key === text + '|' + tone) return;
      key = text + '|' + tone;
      g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, text, tone);
      map.needsUpdate = true;
    };
    parent.add(m);
    return m;
  }
  // a slip of data that always faces you. Blue mark: done. Orange mark: flagged.
  const tags = [];
  let pos = 0, speed = 0; // where the scroll is, counted in views, and how fast it's moving
  function tag(parent) {
    const m = sign(parent, 3, 0.3, 300, (g, w, h, text, tone) => {
      g.font = `500 ${h * 0.56}px "Clash Grotesk", sans-serif`; g.textBaseline = 'middle';
      const mark = tone ? h * 0.56 : 0, pw = Math.min(w, g.measureText(text).width + h * 0.76 + mark), x = (w - pw) / 2;
      g.fillStyle = '#f2f0ea'; g.beginPath(); g.roundRect(x, 0, pw, h, h * 0.12); g.fill();
      if (tone) { g.fillStyle = tone === 'flag' ? '#ff7a1a' : '#2f5cff'; g.fillRect(x + h * 0.36, h * 0.33, h * 0.34, h * 0.34); }
      g.fillStyle = '#1d2126'; g.fillText(text, x + h * 0.38 + mark, h * 0.54);
    });
    m.visible = false; m.material.depthTest = false; m.userData.top = true; m.renderOrder = 1; // never hidden behind a machine
    tags.push(m);
    return m;
  }
  // a blue ring that runs up and down a database while it's being read or written
  function sweep(parent, x, top, r = 0.84) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 64).rotateX(Math.PI / 2), lit);
    m.position.x = x; m.visible = false; parent.add(m);
    return (k) => { m.visible = k > 0 && k < 1; m.position.y = 0.1 + (top - 0.1) * Math.sin(Math.PI * k); };
  }
  // Each system tells one story, once, and only one thing moves at a time. TOLD holds its seconds: the first step
  // plays the first stretch, the next step carries on from there, and so on. Every update(t) below draws second t.
  const TOLD = [[0, 2, 4, 6.4, 8.4, 12], [0, 2.2, 4.4, 6.6, 9.4], [0, 2, 6.2, 8.2, 11.2], [0, 2, 5, 7]];

  /* ---------- 1. Accounts AI: a paper voucher, and the four values read from it ---------- */
  const A = island(X[0]), LA = live(A);
  const BELT_Y = 0.62, SPAWN_X = -4.3, READ_X = -1.7, GATE_X = 1.0, STORE_X = 3.7, BIN = V(1.0, 0, 2.1), FEED = V(-4.95, 1.68, 0);
  const stripe = S.textTexture((g, w, h) => { g.fillStyle = '#1b1f26'; g.fillRect(0, 0, w, h); g.fillStyle = '#262b34'; g.fillRect(0, 0, 18, h); }, 64, 16);
  stripe.wrapS = THREE.RepeatWrapping; stripe.repeat.set(22, 1);
  box(7.6, 0.12, 1.7, [M.belt, M.belt, new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 }), M.belt, M.belt, M.belt], -1.0, BELT_Y - 0.06, 0, A);
  beltFrame(A, -1, 7.6, BELT_Y);
  scanner(A, -4.75);
  gantry(A, READ_X, 2.0, 1.9, 'Read', 1);
  gantry(A, GATE_X + 0.7, 2.0, 1.9, 'Review');
  fuse((() => { const g = group(A, GATE_X + 0.7, 0, 0); for (const s of [-1, 1]) box(0.22, 0.9, 0.1, M.dark, 0, 1.25, s * 0.95, g); return g; })()); // the arm's guides
  const STACK_BASE = dbStack(A, STORE_X, 0, 4);
  bin(A, BIN.x, BIN.z);
  floorTitle(A, 'Accounts AI');
  const arm = box(0.1, 0.1, 1.8, M.blue, GATE_X + 0.7, 0.95, 0, LA);
  const beam = box(0.04, 0.012, 1.4, lit, READ_X, BELT_Y + 0.05, 0, LA); // the line of light that reads the voucher
  const feeder = group(LA, FEED.x, FEED.y, 0); feeder.rotation.z = -0.5;
  const feed = box(0.9, 0.012, 1.18, M.paper, 0, 0.115, 0, feeder); // the sheet being pulled into the scanner
  const lamp = box(0.03, 0.07, 0.36, lit, -4.0, 0.8, 0, LA);
  const sweepA = sweep(LA, STORE_X, STACK_BASE), savedTag = tag(LA), backTag = tag(LA);

  const SLIPS = [['204', '12 March', 'Site diesel', '1,250.00'], ['205', '12 March', 'Cement bags', '4,800.00']]
    .map(([n, ...f]) => ({ n, values: ['No. ' + n, ...f.slice(0, 2), 'Rs ' + f[2]] }));
  // the voucher's printed form, under the four fields
  const formGeo = new THREE.PlaneGeometry(0.95, 1.25).rotateX(-Math.PI / 2);
  SLIPS.forEach((slip) => { slip.form = new THREE.MeshStandardMaterial({ roughness: 0.9, map: S.textTexture((g, w, h) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9c6be'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#2b2f37'; g.font = '500 26px "Clash Grotesk", sans-serif'; g.textAlign = 'right'; g.fillText('No. ' + slip.n, w - 36, 82);
    g.fillStyle = '#d3d0c8'; [0, 1, 2, 3].forEach((i) => g.fillRect(36, 246 + i * 80, w - 72, 3));
    g.strokeRect(w - 120, 440, 84, 84);
  }, 380, 500) }); });
  const fieldMat = { unread: mat(C.unread), read: M.ink, flag: M.flag };
  const [kept204, sentBack] = SLIPS.map((slip) => {
    const g = group(LA, SPAWN_X, BELT_Y, 0);
    box(0.95, 0.03, 1.25, M.paper, 0, 0.015, 0, g);
    const form = new THREE.Mesh(formGeo, slip.form); form.position.y = 0.0315; form.receiveShadow = true; g.add(form);
    box(0.4, 0.012, 0.12, M.ink, -0.18, 0.036, -0.45, g);
    const fields = [-0.2, 0, 0.2, 0.4].map((z, i) => { const w = 0.25 + (i % 2) * 0.25; return box(w, 0.012, 0.09, fieldMat.unread, -0.3 + w / 2, 0.036, z, g); });
    return { g, fields };
  });
  const values = SLIPS[0].values.map(() => { const m = tag(LA); m.userData.with = kept204.g; return m; });
  const record = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.05, 48), M.ink);
  record.position.set(STORE_X, STACK_BASE + 0.025, 0); record.castShadow = true; LA.add(record);
  const colV = V(0, 0, 0), toV = V(0, 0, 0);
  // Voucher 204 is scanned, 0 to 1.9, read, 2 to 4, checked by a person, 4 to 6.1, and saved, 6.5 to 8.3.
  // Then 205 comes along, is rejected, and goes back to the scanner.
  function updateA(t) {
    // a sheet is pulled into the scanner
    const pull = t < 0.8 ? span(t, 0, 0.8) : span(t, 8.4, 8.9), k = easeInOut(pull);
    feed.visible = pull < 1; lamp.visible = pull > 0 && pull < 1;
    feed.scale.x = 1 - k * 0.95; feed.position.x = 0.45 + k * 0.3 - 0.45 * feed.scale.x; lamp.position.z = lerp(-0.55, 0.55, k);

    // 204 rides the belt to the reader, then to the gate, then goes into the database
    let { g, fields } = kept204, p = g.position;
    const x = SPAWN_X + 1.3 * easeInOut(span(t, 0.8, 1.9)) + (READ_X - SPAWN_X - 1.3) * easeInOut(span(t, 2.1, 3)) + (GATE_X - READ_X) * easeInOut(span(t, 4.1, 5));
    const s = span(t, 6.5, 7.5), o = easeInOut(s);
    g.visible = t > 0.8 && s < 1;
    p.set(lerp(x, STORE_X, o), lerp(BELT_Y, STACK_BASE + 0.05, o) + Math.sin(Math.PI * o) * 0.9, 0);
    g.scale.setScalar(1 - 0.35 * o); g.rotation.y = o * Math.PI * 0.5;
    beam.visible = t > 3 && t < 3.3; beam.position.x = READ_X + lerp(-0.4, 0.4, span(t, 3, 3.3));
    // its four values lift off the paper as they're read, stay with it to the gate, and go where it goes
    values.forEach((m, i) => {
      const up = easeOut(span(t, 3.2 + i * 0.12, 3.6 + i * 0.12)), ticked = t > 5.2 + i * 0.3, doubt = i === 3 && !ticked; // the amount may be misread, until a person has checked it
      fields[i].material = !up ? fieldMat.unread : doubt ? fieldMat.flag : fieldMat.read;
      m.userData.set(SLIPS[0].values[i], doubt ? 'flag' : ticked ? 'ok' : '');
      const gone = easeInOut(span(s, i * 0.1, 0.65 + i * 0.1));
      m.position.set(x + fields[i].position.x, BELT_Y + 0.06, fields[i].position.z).lerp(colV.set(x - (camera.aspect < 1 ? 0.6 : 1), 0.8 + (3 - i) * 0.36, 0), up).lerp(toV.set(STORE_X, STACK_BASE, 0), gone);
      m.position.y += Math.sin(Math.PI * gone) * 0.5;
      m.visible = up > 0 && gone < 1; m.scale.setScalar((0.4 + 0.6 * up) * (1 - 0.7 * gone));
    });
    arm.position.y = 0.95 + 0.6 * (easeInOut(span(t, 6.1, 6.5)) - easeInOut(span(t, 8.1, 8.4)));
    record.visible = s === 1; sweepA(span(t, 7.5, 8.3));
    savedTag.userData.set('No. 204 saved', 'ok'); savedTag.visible = s === 1 && t < 8.9;
    savedTag.position.set(STORE_X, STACK_BASE + 0.15 + 0.45 * easeOut(span(t, 7.5, 7.9)), 0);

    // 205: into the tray, a moment there, then back to the scanner
    ({ g, fields } = sentBack); p = g.position;
    const x2 = lerp(SPAWN_X, GATE_X, easeInOut(span(t, 8.9, 9.8))), down = easeInOut(span(t, 10, 10.7)), b = easeInOut(span(t, 11, 11.9));
    g.visible = t > 8.9 && b < 1;
    p.set(x2, BELT_Y, 0).lerp(toV.set(BIN.x, 0.14, BIN.z), down).lerp(toV.set(FEED.x, FEED.y + 0.2, 0), b);
    p.y += Math.sin(Math.PI * down) * 0.5 + Math.sin(Math.PI * b) * 1.1;
    g.rotation.set(0, down * 0.2 * (1 - b), -0.5 * b); g.scale.setScalar(1 - down * 0.18);
    fields.forEach((f, i) => { f.material = x2 < READ_X ? fieldMat.unread : i === 3 ? fieldMat.flag : fieldMat.read; });
    backTag.userData.set(b > 0 ? 'No. 205: scan again' : 'No. 205 rejected', 'flag');
    backTag.visible = t > 9.8 && b < 1; backTag.position.copy(p); backTag.position.y += 0.5;

    stripe.offset.x = -(x + x2) * (22 / 7.6); // the belt moves with what's on it
  }

  /* ---------- 2. AJSMGPT: a question goes out by a verified route, and the rows come back ---------- */
  const B = island(X[1]), LB = live(B);
  kiosk(B, -3.8);
  const routerMat = mat(C.metal, { roughness: 0.42, metalness: 0.35 });
  {
    const g = group(B, -1.6);
    disc(0.6, 0.08, M.dark, 0, 0.04, 0, g); disc(0.5, 0.62, routerMat, 0, 0.4, 0, g); disc(0.46, 0.06, M.dark, 0, 0.73, 0, g); disc(0.5, 0.14, routerMat, 0, 0.82, 0, g);
    for (const z of [-1, 0, 1]) { const out = group(g, 0, 0.34, 0); out.rotation.y = -z * 0.95; rod(0.1, 0.16, M.steel, 0.52, 0, 0, out, 'x'); rod(0.065, 0.18, M.rubber, 0.53, 0, 0, out, 'x'); }
    label('Route', 1.2, { parent: g, y: 0.42, z: 0.515 });
    fuse(g);
  }
  // the dial turns to the lane a question takes
  const dial = group(B, -1.6, 0.9, 0);
  disc(0.4, 0.06, M.dark, 0, 0.02, 0, dial);
  stroke(dial, M.paper, 0.058, -0.24, 0, 0.26, 0, 0.06); stroke(dial, M.paper, 0.058, 0.28, 0, 0.1, -0.16, 0.06); stroke(dial, M.paper, 0.058, 0.28, 0, 0.1, 0.16, 0.06);
  fuse(dial);
  const lanes = [-1.3, 0, 1.3].map((z) => box(3.0, 0.1, 0.26, mat(C.lane), 0.4, 0.3, z, B));
  [-1.3, 0, 1.3].forEach((z) => lane(B, 0.4, z, 3.0, 0.34));
  const TOP_B = dbStack(B, 3.5, 0, 5);
  padlock(B, 3.5, 1.08, 0.88);
  label('read-only', 1.4, { parent: LB, x: 3.5, y: 0.05, z: 1.5, flat: true, color: '#a3a7b0', size: 64 });
  floorTitle(B, 'AJSMGPT');
  const ROUTES = ['purchases by material', 'stock by item', 'open orders'];
  ROUTES.forEach((r, i) => label(r, 2.6, { parent: LB, x: 0.4, y: 0.357, z: [-1.3, 0, 1.3][i], flat: true, size: 34, color: '#c9ccd3' }));
  const ASKED = 'Last 5 steel purchases', LANE = 0;
  const path = (...p) => new THREE.CatmullRomCurve3(p.map((v) => V(...v)), false, 'centripetal');
  const toRouter = path([-3.8, 1.1, 0.3], [-2.7, 2.1, 0.1], [-1.6, 2, 0]), along = path([-1.6, 2, 0], [-0.9, 0.9, -1.3], [1.7, 0.85, -1.3]);
  const qTag = tag(LB), aTag = tag(LB), sweepB = sweep(LB, 3.5, TOP_B), store = V(3.5, TOP_B, 0), spot = V(0, 0, 0);
  aTag.userData.set('5 purchases found', 'ok');
  const typed = sign(LB, 0.9625, 0.15, 640, (g, w, h, text) => { // over the kiosk's input field
    g.fillStyle = '#232833'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ededeb'; g.font = `400 ${h * 0.54}px "Clash Grotesk", sans-serif`; g.textBaseline = 'middle'; g.fillText(text, h * 0.25, h * 0.53);
    g.fillStyle = '#2f5cff'; g.fillRect(h * 0.32 + g.measureText(text).width, h * 0.2, h * 0.07, h * 0.6);
  });
  typed.position.set(-3.8, 0.395, 0.49);
  const rows = [0, 1, 2, 3, 4].map(() => { const g = group(LB); box(0.62, 0.03, 0.22, M.paper, 0, 0, 0, g); box(0.22, 0.012, 0.05, M.ink, -0.14, 0.02, 0, g); box(0.14, 0.012, 0.05, M.blue, 0.18, 0.02, 0, g); return g; });
  // The question is typed, 0 to 1.3, and goes up, to 2.1. At the router, 2.3 to 4.2, it's matched to a query, which runs
  // along its lane, 4.6 to 6.3, and into the database, which is read, 6.7 to 8, and the rows come out, 8 to 9.3.
  function updateB(t) {
    typed.userData.set(ASKED.slice(0, Math.ceil(ASKED.length * span(t, 0.1, 1.3))));
    dial.rotation.y = 0.95 * easeInOut(span(t, 3.2, 3.8)); // turns to the lane it takes
    const matched = t > 3.8, go = easeInOut(span(t, 6.7, 7.2));
    qTag.visible = t > 1.3 && go < 1;
    qTag.userData.set(matched ? 'Query: ' + ROUTES[LANE] : ASKED, matched ? 'ok' : '');
    if (t < 4.4) toRouter.getPointAt(0.35 * easeInOut(span(t, 1.3, 2.1)) + 0.65 * easeInOut(span(t, 2.3, 3.1)), qTag.position);
    else along.getPointAt(easeInOut(span(t, 4.6, 6.2)), qTag.position).lerp(store, go);
    qTag.scale.setScalar(0.6 + 0.4 * easeOut(span(t, 1.3, 1.6)) - 0.5 * go);
    lanes[LANE].material.color.setHex(t > 4.6 && t < 7.2 ? C.blue : C.lane);
    sweepB(span(t, 7.2, 8));
    rows.forEach((r, i) => { // the rows it found come out and line up beside the database
      const f = easeInOut(span(t, 8 + i * 0.12, 8.6 + i * 0.12));
      r.visible = f > 0; r.rotation.x = 0.7 * f; r.scale.setScalar(0.4 + 0.9 * f);
      r.position.copy(store).lerp(spot.set(1.9, 1.5 - i * 0.25, 0.6), f); r.position.y += Math.sin(Math.PI * f) * 0.4;
    });
    const a = easeOut(span(t, 9, 9.3));
    aTag.visible = a > 0; aTag.position.set(1.9, 1.75 + 0.1 * a, 0.6); aTag.scale.setScalar(0.6 + 0.4 * a);
  }

  /* ---------- 3. Estimation AI: files are read, grouped by number, checked and saved ---------- */
  const Cg = island(X[2]), LC = live(Cg);
  const kinds = ['Estimate', 'Mixing sheet', 'Purchase order'].map((k) => new THREE.MeshStandardMaterial({ map: pageTexture(k), roughness: 0.9 }));
  gantry(Cg, 0.2, 4.6, 2.0, 'Check', 3);
  tray(Cg, -3.6, 0, 3.4, 4.3);
  [-1.4, 0, 1.4].forEach((z) => tray(Cg, 0.2, z, 1.6, 1.2));
  const TOP_C = dbStack(Cg, 3.7, 0, 4);
  floorTitle(Cg, 'Estimation AI');
  const plates = [-1.4, 0, 1.4].map((z) => box(1.5, 0.04, 1.1, mat(C.lane), 0.2, 0.06, z, Cg));
  const NUM = ['118', '119', '121'], sheets = [];
  for (let gi = 0; gi < 3; gi++) for (let ki = 0; ki < 3; ki++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.92), [M.paper, M.paper, kinds[ki], M.paper, M.paper, M.paper]);
    m.castShadow = m.receiveShadow = true; LC.add(m);
    const seed = sheets.length, late = seed === 8, turn = [0, 3, 6, 1, 4, 7, 2, 5].indexOf(seed); // 121's purchase order comes later
    sheets.push({ m, gi, tag: tag(LC),
      in: late ? 6.4 : seed * 0.1, go: late ? 7.1 : 2.1 + turn * 0.4, out: 8.3 + gi * 0.9 + ki * 0.06,
      a: V(-3.6 + Math.sin(seed * 12.9) * 1.1, 0.08 + (seed % 8) * 0.03, Math.cos(seed * 7.3) * 1.5), ar: Math.sin(seed * 3.1) * 1.4,
      b: V(-0.15 + ki * 0.32, 0.11 + ki * 0.03, (gi - 1) * 1.4) });
    sheets[seed].tag.userData.set(NUM[gi], 'ok');
  }
  const groupTags = NUM.map(() => tag(LC)), dest = V(0, 0, 0);
  const eye = box(0.04, 0.012, 4.1, lit, 0.2, 0.2, 0, LC); // the line of light that reads the files
  // Files drop in, 0 to 1. Each is read and grouped, 2 to 5.3. The light checks the groups, 5.3 to 5.9. 121's order
  // arrives, 6.4 to 7.8. Then the groups are saved one by one, from 8.3.
  const saving = (i) => 8.3 + i * 0.9;
  function updateC(t) {
    const good = (i) => (i < 2 ? t > 5.9 : t > 7.8), saved = (i) => t > saving(i) + 0.5;
    plates.forEach((p, i) => p.material.color.setHex(t < 5.9 || saved(i) ? C.lane : good(i) ? C.blue : C.flag));
    groupTags.forEach((m, i) => { // its number goes with its files, and stays until the next group is saved
      const o = easeInOut(span(t, saving(i), saving(i) + 0.8));
      m.visible = t > 5.9 && (i === 2 || t < saving(i + 1) + 0.5);
      m.userData.set(good(i) ? NUM[i] + (o > 0.5 ? ' saved' : ' complete') : NUM[i] + ': order missing', good(i) ? 'ok' : 'flag');
      m.position.set(0.5, 0.75, (i - 1) * 1.4).lerp(dest.set(3.7, TOP_C + 0.6, 0), o);
    });
    eye.visible = t > 5.3 && t < 5.9; eye.position.x = lerp(-0.6, 1, span(t, 5.3, 5.9));
    for (const s of sheets) {
      const p = s.m.position, d = easeOut(span(t, s.in, s.in + 0.35)), g = easeInOut(span(t, s.go, s.go + 0.55)), o = easeInOut(span(t, s.out, s.out + 0.65));
      p.lerpVectors(s.a, s.b, g);
      p.y += (1 - d) * 1.8 + Math.sin(Math.PI * g) * 0.75;
      s.m.rotation.y = lerp(s.ar, 0, g);
      if (o > 0) { p.x = lerp(s.b.x, 3.7, o); p.z = lerp(s.b.z, 0, o); p.y = s.b.y + Math.sin(Math.PI * o) * 1.2 + o * 1.1; }
      s.m.scale.setScalar(1 - o * 0.6);
      s.m.visible = t > s.in && o < 1;
      s.tag.visible = g > 0.2 && g < 1; s.tag.position.copy(p); s.tag.position.y += 0.4; // the number read from it
    }
  }

  /* ---------- 4. AJSM files assistant: a quote, or "not found" ---------- */
  const D = island(X[3]), LD = live(D);
  const ring = new THREE.Group(); ring.position.set(0, 1.3, -0.8); D.add(ring);
  const pages = [];
  const quoteMat = new THREE.MeshBasicMaterial({ color: C.blue, transparent: true, opacity: 0.45, depthWrite: false });
  const pageMats = ['Purchase order', 'Estimate', 'Mixing sheet'].map((k) => new THREE.MeshStandardMaterial({ map: pageTexture(k), roughness: 0.9 }));
  const pageGeo = new THREE.BoxGeometry(0.72, 0.96, 0.008); // thin, so it reads the right way round from both sides
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(pageGeo, pageMats[i % 3]);
    const ang = (i / 22) * Math.PI * 2;
    const home = V(Math.cos(ang) * 2.6, Math.sin(i * 2.1) * 0.35, Math.sin(ang) * 2.6);
    m.position.copy(home); m.lookAt(0, home.y, 0); m.castShadow = true;
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.085), quoteMat);
    q.position.set(0, -0.285, 0.008); q.visible = false; m.add(q);
    const q2 = q.clone(); q2.position.z = -0.008; q2.rotation.y = Math.PI; m.add(q2);
    ring.add(m); pages.push({ m, home, q: [q, q2], hq: m.quaternion.clone() });
  }
  { // the turntable under the ring of pages
    const g = group(D, 0, 0, -0.8);
    disc(2.1, 0.08, M.dark, 0, 0.04, 0, g); disc(1.9, 0.06, M.metal, 0, 0.1, 0, g); disc(0.34, 0.1, M.dark, 0, 0.17, 0, g); rod(0.07, 1.0, M.steel, 0, 0.6, 0, g); disc(0.16, 0.1, M.metal, 0, 1.12, 0, g);
    for (let i = 0; i < 12; i++) rod(0.04, 0.03, M.steel, Math.cos((i * Math.PI) / 6) * 1.7, 0.14, Math.sin((i * Math.PI) / 6) * 1.7, g);
    fuse(g);
  }
  { // the search bar, with a magnifier at its end
    const g = group(D, 0, 0, 2.2);
    box(3.8, 0.12, 1.0, M.dark, 0, 0.06, 0, g); box(3.6, 0.2, 0.8, M.paper, 0, 0.12, 0, g);
    const ring2 = add(new THREE.TorusGeometry(0.15, 0.035, 10, 28), M.ink, 1.44, 0.25, -0.06, g); ring2.rotation.x = Math.PI / 2;
    stroke(g, M.ink, 0.235, 1.55, 0.06, 1.66, 0.18, 0.06);
    fuse(g);
  }
  const query = sign(LD, 2.9, 0.4, 300, (g, w, h, text) => {
    g.font = `500 ${h * 0.5}px "Clash Grotesk", sans-serif`; g.textBaseline = 'middle'; g.fillStyle = text ? '#2b2f37' : '#8f9299';
    g.fillText(text || 'Ask your files', h * 0.2, h * 0.53);
    g.fillStyle = '#2f5cff'; g.fillRect(h * 0.28 + (text ? g.measureText(text).width : 0), h * 0.14, h * 0.07, h * 0.74);
  });
  query.rotation.x = -Math.PI / 2; query.position.set(-0.25, 0.229, 2.2);
  floorTitle(D, 'AJSM files assistant', -5.2);
  const ASK = 'Total payable on PO 118?', PICK = 6, askTag = tag(LD), ansTag = tag(LD), srcTag = tag(LD);
  askTag.userData.set(ASK); ansTag.userData.set('Found: 41,300.00', 'ok'); srcTag.userData.set('po-118.pdf, page 2');
  const front = V(0, 0, 0), tmpQ = new THREE.Quaternion(), camQ = new THREE.Quaternion();
  // The question is typed, 0 to 1.3, and goes up to the files, to 2.5, which are read one by one, 2.6 to 4.8. The right one
  // comes forward, 5.1 to 5.8, and then the answer.
  function updateD(t) {
    query.userData.set(ASK.slice(0, Math.ceil(ASK.length * span(t, 0.1, 1.3))));
    const up = 0.3 * easeInOut(span(t, 1.4, 1.9)) + 0.7 * easeInOut(span(t, 2, 2.6));
    askTag.visible = t > 1.4 && t < 2.6;
    askTag.position.set(0, lerp(0.5, 1.6, up) + Math.sin(Math.PI * up) * 0.5, lerp(2.2, -0.6, up)); askTag.scale.setScalar(1 - 0.5 * up);
    ring.rotation.y = easeInOut(span(t, 2.6, 4.8)) * 1.5;
    const wave = span(t, 2.6, 4.8) * 26 - 2, fwd = easeInOut(span(t, 5.1, 5.8)); // three files at a time step out of the ring to be read
    ring.worldToLocal(D.localToWorld(front.set(0, 1.6, 2.0)));
    camQ.copy(ring.getWorldQuaternion(tmpQ).invert()).multiply(camera.quaternion);
    pages.forEach((p, i) => {
      const k = i === PICK ? fwd : 0, read = Math.max(0, 1 - Math.abs(i - wave) / 1.8);
      p.q.forEach((m) => { m.visible = k > 0.95 || read > 0.2; });
      p.m.position.lerpVectors(p.home, front, k).addScaledVector(p.home, read * 0.22);
      p.m.quaternion.copy(p.hq).slerp(camQ, k);
      p.m.scale.setScalar(1 + k * 0.7 + read * 0.15);
    });
    // the answer, and the file it rests on: beside the page, or above it on a phone
    const e = easeOut(span(t, 6, 6.4)), phone = camera.aspect < 1;
    ansTag.visible = e > 0; srcTag.visible = t > 6.5;
    ansTag.position.set(phone ? 0 : lerp(0.5, 1.7, e), phone ? 2.95 : lerp(1.2, 1.5, e), 2.2);
    srcTag.position.set(phone ? 0 : 1.7, phone ? 2.6 : 1.1, 2.2);
  }

  /* ---------- putting a system together: its parts rise out of the floor and lock into place ---------- */
  const islands = [A, B, Cg, D], sims = [updateA, updateB, updateC, updateD];
  const TAKES = 1.15, SPREAD = 1.45, BUILT = TAKES + SPREAD; // seconds for one part, between the first and the last, and in all
  const hash = (n) => { const x = Math.sin(n * 91.7) * 4373.1; return (x - Math.floor(x)) * 2 - 1; };
  // a merged machine split back into a few big parts, each carrying the small ones nearest to it
  function split(src) {
    const boxes = src.map((s) => { if (!s.geometry.boundingBox) s.geometry.computeBoundingBox(); return s.geometry.boundingBox.clone().applyMatrix4(s.matrix); });
    const size = V(0, 0, 0), mid = V(0, 0, 0), volume = boxes.map((b) => { b.getSize(size); return size.x * size.y * size.z; });
    const seeds = src.map((_, i) => i).sort((a, b) => volume[b] - volume[a]).slice(0, 6), parts = new Map(seeds.map((i) => [i, []]));
    src.forEach((s, i) => {
      boxes[i].getCenter(mid);
      parts.get(seeds.includes(i) ? i : seeds.reduce((best, k) => (boxes[k].distanceToPoint(mid) < boxes[best].distanceToPoint(mid) ? k : best))).push(s);
    });
    return [...parts].map(([i, list]) => {
      const g = new THREE.Group(), by = new Map(); boxes[i].getCenter(g.position);
      const shift = new THREE.Matrix4().makeTranslation(-g.position.x, -g.position.y, -g.position.z);
      list.forEach((s) => by.set(s.material, [...(by.get(s.material) ?? []), [s.geometry, shift.clone().multiply(s.matrix)]]));
      by.forEach((ps, m) => add(merge(ps), m, 0, 0, 0, g));
      return g;
    });
  }
  const builds = islands.map((isl, n) => {
    const parts = [], whole = [];
    for (const o of [...isl.children]) {
      if (o === isl.userData.live || o.material?.transparent) continue; // the lettering on the floor is always there
      const pieces = o.userData.src ? split(o.userData.src) : null;
      if (pieces) { whole.push(...o.children); o.add(...pieces); }
      for (const p of pieces ?? [o]) {
        const i = n * 50 + parts.length, home = p.position.clone(), out = pieces ? V(home.x, 0, home.z) : V(0, 0, 0);
        if (out.length() < 0.2) out.set(hash(i), 0, hash(i + 0.5));
        out.setLength(0.9 + 0.4 * hash(i + 0.2)).setY(1.1 + 0.5 * hash(i + 0.7));
        parts.push({ p, home, out, only: !!pieces, tilt: pieces && [hash(i + 0.1) * 0.6, hash(i + 0.3) * 0.9, hash(i + 0.4) * 0.6], order: o.position.x + (pieces ? home.x * 0.3 + home.y * 0.8 : home.y) });
      }
    }
    parts.sort((a, b) => a.order - b.order).forEach((q, i, all) => { q.delay = (i / (all.length - 1)) * SPREAD; });
    return { t: reduce ? BUILT : -n * 0.4, shown: null, parts, whole, live: isl.userData.live };
  });
  function build(b, to, step) { // returns true once it's whole
    b.t = reduce ? BUILT : clamp(to, b.t - step, b.t + step);
    if (b.t === b.shown) return b.t === BUILT;
    b.shown = b.t;
    const done = b.t === BUILT;
    b.live.visible = done;
    b.whole.forEach((o) => { o.visible = done; });
    for (const q of b.parts) {
      const t = span(b.t, q.delay, q.delay + TAKES), rise = easeOut(Math.min(1, t / 0.5)), lock = easeInOut(span(t, 0.42, 1));
      q.p.visible = done ? !q.only : t > 0;
      q.p.position.copy(q.home).addScaledVector(q.out, 1 - lock);
      q.p.position.y -= (1 - rise) * (q.home.y + q.out.y + 2);
      if (q.tilt) q.p.rotation.set(...q.tilt.map((r) => r * (1 - lock)));
    }
    return done;
  }

  // focus: the project in view stays sharp and the others blur. Its card shows every step;
  // then each step gets its own scroll stop that zooms in on that part and blurs the rest.
  // part: [label anchor, short note, centre of the part, radius of what stays sharp, leader length, camera offset]
  const PARTS = [
    { scan: [V(-4.9, 1.95, 0), 'the paper voucher goes in', V(-4.1, 0.9, 0), 1.9, 30, [3.4, 3.8, 7]],
      read: [V(READ_X, 2.05, 0), 'OCR fills in each field', V(READ_X - 0.4, 1.0, 0), 2.4, 84],
      review: [V(GATE_X + 0.7, 2.15, 0), 'a person approves or rejects it', V(GATE_X + 0.8, 1.1, 0), 1.6, 66],
      database: [V(STORE_X, 1.3, 0), 'saved with its history', V(STORE_X, 0.6, 0), 1.9, 40],
      rescan: [V(BIN.x, 0.45, BIN.z - 0.62), 'rejected ones go back', V(BIN.x, 0.2, BIN.z), 1.1, 24, null, () => [sentBack.g, backTag]] },
    { ask: [V(-3.8, 0.95, 0), 'a question in plain words', V(-3.8, 0.8, 0), 1.5, 70, [-1.6, 3, 6], () => [qTag]],
      route: [V(-1.6, 0.95, 0), 'matched to a verified query', V(-1.6, 0.8, 0), 1.6, 30, null, () => [qTag]],
      queries: [V(0.6, 0.4, 1.3), 'tested and released by a person', V(0.4, 0.4, 0), 1.9, 24, null, () => [qTag]],
      database: [V(3.5, 1.6, 0), 'read-only, nothing changes', V(3.5, 0.7, 0), 2.2, 40, null, () => [qTag]] },
    { upload: [V(-5.1, 0.1, -1.6), 'estimates, mixing sheets, POs', V(-3.6, 0.2, 0), 2.1, 40],
      check: [V(0.2, 2.1, 0), 'numbers read, files grouped', V(0.2, 1.0, 0), 2.6, 40],
      held: [V(0.2, 0.1, 1.4), 'waits for its purchase order', V(0.2, 0.1, 1.4), 1.35],
      database: [V(3.7, 1.3, 0), 'saved once a person approves', V(3.7, 0.6, 0), 2, 40] },
    { search: [V(0, 2.3, -0.8), 'every page, scans included', V(0, 1.3, -0.8), 1.0, 0, [-3, 6.5, 12], () => [ring, askTag]],
      ask: [V(0, 0.22, 2.2), 'a question about your files', V(0, 0.1, 2.2), 1.0, 26, null, () => [askTag]],
      answer: [V(0.3, 2.4, 2.0), 'the exact quote, or "not found"', V(0, 1.6, 2.0), 1.0, 36, null, () => [...pages.filter((p) => p.m.scale.x > 1.25).map((p) => p.m), ansTag, srcTag]] },
  ];
  // the opening view looks along the row: across the screen, or up it on a phone
  const opening = matchMedia('(max-width: 860px)').matches ? { look: [10, 0, 1], off: [-31, 18.5, 8], mfy: -0.31 } : { look: [6, 0, 0], off: [-36, 24, 20.8], fx: -0.11, fy: -0.12 };
  const views = [{}], stops = [{ el: $('#top'), ...opening }];
  const P = (x) => ({ look: [x + (opening.mfy ? -0.4 : 0.9), 0.9, 0.2], off: [-3.2, 7.6, 17.5], fx: -0.3 });
  ['#p1', '#p2', '#p3', '#p4'].forEach((q, i) => {
    const el = $(q);
    views.push({ i, el });
    stops.push({ el, ...(i ? P(X[i]) : { look: [-0.4, 0.6, 0.3], off: [10.5, 9.5, 17], fx: -0.22 }) });
    document.querySelectorAll(`[data-for="${el.id}"]`).forEach((st) => {
      const part = PARTS[i][st.dataset.part];
      views.push({ i, el: st, part, id: st.dataset.part });
      stops.push({ el: st, look: [X[i] + part[2].x, part[2].y, part[2].z], off: part[5] ?? [-2.1, 4, 7.6], fx: -0.19, mfy: 0.13 });
    });
  });

  stops.push({ el: $('.plain'), end: true, look: [X[3], 0.9, 0], off: [-7, 9, 18], fx: 0, mfy: 0 });

  // what each view shows never moves, so it's worked out once
  views.forEach((v) => {
    if (v.i === undefined) return;
    const g = islands[v.i], name = (id) => $(`[data-for="${v.el.id}"][data-part="${id}"] h3`).textContent;
    if (v.part) { v.at = g.localToWorld(v.part[0].clone()); v.mid = g.localToWorld(v.part[2].clone()); v.calls = []; }
    else v.calls = Object.entries(PARTS[v.i]).map(([id, p]) => ({ world: g.localToWorld(p[0].clone()), name: name(id), text: p[1], lift: p[4] }));
  });
  const kids = (isl) => isl.children.flatMap((c) => (c === isl.userData.live ? c.children : [c]));
  const bb = new THREE.Box3(), bc = new THREE.Vector3(), bs = new THREE.Vector3();
  // what moves goes in and out of focus as it comes near the part being shown
  function moving(v) {
    islands[v.i].userData.live.children.forEach((c) => { c.userData.sharp = kept.includes(c) || (c.userData.with ?? c).getWorldPosition(bc).distanceTo(v.mid) < v.part[3]; });
  }
  const jump = $('.jump');
  let shownIsland = -1, shownView = null, sinceCheck = 0, kept = [];
  function focus(dt) {
    const v = views[S.active] ?? {}, k = v.i ?? -1, g = islands[k];
    S.blur += ((k >= 0 ? 1 : 0) - S.blur) * Math.min(1, dt * 3);
    S.note(v.part ? v.el : null, v.at, v.part?.[1]);
    S.callouts(v.el, v.calls ?? []);
    // things move slowly, so which of them are in focus is checked ten times a second
    if (g && v.part) moving(v);
    if (v === shownView && (sinceCheck += dt) < 0.1) return;
    shownView = v; sinceCheck = 0;
    islands.forEach((isl, i) => { isl.userData.sharp = i === k; });
    jump.classList.toggle('on', scrollY > 100 && !S.ended);
    jump.querySelectorAll('a').forEach((el, i) => { i === k ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current'); });
    // inside a step only the part in focus stays sharp; big shared pieces like the belt blur too
    if (shownIsland >= 0 && shownIsland !== k) kids(islands[shownIsland]).forEach((c) => { c.userData.sharp = undefined; });
    shownIsland = k;
    kept.forEach((o) => { o.userData.sharp = undefined; });
    if (g) g.children.forEach((c) => {
      if (c === g.userData.live) return;
      if (!v.part) { c.userData.sharp = undefined; return; }
      bb.setFromObject(c); bb.getCenter(bc); bb.getSize(bs);
      const d = bc.distanceTo(v.mid);
      c.userData.sharp = d < v.part[3] && (Math.max(bs.x, bs.y, bs.z) < 5 || d < 0.3);
    });
    // a part can also name pieces that always stay sharp (the turning ring, the page brought forward)
    kept = v.part?.[6]?.() ?? [];
    kept.forEach((o) => { o.userData.sharp = true; });
    if (g && v.part) moving(v);
    else if (g) g.userData.live.children.forEach((c) => { c.userData.sharp = undefined; });
  }

  const firstStep = islands.map((_, i) => views.findIndex((v) => v.i === i && v.part));
  document.documentElement.style.scrollBehavior = 'auto'; // picking a project flies straight to it, not past the others
  S.run(stops, (dt) => {
    const v = views[S.active] ?? { i: 3, part: true }, all = S.active === 0; // the opening view shows all four; past the last one, the last stays
    // follow the scroll softly and never in a rush, so a fast one still shows what happens
    if (reduce) pos = S.active + 0.15;
    else if (Math.abs(S.pos - pos) > 2) { pos = S.pos; speed = 0; } // jumped to a project
    else {
      pos = clamp(pos, S.pos - 0.8, S.pos + 0.8);
      speed = clamp((speed + (S.pos - pos) * 20 * dt) / (1 + 9 * dt), -0.6, 0.6);
      pos += speed * dt;
    }
    const through = clamp(pos - S.active + 0.5, 0, 1); // how far the scroll is through this view
    sims.forEach((sim, i) => {
      const first = v.i === i && !v.part && i > 0; // each comes together on the way in to its first view (the first already has, at the top)
      const whole = all ? build(builds[i], BUILT, dt) : build(builds[i], v.i < i ? 0 : first ? BUILT * span(through, 0, 0.4) : BUILT, dt * 2);
      if (whole) sim(TOLD[i].slice(1).reduce((t, to, j) => t + (to - TOLD[i][j]) * span(pos, firstStep[i] + j - 0.3, firstStep[i] + j + 0.3), 0));
    });
    tags.forEach((m) => { if (m.visible) m.quaternion.copy(camera.quaternion); });
    focus(dt);
  }, 0.2);
}
