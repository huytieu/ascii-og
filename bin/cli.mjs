#!/usr/bin/env node
// ascii-og CLI — animated ASCII art → GIF card + on-page animation.
//
//   npx ascii-og donut --card --title "Spinning up" --out donut.gif
//   npx ascii-og ./frames.txt --out art.gif --fps 10
//   npx ascii-og heart --html heart.html
//
// INPUT is one of:
//   - a built-in example:  donut | matrix | rocket | heart | rabbit
//   - a .txt file:         frames separated by a line containing only ---
//   - a .mjs/.js module:   exports `frames` (array) or `generate()` -> array

import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join, resolve, extname, basename } from 'node:path';
import { renderGif, renderCard, toHtml, normalizeFrames } from '../src/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUILTINS = ['donut', 'matrix', 'rocket', 'heart', 'rabbit'];

function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) { opts[key] = true; }
      else { opts[key] = next; i++; }
    } else opts._.push(a);
  }
  return opts;
}

const HELP = `ascii-og — animated ASCII art -> GIF cards + on-page animation

Usage:
  ascii-og <input> [options]

Input:
  donut | matrix | rocket | heart | rabbit   built-in animations
  path/to/frames.txt                         frames split by a line of ---
  path/to/frames.mjs                         module exporting frames[] or generate()

Options:
  --out <file.gif>     write an animated GIF (default: <input>.gif)
  --html <file.html>   write a self-contained HTML snippet instead of/also a GIF
  --card               render as a 1200x630 Open Graph card (title on the left,
                       art animating on the right)
  --title <text>       card title
  --kicker <text>      small label above the title (e.g. ESSAY)
  --description <text> card sub-text
  --meta <text>        small meta line (e.g. a date)
  --footer <text>      footer-left text (e.g. your name)
  --footer-right <t>   footer-right text (e.g. your domain)
  --accent <#hex>      art / accent color        (default #7c5cff)
  --bg <#hex>          background                (default #0d0d0f)
  --fps <n>            frames per second         (default 12; donut looks good ~24)
  --size <n>           art font size in px       (plain: 28, card: 40)
  --steps <n>          frames to generate for procedural examples (donut/matrix)
  --list               list built-in examples
  -h, --help           show this help

Examples:
  npx ascii-og donut --steps 90 --fps 24 --out donut.gif
  npx ascii-og donut --card --title "We ship in text" --footer-right you.com --out card.gif
  npx ascii-og rabbit --html rabbit.html
`;

async function loadFrames(input, opts) {
  if (BUILTINS.includes(input)) {
    const mod = await import(pathToFileURL(join(__dirname, `../examples/${input}.mjs`)).href);
    const gen = mod.generate || mod.default;
    const gopts = {};
    if (opts.steps) gopts.steps = Number(opts.steps);
    return typeof gen === 'function' ? gen(gopts) : mod.frames;
  }
  const p = resolve(input);
  const ext = extname(p).toLowerCase();
  if (ext === '.mjs' || ext === '.js') {
    const mod = await import(pathToFileURL(p).href);
    const gen = mod.generate || mod.default;
    if (typeof gen === 'function') return gen({ steps: opts.steps ? Number(opts.steps) : undefined });
    if (Array.isArray(mod.frames)) return mod.frames;
    throw new Error(`${input} must export frames[] or generate()`);
  }
  // Treat as a text file of frames separated by a line of only dashes.
  const raw = await readFile(p, 'utf8');
  return raw.split(/\r?\n-{3,}\r?\n/).map((f) => f.replace(/\n$/, ''));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || opts.h || opts._.length === 0) { process.stdout.write(HELP); return; }
  if (opts.list) { process.stdout.write('built-in examples:\n  ' + BUILTINS.join('\n  ') + '\n'); return; }

  const input = opts._[0];
  const frames = normalizeFrames(await loadFrames(input, opts));
  const stem = BUILTINS.includes(input) ? input : basename(input).replace(/\.[^.]+$/, '');

  const common = {
    accent: opts.accent || '#7c5cff',
    background: opts.bg || '#0d0d0f',
    fps: opts.fps ? Number(opts.fps) : (input === 'donut' ? 24 : 12),
  };

  let wroteSomething = false;

  if (opts.html) {
    const html = toHtml(frames, { color: common.accent });
    await writeFile(opts.html, html);
    console.log(`html   -> ${opts.html}  (${frames.length} frames)`);
    wroteSomething = true;
  }

  // Write a GIF unless the user asked ONLY for --html.
  if (opts.out || !opts.html) {
    const out = opts.out || `${stem}.gif`;
    const buf = opts.card
      ? renderCard(frames, {
          ...common,
          title: opts.title || '',
          kicker: opts.kicker || '',
          description: opts.description || '',
          meta: opts.meta || '',
          footer: opts.footer || '',
          footerRight: opts['footer-right'] || '',
          ...(opts.size ? { artSize: Number(opts.size) } : {}),
        })
      : renderGif(frames, { ...common, fontSize: opts.size ? Number(opts.size) : 28 });
    await writeFile(out, buf);
    console.log(`${opts.card ? 'card  ' : 'gif   '} -> ${out}  (${frames.length} frames, ${(buf.length / 1024).toFixed(0)} KB)`);
    wroteSomething = true;
  }

  if (!wroteSomething) process.stdout.write(HELP);
}

main().catch((err) => { console.error('ascii-og:', err.message); process.exit(1); });
