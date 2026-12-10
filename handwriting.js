// A single-line handwriting alphabet, so a pen can trace every stroke of a note.
// Each glyph: strokes split by ";", points "x,y" (baseline 0, small letters 10 high, capitals 16). "*" marks a sharp corner.
const G = {
  a: '8,8.5 5,10 1.5,8 0,4 2,.5 5,1 8,8.5* 8,3 9,.3 10.5,.5', b: '0,16 0,0* .3,5 3,9 6.5,8.5 8,5 6.5,1 3,0 .3,2', c: '8,8 5,10 1.5,8 0,4 2,.5 5,0 8,2',
  d: '8,8 5,10 1.5,8 0,4 2,.5 5,1 7.5,5 8,16* 8,3 9,.3 10.5,.5', e: '.3,5 7.5,6 7,9 4,10 1,8 0,4 2,.5 5,0 8,2', f: '8,14.5 6,16 3.5,14 3,9 3,0;0,9 7,9.4',
  g: '8,8.5 5,10 1.5,8 0,4.5 2,1 5,1.5 8,8.5* 8,-2 6,-6 3,-6 .5,-4', h: '0,16 0,0* .4,5 3,9.5 6,9 7,6 7,0', i: '0,10 0,2.5 1,.2 2.5,.5;0,14 .4,14.4',
  j: '3,10 3,-3 1,-6 -1,-5;3,14 3.4,14.4', k: '0,16 0,0;7,10 .3,4* 7.5,0', l: '0,16 0,2.5 1,.2 2.5,.5', m: '0,10 0,0* .4,6 2.5,9.7 5,9 5.5,6 5.5,0* 5.9,6 8,9.7 10.5,9 11,6 11,0',
  n: '0,10 0,0* .4,6 3,9.7 6,9 7,6 7,0', o: '4.5,10 1.2,8 0,4.5 2,.5 5,.2 8,4 7.3,8.5 4,10', p: '0,10 0,-6* .3,6 3,9.5 6.5,9 8,5 6.5,1 3,0 .3,2',
  q: '8,8.5 5,10 1.5,8 0,4 2,.5 5,1 8,8.5* 8,-6 10,-4', r: '0,10 0,0* .4,6 2.5,9.3 5,9.6', s: '6.5,9 4,10 1.2,8.6 2,6 5.5,4 6.5,2 4,0 0,1', t: '3,15 3,3 4.5,.3 7,1;0,10 6.5,10.3',
  u: '0,10 .2,3 2,.2 5,1.5 7,10* 7,3 8,.3 9.5,.5', v: '0,10 4,0* 8,10', w: '0,10 3,0* 6,8.5* 9,0* 12,10', x: '0,10 7.5,0;7.5,10 0,0', y: '0,10 .5,5 3,2.6 6,4.5 7.5,10* 7,-3 4.5,-6 1,-5', z: '0,10 7.5,10* 0,0* 7.5,0',
  A: '0,0 6,16* 12,0;2,5.4 10,5.4', B: '0,16 0,0;0,16 6,15.6 8.5,12.5 6,9 0,8.4* 7,7.8 9.8,4 7,.4 0,0', C: '11,13 7,16 2,14 0,8 2,2 7,0 11,3', D: '0,16 0,0;0,16 6.5,14.5 10.5,8 6.5,1.5 0,0', E: '9,16 0,16* 0,0* 9,0;0,8.4 7,8.4', F: '9,16 0,16* 0,0;0,8.4 7,8.4',
  G: '11,13 7,16 2,14 0,8 2,2 7,0 11,3 11.4,7.5* 7,7.5', H: '0,16 0,0;10,16 10,0;0,8.4 10,8.4', I: '0,16 6,16;3,16 3,0;0,0 6,0', J: '7,16 7,4 5,.3 2,.3 0,3', K: '0,16 0,0;9.5,16 .3,6.5* 10,0', L: '0,16 0,0* 8.5,0', M: '0,0 1,16* 7,4.5* 13,16* 14,0', N: '0,0 0,16* 10,0* 10,16',
  O: '7,16 2,14 0,8 2,2 7,0 12,2 14,8 12,14 6.6,16', P: '0,16 0,0;0,16 6.5,15.5 9,12 6.5,8.3 0,7.6', Q: '7,16 2,14 0,8 2,2 7,0 12,2 14,8 12,14 6.6,16;9,4.5 14,-1', R: '0,16 0,0;0,16 6.5,15.5 8.8,12 6,8.4 0,7.8* 9.5,0', S: '9,13.8 6,16 2,15 1,11.5 5,8.4 8.8,5 7.5,1 4,0 0,2', T: '0,16 11,16;5.5,16 5.5,0', U: '0,16 .3,5 3,.3 7,.3 9.7,5 10,16', V: '0,16 5.5,0* 11,16', W: '0,16 4,0* 8,13* 12,0* 16,16', X: '0,16 10,0;10,16 0,0', Y: '0,16 5,8* 10,16;5,8 5,0', Z: '0,16 10,16* 0,0* 10,0',
  0: '5,16 1.3,13 0,8 1.3,3 4.5,0 7.7,3 9,8 7.7,13 4.6,16', 1: '0,12 4,16* 4,0', 2: '0,13 3.5,16 7.5,14.5 7.5,10.5 4.5,5.5 0,0* 9,0', 3: '0,14.5 4,16 7.6,13.5 6.5,9.8 3,8.6* 7.5,7.6 9,4 6,.3 0,1.2', 4: '6,16 0,5* 9.5,5;7,10 7,0', 5: '8.4,16 1,16* .3,9* 4,10 8,8 8.4,3.5 5,0 0,1', 6: '7,16 2,11 0,5 2,.5 5.5,.2 8,4 6.5,8 3,8.4 .2,5', 7: '0,16 9,16* 3,0', 8: '7,14 4,16 1.2,13.4 4,9 7.8,5 6.5,.8 2.5,.2 .4,3.5 3.5,8 7,11.5 7,14', 9: '8,12.5 5,16 1.4,14.6 .6,11 4,8.4 8,12.5* 7,0',
  '.': '0,0 .5,.4', ',': '1,1 1,-.6 0,-3', '!': '0,16 0,5;0,0 .4,.4', '?': '0,13 3,16 7,14.4 6.4,10.6 3.4,8 3.2,5;3.2,0 3.6,.4', "'": '0,16 0,12', '"': '0,16 0,12;3,16 3,12', ':': '0,1 .4,1.4;0,8 .4,8.4', ';': '1,1 1,-.6 0,-3;1,8 1.4,8.4', '-': '0,6 6,6', '(': '4,18 .8,13 0,7 .8,1 4,-4', ')': '0,18 3.2,13 4,7 3.2,1 0,-4', '/': '7,17 0,-2', '+': '4.5,11.5 4.5,2.5;0,7 9,7', '=': '0,9 8,9;0,5 8,5', '_': '0,-2 9,-2', '*': '4,15 4,8;1,13.5 7,9.5;7,13.5 1,9.5', '%': '9,16 0,0;2,16 0,13.6 2,11 4,13.6 2,16;7,5 5,2.6 7,0 9,2.6 7,5', '&': '11,0 2,11 2,14.5 5,16 7,13.5 1,6 1,2 4,0 8,2 10.5,7', '@': '10,9 7.5,11 5,9 5,6 7,4.5 10,9* 10.3,5 12.5,5 14,9 11,14.4 6,15 1,11 0,6 2.5,0 7.5,-2 12,0', '#': '4,15 2,1;9,15 7,1;0,10.6 11,10.6;0,5.4 11,5.4', '$': '8.6,12.6 5,14.4 1.4,12 4.5,8.4 8.6,5 6,1.6 0,3;5,17 5,-1', '₹': '0,16 9,16;0,12 9,12;0,16 4,15.6 6.4,12 4,8 0,7.6* 7,0', '<': '8,12 0,7* 8,2', '>': '0,12 8,7* 0,2', '[': '4,18 0,18* 0,-3* 4,-3', ']': '0,18 4,18* 4,-3* 0,-3', '|': '0,18 0,-4', '~': '0,6 3,8 6,6 9,8', '^': '0,11 4,16* 8,11',
};
const SAME = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '\t': ' ', ' ': ' ' };
const CUTS = 5, LINE = 27, SPACE = 7, GAP = 3.2;

