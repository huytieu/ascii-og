// ascii-og — turn animated ASCII art into looping GIF cards + on-page animation.
// One source of frames, two outputs: an animated GIF (great for Open Graph /
// social cards, where most platforms show frame 1 and Slack/Discord animate it)
// and a self-contained HTML snippet that cycles the same frames in the browser.

import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import gifenc from 'gifenc';
const { GIFEncoder, quantize, applyPalette } = gifenc;
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Bundle JetBrains Mono so output is identical everywhere, font-installed or not.
let FONT_READY = false;
function ensureFont() {
  if (FONT_READY) return;
  try {
    GlobalFonts.registerFromPath(join(__dirname, '../assets/fonts/JetBrainsMono-Bold.ttf'), 'ASCIIOG Mono');
    GlobalFonts.registerFromPath(join(__dirname, '../assets/fonts/JetBrainsMono-Regular.ttf'), 'ASCIIOG Mono Regular');
  } catch { /* fall back to system monospace */ }
  FONT_READY = true;
}

const MONO = 'ASCIIOG Mono, "JetBrains Mono", monospace';
const MONO_REG = 'ASCIIOG Mono Regular, "JetBrains Mono", monospace';

/**
 * Pad every frame to a common line-count and width so the animation holds a
 * stable box (no jitter) whether centered in a <pre> or drawn into a GIF.
 * @param {string[]} frames
 * @returns {string[]}
 */
export function normalizeFrames(frames) {
  if (!Array.isArray(frames) || frames.length === 0) return [''];
  const grids = frames.map((f) => String(f).split('\n'));
  const maxLines = Math.max(...grids.map((g) => g.length));
  const maxW = Math.max(1, ...grids.flatMap((g) => g.map((l) => l.length)));
  return grids.map((g) => {
    const lines = g.slice();
    while (lines.length < maxLines) lines.push('');
    return lines.map((l) => l.padEnd(maxW)).join('\n');
  });
}

