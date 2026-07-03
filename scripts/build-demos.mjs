// Regenerate every demo GIF in assets/gif/. Run with: npm run demo
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'bin', 'cli.mjs');
const out = (f) => join(root, 'assets', 'gif', f);

const runs = [
  ['donut', '--steps', '72', '--fps', '24', '--size', '16', '--accent', '#00e5c7', '--out', out('donut.gif')],
  ['donut', '--card', '--steps', '72', '--fps', '24', '--accent', '#00e5c7',
    '--kicker', 'ascii-og', '--title', "It's a real spinning 3D donut. In text.",
    '--description', 'One frame array in. An animated GIF card and on-page animation out.',
    '--footer', 'Huy Tieu', '--footer-right', 'github.com/huytieu/ascii-og', '--out', out('donut-card.gif')],
  ['matrix', '--steps', '40', '--fps', '14', '--accent', '#4dff88', '--out', out('matrix.gif')],
  ['rocket', '--fps', '6', '--accent', '#ff8a4c', '--out', out('rocket.gif')],
  ['heart', '--fps', '4', '--accent', '#ff5c8a', '--out', out('heart.gif')],
  ['rabbit', '--fps', '4', '--accent', '#7c5cff', '--out', out('rabbit.gif')],
];

for (const args of runs) {
  execFileSync('node', [cli, ...args], { stdio: 'inherit' });
}