// a smooth curve through a run of points (Catmull-Rom)
function curve(run) {
  const out = [run[0]], p = (i) => run[Math.max(0, Math.min(run.length - 1, i))];
  for (let i = 0; i < run.length - 1; i++) for (let k = 1; k <= CUTS; k++) {
    const t = k / CUTS, [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    out.push([0, 1].map((n) => b[n] + 0.5 * t * (c[n] - a[n] + t * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + t * (3 * (b[n] - c[n]) + d[n] - a[n])))));
  }
  return out;
}
const made = {};
function glyph(ch) { // { w: width, pts: [x, y, pen down?] }
  if (made[ch] || !G[ch]) return made[ch];
  const pts = [];
  for (const s of G[ch].split(';')) {
    const raw = s.split(' ');
    let run = [], first = true;
    const flush = () => { curve(run).forEach(([x, y], i) => { if (i || first) pts.push([x + y * 0.1, y, i > 0]); }); first = false; }; // a slight slant
    raw.forEach((q) => { const c = q.replace('*', '').split(',').map(Number); run.push(c); if (q.endsWith('*')) { flush(); run = [c]; } });
    flush();
  }
  return (made[ch] = { w: Math.max(...pts.map((p) => p[0] - p[1] * 0.1)), pts });
}

/* Lays a note out on a sheet w by h, smaller if it's long.
   pts: everything the pen visits, { x, y, down, word? } (a word in a script the alphabet lacks is printed whole, as the pen passes it)
   at[i]: the first point of the note's i-th character; k: size; step: line height */
