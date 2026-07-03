// A spinning 3D torus rendered as ASCII — the legendary "donut.c" by Andy Sloane
// (https://www.a1k0n.net/2011/07/20/donut-math.html), ported to JS and sliced
// into animation frames. Luminance maps to the ramp ".,-~:;=!*#$@".

export function generate({ steps = 60, width = 50, height = 26 } = {}) {
  const ramp = '.,-~:;=!*#$@';
  const thetaSpacing = 0.15;
  const phiSpacing = 0.04;
  const R1 = 1;   // radius of the tube
  const R2 = 2;   // radius from center to tube center
  const K2 = 5;   // distance from viewer
  // Scale so the donut fills the frame nicely.
  const K1 = (width * K2 * 3) / (8 * (R1 + R2));
  const frames = [];

  for (let s = 0; s < steps; s++) {
    const A = (s / steps) * 2 * Math.PI;        // spin around one axis
    const B = (s / steps) * 2 * Math.PI * 0.5;  // ...and slower around another
    const cosA = Math.cos(A), sinA = Math.sin(A);
    const cosB = Math.cos(B), sinB = Math.sin(B);

    const zbuf = new Float32Array(width * height);
    const out = new Uint8Array(width * height).fill(32); // space

    for (let theta = 0; theta < 2 * Math.PI; theta += thetaSpacing) {
      const ct = Math.cos(theta), st = Math.sin(theta);
      for (let phi = 0; phi < 2 * Math.PI; phi += phiSpacing) {
        const cp = Math.cos(phi), sp = Math.sin(phi);
        const circleX = R2 + R1 * ct;
        const circleY = R1 * st;

        const x = circleX * (cosB * cp + sinA * sinB * sp) - circleY * cosA * sinB;
        const y = circleX * (sinB * cp - sinA * cosB * sp) + circleY * cosA * cosB;
        const z = K2 + cosA * circleX * sp + circleY * sinA;
        const ooz = 1 / z;

        const xp = Math.floor(width / 2 + K1 * ooz * x);
        // characters are ~twice as tall as wide, so squash y to keep it round
        const yp = Math.floor(height / 2 - (K1 * ooz * y) / 2);

        const L =
          cp * ct * sinB - cosA * ct * sp - sinA * st +
          cosB * (cosA * st - ct * sinA * sp);

        if (L > 0 && xp >= 0 && xp < width && yp >= 0 && yp < height) {
          const idx = xp + width * yp;
          if (ooz > zbuf[idx]) {
            zbuf[idx] = ooz;
            const lum = Math.min(ramp.length - 1, Math.max(0, Math.floor(L * 8)));
            out[idx] = ramp.charCodeAt(lum);
          }
        }
      }
    }

    const rows = [];
    for (let j = 0; j < height; j++) {
      rows.push(String.fromCharCode(...out.subarray(j * width, (j + 1) * width)).replace(/\s+$/, ''));
    }
    frames.push(rows.join('\n'));
  }
  return frames;
}

export default generate;
