---
name: ascii-og
description: >
  Make animated ASCII art that renders BOTH as a looping GIF (for Open Graph /
  social cards and READMEs) AND as on-page browser animation, from a single set
  of frames. Use when someone wants animated ASCII art, an animated OG/social
  card, a spinning-donut-style terminal animation, per-post blog art, or a
  distinctive terminal-flavored share image.
---

# ascii-og — animated ASCII art → GIF card + on-page animation

One source of frames, two outputs that never drift apart:
1. an **animated GIF** (Slack/Discord unfurls animate it; X/LinkedIn/iMessage show frame 1), and
2. a **self-contained HTML snippet** that cycles the same frames, reduced-motion aware.

Repo: https://github.com/huytieu/ascii-og . Runs with `npx ascii-og` (no install).

## The model: frames

Art is an array of strings. Each string is one frame (lines joined by `\n`).
Geometry is auto-normalized (every frame padded to a common width/height), so
you can author frames naturally without hand-aligning them. Keep the **motion
readable**: a cursor typing, a rocket lifting, a gear turning, water rising.
Pure ASCII, no Unicode box-drawing, is the safest for rendering.

## CLI (the fast path)

```bash
# built-in examples: donut | matrix | rocket | heart | rabbit
npx ascii-og donut --out donut.gif
npx ascii-og --list

# a 1200x630 Open Graph card: title/kicker on the left, art auto-fit + animating right
npx ascii-og donut --card \
  --kicker "MY BLOG" --title "Post title here" \
  --description "One-line summary." \
  --footer "Author Name" --footer-right "site.com" \
  --accent "#7c5cff" --out card.gif

# your own art from a .txt file (frames split by a line of only ---)
npx ascii-og ./frames.txt --card --title "..." --out card.gif

# just the on-page animation, no GIF
npx ascii-og rabbit --html snippet.html
```

Key flags: `--card`, `--title/--kicker/--description/--meta/--footer/--footer-right`,
`--accent #hex`, `--bg #hex`, `--fps N` (donut looks good at ~24), `--size N`
(else auto-fit), `--steps N` (procedural examples), `--html file`.

## Library (when generating many, e.g. a whole blog)

```js
import { renderCard, renderGif, toHtml } from 'ascii-og';
import { writeFile } from 'node:fs/promises';

const frames = ['(\\_/) \n(o.o) \n(")(")', '(\\_/) \n(-.-) \n(")(")'];
await writeFile('card.gif', renderCard(frames, {
  kicker: 'BLOG', title: 'Why we build Scout',
  accent: '#7c5cff', footer: 'Huy Tieu', footerRight: 'huytieu.com',
}));
const html = toHtml(frames, { color: '#7c5cff' }); // <pre data-ascii-og> + cycling script
```

- `renderCard(frames, opts) -> Buffer` — 1200×630 OG card; base drawn once, art animates.
- `renderGif(frames, opts) -> Buffer` — art on a flat background.
- `toHtml(frames, opts) -> string` — `<pre>` with frames in a data-attr + one script.
  First frame is server-rendered, so no-JS / reduced-motion sees a static baseline.

## Recipes

- **Per-post blog art (like huytieu.com):** keep a `slug -> frames` map; for each
  post call `renderCard` for `/og/<slug>.gif` and drop `toHtml` output in the page
  header. Set `<meta property="og:image:type" content="image/gif">` and a
  content-hash `?v=` on the image URL so scrapers re-fetch when it changes.
- **Procedural art:** write a `.mjs` exporting `generate({steps}) -> string[]`
  (see `examples/donut.mjs` for torus projection + luminance shading).
- **File size:** GIF bytes ≈ pixel area × frame count. For a big animation reduce
  `--steps` (48–72 is smooth) or `--size`. Cards land ~1–2 MB; small art < 20 KB.

## Gotchas

- The plain-GIF/card art color is `--accent` (aka `color`/`accent` in the API).
- `--card` auto-fits the art font to the right column unless you pass `--size`.
- GIFs share one palette (from frame 0) to avoid color flicker; keep colors per
  frame consistent (only the art region should change on a card).