export function layout(note, w, h, measure = (t) => t.length * 10) {
  const chars = [...note].map((c) => SAME[c] ?? c);
  for (let k = 2.7; ; k *= 0.94) {
    const pts = [], at = [], room = w / k;
    let x = 0, line = 0;
    const newline = () => { x = 0; line++; };
    for (let i = 0; i < chars.length;) {
      if (chars[i] === '\n' || chars[i] === ' ') { at.push(pts.length); if (chars[i] === '\n') newline(); else if (x) x += SPACE; i++; continue; }
      let end = i;
      while (end < chars.length && chars[end] !== ' ' && chars[end] !== '\n') end++;
      const word = chars.slice(i, end), known = word.every((c) => [...c].every(glyph));
      const width = known ? word.reduce((a, c) => a + [...c].reduce((b, d) => b + glyph(d).w + GAP, 0), 0) : Math.min(room, measure(word.join('')) + GAP);
      if (x && x + width > room) newline();
      const put = (gx, gy, down, extra) => pts.push({ x: gx * k, y: (line * LINE - gy) * k, down, ...extra });
      if (known) for (const c of word) {
        at.push(pts.length);
        for (const d of c) {
          const { w: gw, pts: gp } = glyph(d);
          if (x + gw > room) newline(); // a word too long for the line breaks where it must
          const wob = Math.sin(pts.length * 1.7) * 0.35; // no two letters sit quite level
          gp.forEach(([gx, gy, down]) => put(x + gx, gy + wob, down));
          x += gw + GAP;
        }
      } else {
        word.forEach(() => at.push(pts.length));
        for (let n = 0; n <= 10; n++) put(x + (width - GAP) * n / 10, n % 2 ? 9 : 1, false, n ? { near: true } : { word: word.join(''), width: width * k });
        x += width;
      }
      i = end;
    }
    if ((line + 1) * LINE * k <= h || k < 0.8) return { pts, at, k, step: LINE * k };
  }
}
