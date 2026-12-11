// Putting a machine together: its parts rise out of the floor and lock into place. Used by Home and Work.
import { THREE, clamp, easeOut, easeInOut } from './stage.js';
import { merge } from './models.js';

const hash = (n) => { const x = Math.sin(n * 91.7) * 4373.1; return (x - Math.floor(x)) * 2 - 1; };

// a merged machine split back into a few big parts, each carrying the small ones nearest to it
function split(src) {
  const boxes = src.map((s) => { if (!s.geometry.boundingBox) s.geometry.computeBoundingBox(); return s.geometry.boundingBox.clone().applyMatrix4(s.matrix); });
  const size = new THREE.Vector3(), mid = new THREE.Vector3(), volume = boxes.map((b) => { b.getSize(size); return size.x * size.y * size.z; });
  const seeds = src.map((_, i) => i).sort((a, b) => volume[b] - volume[a]).slice(0, 6), parts = new Map(seeds.map((i) => [i, []]));
  src.forEach((s, i) => {
    boxes[i].getCenter(mid);
    parts.get(seeds.includes(i) ? i : seeds.reduce((best, k) => (boxes[k].distanceToPoint(mid) < boxes[best].distanceToPoint(mid) ? k : best))).push(s);
  });
  return [...parts].map(([i, list]) => {
    const g = new THREE.Group(), by = new Map(); boxes[i].getCenter(g.position);
    const shift = new THREE.Matrix4().makeTranslation(-g.position.x, -g.position.y, -g.position.z);
    list.forEach((s) => by.set(s.material, [...(by.get(s.material) ?? []), [s.geometry, shift.clone().multiply(s.matrix)]]));
    by.forEach((ps, m) => { const o = new THREE.Mesh(merge(ps), m); o.castShadow = o.receiveShadow = true; g.add(o); });
    return g;
  });
}

// the parts an object arrives in: a merged machine's pieces (only: they stand in for it until it's whole), or the object itself
export function takeApart(o, seed) {
  const pieces = o.userData.src ? split(o.userData.src) : null;
  if (pieces) o.add(...pieces);
  return (pieces ?? [o]).map((p, k) => {
    const i = seed + k, home = p.position.clone(), out = pieces ? new THREE.Vector3(home.x, 0, home.z) : new THREE.Vector3();
    if (out.length() < 0.2) out.set(hash(i), 0, hash(i + 0.5));
    out.setLength(0.9 + 0.4 * hash(i + 0.2)).setY(1.1 + 0.5 * hash(i + 0.7));
    return { p, home, out, only: !!pieces, tilt: pieces && [hash(i + 0.1) * 0.6, hash(i + 0.3) * 0.9, hash(i + 0.4) * 0.6] };
  });
}

// one part on its way: t = 0 is under the floor, 1 is locked in place
export function arrive(q, t) {
  const rise = easeOut(Math.min(1, t / 0.5)), lock = easeInOut(clamp((t - 0.42) / 0.58, 0, 1));
  q.p.visible = t > 0;
  q.p.position.copy(q.home).addScaledVector(q.out, 1 - lock);
  q.p.position.y -= (1 - rise) * (q.home.y + q.out.y + 2);
  if (q.tilt) q.p.rotation.set(...q.tilt.map((r) => r * (1 - lock)));
}
