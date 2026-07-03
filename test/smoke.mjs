// Minimal smoke test: no test framework, just assertions. `npm test`.
import assert from 'node:assert/strict';
import { normalizeFrames, renderGif, renderCard, toHtml } from '../src/index.mjs';
import { generate as donut } from '../examples/donut.mjs';

// normalizeFrames pads to a stable rectangle
const norm = normalizeFrames(['a\nbb', 'ccc']);
assert.equal(norm.length, 2);
const widths = norm.flatMap((f) => f.split('\n').map((l) => l.length));
assert.ok(widths.every((w) => w === widths[0]), 'all lines same width');
assert.ok(norm.every((f) => f.split('\n').length === 2), 'all frames same line count');

// GIF magic header (GIF89a) for both renderers
const frames = ['(o.o)', '(-.-)'];
const gif = renderGif(frames, { fps: 4 });
assert.ok(Buffer.isBuffer(gif) && gif.length > 100, 'renderGif returns bytes');
assert.equal(gif.slice(0, 6).toString('ascii'), 'GIF89a', 'renderGif is a GIF');

const card = renderCard(frames, { title: 'Hi', kicker: 'TEST' });
assert.equal(card.slice(0, 6).toString('ascii'), 'GIF89a', 'renderCard is a GIF');

// toHtml embeds frames and a cycling script
const html = toHtml(frames);
assert.ok(html.includes('data-ascii-og='), 'html has data attr');
assert.ok(html.includes('prefers-reduced-motion'), 'html respects reduced motion');

// donut generates the requested number of non-empty frames
const d = donut({ steps: 8 });
assert.equal(d.length, 8);
assert.ok(d[0].includes('@') || d[0].includes('#'), 'donut has bright pixels');

console.log('ok — all smoke tests passed');