function hexToRgb(hex) {
  const h = String(hex).replace('#', '').trim();
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

// Largest font size (<= maxSize) at which the art fits inside maxW x maxH.
function fitFontSize(art, maxW, maxH, maxSize) {
  const lines = art.split('\n');
  const cols = Math.max(...lines.map((l) => l.length), 1);
  const nLines = lines.length;
  const probe = createCanvas(10, 10).getContext('2d');
  const S = 100;
  probe.font = `${S}px ${MONO}`;
  const cellW = probe.measureText('M'.repeat(cols)).width / S; // width per px of font
  const lineH = 1.15;
  const byW = maxW / (cols * cellW);
  const byH = maxH / (nLines * lineH);
  return Math.max(8, Math.min(maxSize, Math.floor(Math.min(byW, byH))));
}

// Draw a block of monospace text, block-centered on (cx, cy).
function drawBlock(ctx, art, { cx, cy, size, color, font = MONO }) {
  const lines = art.split('\n');
  ctx.font = `${size}px ${font}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  const lineStep = Math.round(size * 1.15);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
  const totalH = lines.length * lineStep;
  const x = Math.round(cx - widest / 2);
  let y = Math.round(cy - totalH / 2);
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineStep;
  }
}

function encodeGif(canvases, { width, height, delay }) {
  const gif = GIFEncoder();
  // One shared palette (from frame 0) so colors never flicker between frames.
  const first = canvases[0].getContext('2d').getImageData(0, 0, width, height).data;
  const palette = quantize(first, 256, { format: 'rgb565' });
  for (const cv of canvases) {
    const { data } = cv.getContext('2d').getImageData(0, 0, width, height);
    const index = applyPalette(data, palette, 'rgb565');
    gif.writeFrame(index, width, height, { palette, delay, dispose: 2 });
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}

/**
 * Render frames as a plain animated GIF of just the art (transparent-feel flat
 * background). Great for READMEs and terminals-in-a-card.
 * @returns {Buffer} GIF bytes
 */
export function renderGif(frames, opts = {}) {
  ensureFont();
  const {
    fps = 12,
    fontSize = 28,
    background = '#0d0d0f',
    padding = 48,
  } = opts;
  const color = opts.color || opts.accent || '#7c5cff';
  const norm = normalizeFrames(frames);
  // Size the canvas to the art at fontSize.
  const probe = createCanvas(10, 10).getContext('2d');
  probe.font = `${fontSize}px ${MONO}`;
  const lines0 = norm[0].split('\n');
  const cellW = probe.measureText('M').width;
  const lineStep = Math.round(fontSize * 1.15);
  const cols = Math.max(...lines0.map((l) => l.length));
  const width = Math.ceil(cols * cellW + padding * 2);
  const height = Math.ceil(lines0.length * lineStep + padding * 2);
  const canvases = norm.map((art) => {
    const cv = createCanvas(width, height);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    drawBlock(ctx, art, { cx: width / 2, cy: height / 2, size: fontSize, color });
    return cv;
  });
  return encodeGif(canvases, { width, height, delay: Math.round(1000 / fps) });
}

/**
 * Render frames as an animated Open Graph CARD GIF (default 1200x630): kicker,
 * title, description, footer drawn once; only the art region animates.
 * @returns {Buffer} GIF bytes
 */
export function renderCard(frames, opts = {}) {
  ensureFont();
  const {
    title = '',
    kicker = '',
    meta = '',
    description = '',
    footer = '',
    footerRight = '',
    accent = '#7c5cff',
    background = '#0d0d0f',
    foreground = '#f0f0f0',
    muted = '#8c8c8c',
    width = 1200,
    height = 630,
    fps = 12,
    artSize = 40,
  } = opts;
  const norm = normalizeFrames(frames);

  const textLeft = 80;
  const textCol = 720;

  // Base card drawn once (everything except the art).
  const base = createCanvas(width, height);
  const b = base.getContext('2d');
  b.fillStyle = background; b.fillRect(0, 0, width, height);
  b.fillStyle = accent; b.fillRect(0, 0, 10, height); // accent bar

  b.textBaseline = 'top';
  if (kicker) { b.font = `20px ${MONO}`; b.fillStyle = accent; b.fillText(kicker.toUpperCase(), textLeft, 72); }

  if (title) {
    const size = title.length <= 30 ? 62 : title.length <= 55 ? 52 : title.length <= 85 ? 44 : 38;
    b.font = `${size}px ${MONO}`; b.fillStyle = foreground;
    const lines = wrap(b, title, textCol - textLeft - 40);
    const step = Math.round(size * 1.2);
    lines.slice(0, 4).forEach((l, i) => b.fillText(l, textLeft, 130 + i * step));
    if (description) {
      const dy = 130 + Math.min(lines.length, 4) * step + 22;
      b.font = `24px ${MONO_REG}`; b.fillStyle = muted;
      wrap(b, description, textCol - textLeft - 40).slice(0, 3).forEach((l, i) => b.fillText(l, textLeft, dy + i * 34));
    }
  }
  if (meta) { b.font = `22px ${MONO_REG}`; b.fillStyle = muted; b.fillText(meta, textLeft, height - 150); }

  // Footer
  b.strokeStyle = '#3c3c40'; b.lineWidth = 1;
  b.beginPath(); b.moveTo(textLeft, height - 90); b.lineTo(width - 80, height - 90); b.stroke();
  if (footer) { b.font = `20px ${MONO}`; b.fillStyle = foreground; b.fillText(footer, textLeft, height - 58); }
  if (footerRight) {
    b.font = `20px ${MONO_REG}`; b.fillStyle = muted;
    const w = b.measureText(footerRight).width;
    b.fillText(footerRight, width - 80 - w, height - 58);
  }

  // The art lives in the right column. Auto-fit the font so any art (a 5-line
  // rabbit or a 26-line donut) sits cleanly inside it, unless the caller pinned
  // a size explicitly via opts.artSize.
  const boxW = width - textCol - 60;
  const boxH = height - 140;
  const size = opts.artSize != null ? artSize : fitFontSize(norm[0], boxW, boxH, 44);
  const artCx = textCol + (width - textCol) / 2;
  const artCy = height / 2 - 30;
  const canvases = norm.map((art) => {
    const cv = createCanvas(width, height);
    const ctx = cv.getContext('2d');
    ctx.drawImage(base, 0, 0);
    drawBlock(ctx, art, { cx: artCx, cy: artCy, size, color: accent });
    return cv;
  });
  return encodeGif(canvases, { width, height, delay: Math.round(1000 / fps) });
}

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = [];
  for (const word of words) {
    const trial = [...cur, word].join(' ');
    if (ctx.measureText(trial).width > maxWidth && cur.length) { lines.push(cur.join(' ')); cur = [word]; }
    else cur.push(word);
  }
  if (cur.length) lines.push(cur.join(' '));
  return lines;
}

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Build a self-contained HTML snippet: a <pre> whose frames are stored in a
 * data-attribute, plus one tiny script that cycles them (reduced-motion aware).
 * The first frame renders server-side, so no-JS viewers see a clean baseline.
 * @returns {string}
 */
export function toHtml(frames, opts = {}) {
  const { className = 'ascii-og', interval = 90, color = '#7c5cff', fontSize = '14px', includeScript = true } = opts;
  const norm = normalizeFrames(frames);
  const pre =
    `<pre class="${escAttr(className)}" data-ascii-og="${escAttr(JSON.stringify(norm))}" ` +
    `style="font-family:ui-monospace,monospace;color:${escAttr(color)};font-size:${escAttr(fontSize)};line-height:1.1;` +
    `white-space:pre;margin:0" aria-hidden="true">${escHtml(norm[0])}</pre>`;
  if (!includeScript) return pre;
  const script =
    `<script>(function(){` +
    `if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;` +
    `document.querySelectorAll('[data-ascii-og]').forEach(function(el){` +
    `var f;try{f=JSON.parse(el.getAttribute('data-ascii-og'))}catch(e){return}` +
    `if(!Array.isArray(f)||f.length<2)return;var i=0;` +
    `setInterval(function(){i=(i+1)%f.length;el.textContent=f[i]},${Number(interval)})})})();</script>`;
  return pre + '\n' + script;
}

export default { normalizeFrames, renderGif, renderCard, toHtml };
