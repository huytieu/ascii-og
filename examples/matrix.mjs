// Matrix-style digital rain. Each column has a falling "head" with a fading
// trail behind it. Deterministic if you pass a seed.

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GLYPHS = 'ABCDEFGHKLMNPQRSTUVXYZ0123456789:.=*+-<>|';

export function generate({ cols = 44, rows = 20, steps = 30, seed = 7 } = {}) {
  const rnd = mulberry32(seed);
  const pick = () => GLYPHS[Math.floor(rnd() * GLYPHS.length)];
  // Per-column: head position and speed.
  const heads = Array.from({ length: cols }, () => Math.floor(rnd() * rows) - Math.floor(rnd() * rows));
  const speed = Array.from({ length: cols }, () => (rnd() < 0.5 ? 1 : 2));
  const trail = Array.from({ length: cols }, () => 3 + Math.floor(rnd() * (rows - 4)));
  const frames = [];

  for (let s = 0; s < steps; s++) {
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(' '));
    for (let c = 0; c < cols; c++) {
      const head = heads[c];
      for (let t = 0; t < trail[c]; t++) {
        const r = head - t;
        if (r >= 0 && r < rows) {
          // Head is brightest; trail fades to sparse dots.
          grid[r][c] = t === 0 ? pick() : rnd() < 0.7 - t * 0.05 ? pick() : ' ';
        }
      }
      heads[c] += speed[c];
      if (heads[c] - trail[c] > rows) { heads[c] = -Math.floor(rnd() * rows); trail[c] = 3 + Math.floor(rnd() * (rows - 4)); }
    }
    frames.push(grid.map((row) => row.join('')).join('\n'));
  }
  return frames;
}

export default generate;
