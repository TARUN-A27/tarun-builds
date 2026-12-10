// Block physics for the tool stack: gravity, bounces, and blocks that push each other instead of passing through.
// Blocks only move up and down, so each is { x, w, y, v }; list lower blocks before the ones that sit on them.
export const H = 0.64; // block height, with a hair of space between rows
const GRAVITY = 24, BOUNCE = 0.28, TICK = 1 / 120;

export function step(blocks, dt) {
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= TICK) tick(blocks, Math.min(left, TICK));
}
function tick(blocks, h) {
  for (const b of blocks) { b.v -= GRAVITY * h; b.y += b.v * h; }
  // bumps travel both ways between touching blocks, by weight (width)
  for (let n = 0; n < 4; n++) for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.y < H / 2) { b.y = H / 2; if (b.v < 0) b.v = b.v < -1 ? -b.v * BOUNCE : 0; }
    for (let j = 0; j < i; j++) {
      const a = blocks[j]; // the lower of the two
      if (Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.01 || b.y - a.y >= H) continue;
      const closing = a.v - b.v;
      if (closing > 0) {
        const push = (closing * (1 + (closing > 1 ? BOUNCE : 0))) / (a.w + b.w);
        a.v -= push * b.w; b.v += push * a.w;
      }
    }
  }
  // and whatever happened, nothing ends up inside anything else
  blocks.forEach((b, i) => {
    let floor = H / 2, under = 0;
    for (let j = 0; j < i; j++) { const a = blocks[j]; if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && a.y + H > floor) { floor = a.y + H; under = a.v; } }
    if (b.y <= floor) { b.y = floor; b.v = Math.max(b.v, under); }
  });
}
