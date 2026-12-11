// Shared 3D stage: renderer, lights, materials, helpers, scroll-driven camera, pointer.
import * as THREE from 'three';
import { createModels, studio } from './models.js';
export { THREE };

export const $ = (s) => document.querySelector(s);
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const { clamp, lerp } = THREE.MathUtils;
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const C = { bg: 0x0b0d10, ground: 0x0f1216, belt: 0x1b1f26, metal: 0x485163, dark: 0x1c2028, paper: 0xf2f0ea, unread: 0xcfccc4, ink: 0x2b2f37, blue: 0x2f5cff, flag: 0xff7a1a, lane: 0x252a33 };

// entrances, independent of WebGL
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// back to top, once there's some way to go
const totop = $('.totop'), far = () => totop.classList.toggle('on', scrollY > innerHeight * 0.6);
addEventListener('scroll', far, { passive: true }); far();

export async function createStage() {
  let saved = null; try { saved = sessionStorage.getItem('look'); } catch { /* private mode */ }
  // lite: no graphics chip, so the processor draws everything. Browsers refuse a "fast" context then, or name the software.
  const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  const gpu = probe?.getExtension('WEBGL_debug_renderer_info') ? probe.getParameter(0x9246) : ''; // UNMASKED_RENDERER_WEBGL
  const lite = !probe || /swiftshader|llvmpipe|basic render/i.test(gpu);
  if (lite) document.documentElement.classList.add('lite');
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: !lite, powerPreference: 'high-performance' }); }
  catch { document.documentElement.classList.add('no-webgl'); return null; }
  await Promise.all(['400', '500'].map((w) => document.fonts.load(w + ' 40px "Clash Grotesk"'))).catch(() => {});

  renderer.shadowMap.enabled = !lite; // shadows are the slowest part without a graphics chip
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // the loop decides how often
  const cv = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  scene.fog = new THREE.Fog(C.bg, 12, 30);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0xe4e9ff, 0x0b0d10, lite ? 1.4 : 0.9));
  if (!lite) { scene.environment = studio(renderer); scene.environmentIntensity = 0.7; }
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6); // from behind, so edges stand out from the dark
  if (!lite) scene.add(rim, rim.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), new THREE.MeshLambertMaterial({ color: C.ground }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const mat = (color, o = {}) => lite ? new THREE.MeshLambertMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.05, ...o });
  const M = { unread: mat(0xb9b6ae), paper: mat(C.paper, { roughness: 0.9, envMapIntensity: 0.4 }), metal: mat(C.metal, { roughness: 0.42, metalness: 0.35 }), dark: mat(C.dark, { roughness: 0.55 }), belt: mat(C.belt), blue: mat(C.blue), ink: mat(C.ink), flag: mat(C.flag), lane: mat(C.lane),
    steel: mat(0x6c7482, { roughness: 0.55, metalness: 0.55 }), rubber: mat(0x0e1014, { roughness: 0.95 }), glass: mat(0x10141c, { roughness: 0.12, metalness: 0.4 }) };
  const pagesMade = {}; // equal pages share one texture
  function textTexture(draw, w = 512, h = 128) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = lite ? 4 : renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  function label(text, width, { color = '#ededeb', size = 78, align = 'center', parent, x = 0, y = 0, z = 0, flat = false, fog = true } = {}) {
    const map = textTexture((g, w, h) => {
      g.fillStyle = color;
      const font = (px) => { g.font = `500 ${px}px "Clash Grotesk", sans-serif`; };
      font(size * 2);
      const tw = g.measureText(text).width; if (tw > w - 16) font((size * 2 * (w - 16)) / tw); // long names shrink to fit
      g.textAlign = align; g.textBaseline = 'middle';
      g.fillText(text, align === 'center' ? w / 2 : 16, h / 2 + 8);
    }, 1024, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog }));
    m.position.set(x, y, z);
    if (flat) m.rotation.x = -Math.PI / 2;
    if (parent) parent.add(m);
    return m;
  }
  // a printed page with a table and a total at the bottom (made-up figures)
  const PAGES = {
    'Purchase order': [['Cement, 40 bags', '18,000.00'], ['Sand, 3 loads', '9,300.00'], ['Steel rods', '14,000.00'], 'Total payable', '41,300.00'],
    Estimate: [['Wall plaster', '22,400.00'], ['Floor tiles', '31,750.00'], ['Labour', '12,000.00'], 'Total', '66,150.00'],
    'Mixing sheet': [['Cement', '240 kg'], ['Sand', '330 kg'], ['Water', '120 l'], 'Batches', '6'],
  };
  const pageTexture = (kind, tint = '#f2f0ea') => pagesMade[kind + tint] ??= textTexture((g, w, h) => {
    const [a, b, c, name, sum] = PAGES[kind], font = (n, px) => { g.font = `${n} ${px}px "Clash Grotesk", sans-serif`; };
    const right = (t, y) => { g.textAlign = 'right'; g.fillText(t, w - 36, y); g.textAlign = 'left'; };
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2f37'; font(500, 50); g.fillText(kind, 36, 84);
    g.fillStyle = '#b9b6ae'; g.fillRect(36, 116, 190, 12); g.fillRect(36, 140, 130, 12); g.fillRect(w - 126, 116, 90, 12);
    g.fillStyle = '#dedbd3'; g.fillRect(36, 190, w - 72, 46);
    g.fillStyle = '#2b2f37'; font(500, 26); g.fillText('Item', 50, 222); right('Amount', 222);
    font(400, 30);
    [a, b, c].forEach(([t, n], i) => { const y = 286 + i * 64; g.fillStyle = '#2b2f37'; g.fillText(t, 50, y); right(n, y); g.fillStyle = '#d3d0c8'; g.fillRect(36, y + 22, w - 72, 2); });
    g.fillStyle = '#2b2f37'; g.fillRect(36, 462, w - 72, 4); font(500, 34); g.fillText(name, 50, 520); right(sum, 520);
    g.fillStyle = '#b9b6ae'; g.fillRect(36, 580, 150, 10);
  }, 480, 640);
  const models = createModels({ M, label, textTexture, lite });
  function island(x) { const g = new THREE.Group(); g.position.x = x; scene.add(g); return g; }

  // pointer: ndc over the canvas, drag to turn, tap callbacks, parallax
  const ndc = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();
  let onCanvas = false, yaw = 0, yawTarget = 0, drag = null;
  const px = new THREE.Vector2(), pxTarget = new THREE.Vector2(), taps = [];
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    onCanvas = e.target === cv;
    if (fine && !reduce) pxTarget.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    if (drag && Math.abs(e.clientX - drag.x) > 6) { drag.moved = true; yawTarget = clamp(drag.yaw - (e.clientX - drag.x) * 0.006, -0.9, 0.9); }
  });
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, yaw: yawTarget, moved: false }; onCanvas = true; });
  addEventListener('pointerup', (e) => {
    if (drag && !drag.moved && e.target === cv) { ray.setFromCamera(ndc, camera); taps.forEach((f) => f(ray)); }
    drag = null;
  });
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();

  /* focus: objects marked sharp (obj.userData.sharp = true, inherited by children) stay crisp and the rest
     blurs and darkens as api.blur goes from 0 to 1. Each mesh eases between the two, so focus crossfades. */
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quadScene.add(quad);
  const filter = (uniforms, body) => new THREE.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 vUv; ' + body, depthTest: false, depthWrite: false,
  });
  const rt = (o) => new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace, ...o });
  // weighted-out colours are tiny numbers: in 8 bits they'd come back blue-green while a part goes in or out of focus
  const fineColour = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some((x) => renderer.getContext().getExtension(x)) ? { type: THREE.HalfFloatType, colorSpace: THREE.NoColorSpace } : {};
  // the blur works at a quarter of the size: it's soft anyway, and far cheaper
  const rtFull = rt(), rtMask = rt({ colorSpace: THREE.NoColorSpace }), [rtA, rtLight, rtHeavy] = [0, 1, 2].map(() => rt({ depthBuffer: false, ...fineColour }));
  // the sharp parts are weighted out before blurring, so they leave no halo around themselves
  const weighMat = filter({ tex: rtFull.texture, mask: rtMask.texture, px: new THREE.Vector2() }, `uniform sampler2D tex, mask; uniform vec2 px;
    vec4 at(vec2 p) { float k = max(1. - smoothstep(0., .3, texture2D(mask, p).r), .004); return vec4(texture2D(tex, p).rgb * k, k); }
    void main() { gl_FragColor = (at(vUv + px) + at(vUv - px) + at(vUv + px * vec2(1., -1.)) + at(vUv - px * vec2(1., -1.))) * .25; }`);
  const blurMat = filter({ tex: null, dir: new THREE.Vector2() }, `uniform sampler2D tex; uniform vec2 dir;
    void main() {
      vec4 c = texture2D(tex, vUv) * 0.227027;
      c += (texture2D(tex, vUv + dir * 1.3846) + texture2D(tex, vUv - dir * 1.3846)) * 0.316216;
      c += (texture2D(tex, vUv + dir * 3.2308) + texture2D(tex, vUv - dir * 3.2308)) * 0.070270;
      gl_FragColor = c;
    }`);
  const mixMat = filter({ full: rtFull.texture, mask: rtMask.texture, light: rtLight.texture, heavy: rtHeavy.texture, w: 0, bg: new THREE.Color().setHex(C.bg, THREE.LinearSRGBColorSpace) },
    `uniform sampler2D full, mask, light, heavy; uniform float w; uniform vec3 bg;
    void main() {
      float b = w * (1. - texture2D(mask, vUv).r);
      vec4 l = texture2D(light, vUv), h = texture2D(heavy, vUv); l.a = max(l.a, .004); h.a = max(h.a, .004);
      vec3 near = mix(texture2D(full, vUv).rgb, l.rgb / l.a, min(b * 2., 1.));
      gl_FragColor = vec4(mix(near, h.rgb / h.a, max(b * 2. - 1., 0.)), 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, bg, .6 * b); // fade toward the page colour
    }`);
  // the mask: every mesh drawn flat in its own sharpness, labels by their letters only
  const maskMat = new THREE.ShaderMaterial({
    uniforms: { s: { value: 0 }, map: { value: null }, cut: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform float s, cut; varying vec2 vUv; void main() { gl_FragColor = vec4(vec3(s), cut > .5 ? texture2D(map, vUv).a : 1.); }',
    transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
  });
  const gl = renderer.getContext();
  let layered = false;
  function maskHook(r, sc, cam, geo, m) {
    // in focus draws in the near half of the depth range, so nothing blurred in front can cut a hole in it (userData.top: in front of everything)
    if (layered) this.userData.top ? gl.depthRange(0, 0) : this.userData._s > 0.5 ? gl.depthRange(0, 0.5) : gl.depthRange(0.5, 1);
    if (m !== maskMat) return;
    const map = this.material.transparent && this.material.map;
    m.uniforms.s.value = this.userData._s; m.uniforms.map.value = map || null; m.uniforms.cut.value = map ? 1 : 0;
    m.uniformsNeedUpdate = true;
  }
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
  function blurPass(tex, target, dx, dy) { blurMat.uniforms.tex.value = tex.texture; blurMat.uniforms.dir.value.set(dx, dy); pass(blurMat, target); }
  const bufSize = new THREE.Vector2();
  let endBlur = 0; // the last stop of a page: everything blurs behind the closing words
  function render(dt) {
    endBlur += ((api.ended ? 1 : 0) - endBlur) * Math.min(1, dt * 3);
    const w = Math.min(1, api.blur + endBlur), k = 1 - Math.exp(-dt * 5), hide = TIERS[tier].noBlur && w > 0.5;
    scene.traverse((o) => {
      const u = o.userData;
      u._sharp = !api.ended && (u.sharp ?? o.parent?.userData._sharp ?? false);
      const seen = u._seen; u._seen = o.visible && (o.parent?.userData._seen ?? true);
      if (!o.isMesh) return;
      if (u._seen && !seen) u._s = +u._sharp; // something that has just appeared is in or out of focus at once
      if (o.onBeforeRender !== maskHook) { o.onBeforeRender = maskHook; u._s = +u._sharp; }
      u._s += (u._sharp - u._s) * k;
      o.layers.set(hide && u._s < 0.5 && o !== ground ? 1 : 0); // no blur: what's out of focus is hidden instead (layer 1 isn't drawn)
    });
    if (w < 0.02 || reduce || TIERS[tier].noBlur) renderer.render(scene, camera); else composite(w);
  }
  function composite(w) {
    renderer.getDrawingBufferSize(bufSize);
    if (rtFull.width !== bufSize.x || rtFull.height !== bufSize.y) {
      rtFull.setSize(bufSize.x, bufSize.y); rtMask.setSize(bufSize.x, bufSize.y); // the mask draws the sharp edges, so it needs every pixel
      [rtA, rtLight, rtHeavy].forEach((t) => t.setSize(bufSize.x >> 2, bufSize.y >> 2));
      weighMat.uniforms.px.value.set(1 / bufSize.x, 1 / bufSize.y);
    }
    const draw = (t) => { layered = true; renderer.setRenderTarget(t); renderer.render(scene, camera); layered = false; gl.depthRange(0, 1); };
    draw(rtFull);
    const bg = scene.background; scene.background = null; scene.overrideMaterial = maskMat;
    draw(rtMask);
    scene.background = bg; scene.overrideMaterial = null;
    const blur = (from, to, via, r) => { blurPass(from, via, r / via.width, 0); blurPass(via, to, 0, r / via.height); };
    pass(weighMat, rtA);
    blur(rtA, rtLight, rtHeavy, 1.1); blur(rtLight, rtHeavy, rtA, 2.05); // widening, so no grid shows
    mixMat.uniforms.w.value = w; pass(mixMat, null);
  }

  /* quality: the picture is drawn at twice the screen's resolution where the machine keeps up. If frames come
     too slowly it steps down, but never below the screen's own resolution, so text stays sharp.
     Only a machine with no graphics chip gets the last, lite level. */
  const dpr = (most) => Math.min(Math.max(devicePixelRatio, 1), most);
  const TIERS = [{ dpr: 2, samples: 4, shadowEvery: 1, shadow: 2048 }, { dpr: dpr(1.5) * (devicePixelRatio < 1.5 ? 1.5 : 1), samples: 2, shadowEvery: 1 },
    { dpr: dpr(1.5), samples: 4, shadowEvery: 2 }, { dpr: dpr(1.25), samples: 2, shadowEvery: 3 }, { dpr: 0.75, samples: 0, shadowEvery: 6, noBlur: true }];
  const LAST = lite ? 4 : 3;
  let tier = 0, from = null, held = saved?.endsWith('h') ?? false, winT = 0, winN = 0, settle = 1.2, nFrame = 0;
  function setTier(n) {
    tier = n;
    renderer.setPixelRatio(TIERS[n].dpr);
    sun.shadow.mapSize.setScalar(TIERS[n].shadow ?? 1024); sun.shadow.map?.dispose(); sun.shadow.map = null;
    [rtFull, rtMask].forEach((t) => { t.samples = TIERS[n].samples; t.dispose(); });
    try { sessionStorage.setItem('look', n + (held ? 'h' : '')); } catch { /* private mode */ }
    settle = 0.6; winT = winN = 0;
  }
  setTier(lite ? LAST : saved !== null ? clamp(parseInt(saved) || 0, 0, LAST) : navigator.hardwareConcurrency <= 4 ? 2 : 0);
  function watch(sec) { // sec: how long the last frame took
    if (sec > 1) { settle = 1; winT = winN = 0; return; } // back from another tab
    if ((settle -= sec) > 0) return;
    winT += sec; winN++;
    if (winT < 1.2) return;
    const avg = winT / winN; winT = winN = 0;
    if (held ? avg < 1 / 20 : avg <= 1 / 45) return;
    from ??= { tier, avg };
    if (tier < LAST) setTier(Math.min(LAST, tier + (avg > 0.05 ? 2 : 1)));
    // the lowest level isn't clearly faster, so the drawing was never what slowed it: go back and stay sharp
    else if (!held && from.tier < LAST && avg > from.avg * 0.75) { held = true; setTier(from.tier); }
  }
  // draw everything once, off-screen parts too, so nothing has to be prepared mid-scroll
  function warmUp() {
    const culled = [];
    scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    renderer.shadowMap.needsUpdate = true;
    render(0); composite(1); renderer.setRenderTarget(null); renderer.render(scene, camera);
    culled.forEach((o) => { o.frustumCulled = true; });
  }

  /* note: a thin line from a section's heading to a point in the scene, with a short label there */
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'notes'); svg.setAttribute('aria-hidden', 'true');
  const nG = svg.appendChild(document.createElementNS(NS, 'g')), cG = svg.appendChild(document.createElementNS(NS, 'g'));
  nG.style.opacity = cG.style.opacity = 0;
  const nLine = nG.appendChild(document.createElementNS(NS, 'line'));
  const nDot = nG.appendChild(document.createElementNS(NS, 'circle')); nDot.setAttribute('r', 4);
  const nTag = nG.appendChild(document.createElementNS(NS, 'g')); nTag.setAttribute('class', 'tag');
  const nBg = nTag.appendChild(document.createElementNS(NS, 'rect'));
  const nText = nTag.appendChild(document.createElementNS(NS, 'text'));
  const place = (r, bb, px, py) => { r.setAttribute('x', bb.x - px); r.setAttribute('y', bb.y - py); r.setAttribute('width', bb.width + px * 2); r.setAttribute('height', bb.height + py * 2); };
  let nKey = '';
  document.fonts.addEventListener?.('loadingdone', () => { nKey = ''; calls.forEach((c) => { c.key = ''; }); });
  // fade with how far the section's words are from the middle of the screen
  const centred = (el) => { const r = (el.querySelector('.block') ?? el).getBoundingClientRect(); return Math.max(0, 1 - (Math.abs(r.top + r.height / 2 - innerHeight / 2) / (innerHeight / 2)) * 2.2); };
  $('.stage').appendChild(svg);
  const nPt = new THREE.Vector3();
  let right = false;
  function note(el, world, text) {
    const seen = el && world && innerWidth > 860 ? centred(el) : 0;
    nG.style.opacity = seen;
    if (!seen) return;
    const h = el.querySelector('h2, h3').getBoundingClientRect(), b = el.querySelector('.block').getBoundingClientRect(), cr = cv.getBoundingClientRect();
    nPt.copy(world).project(camera);
    const x2 = cr.left + ((nPt.x + 1) / 2) * cr.width, y2 = cr.top + ((1 - nPt.y) / 2) * cr.height;
    if (!isFinite(x2 + y2)) { nG.style.opacity = 0; return; }
    nLine.setAttribute('x1', b.right + 28); nLine.setAttribute('y1', h.top + h.height / 2); nLine.setAttribute('x2', x2); nLine.setAttribute('y2', y2);
    nDot.setAttribute('cx', x2); nDot.setAttribute('cy', y2);
    right = x2 > cr.left + cr.width * (right ? 0.68 : 0.74); // notes near the right edge read leftwards, without flickering between sides
    if (nKey !== text + right) {
      nKey = text + right;
      nText.textContent = text; nText.setAttribute('text-anchor', right ? 'end' : 'start'); nText.setAttribute('x', right ? -12 : 12); nText.setAttribute('y', -26);
      place(nBg, nText.getBBox(), 8, 5);
    }
    nTag.setAttribute('transform', `translate(${x2} ${y2})`);
  }

  /* callouts: a short description pinned above each step of a model, on a small vertical leader */
  const calls = [];
  function callouts(el, items) {
    const seen = el && items.length && innerWidth > 860 ? centred(el) : 0;
    cG.style.opacity = seen;
    if (!seen) return;
    while (calls.length < items.length) {
      const g = cG.appendChild(document.createElementNS(NS, 'g'));
      const c = { g, line: g.appendChild(document.createElementNS(NS, 'line')), dot: g.appendChild(document.createElementNS(NS, 'circle')),
        tag: g.appendChild(document.createElementNS(NS, 'g')), key: '', shift: 0 };
      c.bg = c.tag.appendChild(document.createElementNS(NS, 'rect')); c.text = c.tag.appendChild(document.createElementNS(NS, 'text'));
      c.dot.setAttribute('r', 3); c.text.setAttribute('text-anchor', 'middle');
      c.name = c.text.appendChild(document.createElementNS(NS, 'tspan')); c.name.setAttribute('class', 'n');
      c.desc = c.text.appendChild(document.createElementNS(NS, 'tspan')); c.desc.setAttribute('class', 'd');
      calls.push(c);
    }
    const cr = cv.getBoundingClientRect();
    calls.forEach((c, i) => {
      const it = items[i];
      if (!it) { c.g.style.display = 'none'; return; }
      c.g.style.display = '';
      nPt.copy(it.world).project(camera);
      const x = cr.left + ((nPt.x + 1) / 2) * cr.width, y = cr.top + ((1 - nPt.y) / 2) * cr.height, L = it.lift ?? 30;
      if (!isFinite(x + y)) { c.g.style.display = 'none'; return; }
      if (c.key !== it.name + it.text) {
        c.key = it.name + it.text; c.name.textContent = it.name + '  '; c.desc.textContent = it.text;
        c.line.setAttribute('y2', -L); c.text.setAttribute('y', -L - 9);
        const bb = c.text.getBBox(); c.half = bb.width / 2; place(c.bg, bb, 7, 4);
      }
      c.g.setAttribute('transform', `translate(${x} ${y})`);
      const shift = Math.min(0, cr.right - 12 - x - c.half) || Math.max(0, cr.left + 12 - x + c.half); // keep it on screen
      if (shift !== c.shift) { c.shift = shift; c.tag.setAttribute('transform', `translate(${shift} 0)`); }
    });
  }

  // the mouse wheel glides instead of jumping, and no faster than the scene can be followed. A hard flick stops within about half a screen.
  function glide() {
    let at = 0, to = 0, v = 0, last = 0, going = false;
    const step = (now) => {
      if (!going || Math.abs(scrollY - at) > 4) { going = false; return; } // something else is scrolling: leave it to that
      const dt = clamp((now - last) / 1000, 0, 0.05), W = 6, top = innerHeight * 0.75;
      last = now;
      v = clamp((v + (to - at) * W * W * dt) / (1 + 2 * W * dt), -top, top);
      at += v * dt;
      if (Math.abs(to - at) < 0.5 && Math.abs(v) < 8) { at = to; going = false; }
      scrollTo({ top: at, behavior: 'instant' });
      if (going) requestAnimationFrame(step);
    };
    addEventListener('click', () => { going = false; }); // a link that scrolls the page takes over
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.shiftKey || e.deltaX && !e.deltaY || e.target.closest?.('textarea')) return; // zooming, sideways, or inside the form
      e.preventDefault();
      if (!going) { at = to = scrollY; v = 0; last = performance.now(); going = true; requestAnimationFrame(step); }
      const reach = innerHeight * 0.55, px = e.deltaY * [1, 18, innerHeight][e.deltaMode];
      to = clamp(clamp(to + px, at - reach, at + reach), 0, document.documentElement.scrollHeight - innerHeight);
    }, { passive: false });
  }

  const api = {
    THREE, scene, camera, renderer, M, mat, label, textTexture, pageTexture, ...models, island, note, callouts,
    blur: 0, active: 0, ended: false, onTap: (f) => taps.push(f),
    pointerOnStage: () => onCanvas && !drag?.moved,
    pick(objects) { ray.setFromCamera(ndc, camera); return ray.intersectObjects(objects, true)[0]; },
    groundPoint(y = 0) { plane.constant = -y; ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, hit); },
  };

  // stops: { el, look, off, fx, fy, mfy, end } — camera pose plus where the scene sits in the frame
  api.run = async function run(rawStops, update, HOLD = 0.12) { // HOLD: each stop holds still for this much of the scroll at either end
    const stops = rawStops.map((s) => ({ el: s.el, end: s.end, look: new THREE.Vector3(...s.look), off: new THREE.Vector3(...s.off), f: new THREE.Vector3(s.fx ?? -0.23, s.fy ?? 0.06, typeof s.mfy === 'function' ? 0 : s.mfy ?? 0.25), mfy: s.mfy }));
    let centers = [], narrow = false, zoom = 1;
    const measure = () => { // a stop too near the bottom to reach the middle of the screen counts as reached at the end of the page
      const last = document.documentElement.scrollHeight - innerHeight / 2;
      centers = stops.map((s) => { const r = s.el.getBoundingClientRect(); return Math.min(last, r.top + scrollY + r.height / 2); });
    };
    const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const tLook = new THREE.Vector3(), tOff = new THREE.Vector3(), tF = new THREE.Vector3();
    function target() {
      const c = scrollY + innerHeight / 2;
      let i = 0;
      while (i < centers.length - 2 && c > centers[i + 1]) i++;
      const j = Math.min(i + 1, stops.length - 1);
      const t = j === i ? 0 : (c - centers[i]) / Math.max(1, centers[j] - centers[i]);
      const f = smooth(clamp((t - HOLD) / (1 - 2 * HOLD), 0, 1));
      tLook.lerpVectors(stops[i].look, stops[j].look, f);
      // pull back a little on the way across, further for a longer trip
      const arc = 1 + Math.min(0.25, stops[i].look.distanceTo(stops[j].look) * 0.04) * Math.sin(Math.PI * f);
      tOff.lerpVectors(stops[i].off, stops[j].off, f).setLength(lerp(stops[i].off.length(), stops[j].off.length(), f) * arc);
      if (narrow) for (const s of [stops[i], stops[j]]) if (typeof s.mfy === 'function') s.f.z = s.mfy();
      tF.lerpVectors(stops[i].f, stops[j].f, f);
      api.active = f > 0.5 ? j : i;
      api.pos = i + clamp(t, 0, 1); // where the scroll is, counted in stops
      api.ended = !!stops[api.active].end;
    }
    function frame(F) {
      const w = cv.clientWidth, h = cv.clientHeight;
      const x = narrow ? 0 : F.x, y = narrow ? F.z : F.y;
      camera.setViewOffset(w, h, w * x, h * y, w, h);
      camera.updateProjectionMatrix();
    }
    const look = new THREE.Vector3(), off = new THREE.Vector3(), F = new THREE.Vector3(), camPos = new THREE.Vector3();
    // critically damped spring: speeds up and slows down gradually, never overshoots
    const vLook = new THREE.Vector3(), vOff = new THREE.Vector3(), vF = new THREE.Vector3(), W = 5;
    function spring(v, vel, to, dt) {
      if (reduce) { v.copy(to); return; }
      const e = Math.exp(-W * dt);
      for (const a of ['x', 'y', 'z']) { const d = v[a] - to[a], n = (vel[a] + W * d) * dt; v[a] = to[a] + (d + n) * e; vel[a] = (vel[a] - W * n) * e; }
    }
    function resize() {
      const w = cv.clientWidth, h = cv.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      narrow = w <= 860;
      zoom = camera.aspect < 1.2 ? Math.min(2.2, 1.25 / camera.aspect) : 1;
      frame(F);
      measure();
    }
    addEventListener('resize', resize);
    addEventListener('load', measure);
    new ResizeObserver(measure).observe(document.body);
    resize(); target(); look.copy(tLook); off.copy(tOff); F.copy(tF);

    if (!reduce) glide();
    // the graphics chip gets every material ready side by side, for the screen and for the blur, while the page stays free to scroll
    const prepare = (t) => { renderer.setRenderTarget(t); return renderer.compileAsync(scene, camera); };
    const prepared = [prepare(rtFull), prepare(null)];
    await Promise.all(prepared).catch(() => {});
    warmUp();
    let onScreen = true;
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe($('.stage-wrap'));
    const clock = new THREE.Clock();
    let time = 0;
    renderer.setAnimationLoop(() => {
      const sec = clock.getDelta(), dt = Math.min(sec, 0.1);
      if (!onScreen || document.hidden) return;
      watch(sec);
      time += dt;
      const was = api.pos;
      target();
      if (Math.abs(api.pos - was) > 1.5) { // jumped somewhere else on the page: fade in there, instead of flying past everything between
        look.copy(tLook); off.copy(tOff); F.copy(tF); [vLook, vOff, vF].forEach((v) => v.set(0, 0, 0));
        $('.stage').animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
      }
      update(dt, time);
      spring(look, vLook, tLook, dt); spring(off, vOff, tOff, dt); spring(F, vF, tF, dt);
      frame(F);
      if (!drag) yawTarget *= 1 - Math.min(1, dt * 0.6);
      yaw += (yawTarget - yaw) * Math.min(1, dt * 8);
      px.lerp(pxTarget, Math.min(1, dt * 2));
      camPos.copy(off).multiplyScalar(zoom).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw + px.x * 0.12).add(look);
      camPos.y -= px.y * 0.8;
      camera.position.copy(camPos);
      camera.lookAt(look);
      const dist = off.length() * zoom;
      scene.fog.near = dist * 0.85; scene.fog.far = dist * 2.1;
      sun.position.set(look.x - 5, 12, look.z + 7);
      sun.target.position.copy(look);
      rim.position.set(look.x - 6, 7, look.z - 10); rim.target.position.copy(look);
      if (nFrame++ % TIERS[tier].shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
      render(dt);
      document.documentElement.classList.add('drawn');
    });
  };
  return api;
}
