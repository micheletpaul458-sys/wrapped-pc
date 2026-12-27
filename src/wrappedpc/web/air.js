// What surrounds the drawings: a slow glow in the colours of the card, light spilling over, and a fine grain.
import {PAL, dominant, rampRGB} from './art.js';
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const glow = make(96, 54), g = glow.getContext('2d');
const now = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
const steps = [4, 8, 16].map(() => make(1, 1));
const noise = make(256, 256);
{
  const n = noise.getContext('2d'), d = n.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 11; }
  n.putImageData(d, 0, 0);
}
let grain = null;

export function backdrop(x, T, still) {
  const pal = dominant() || PAL.sunset;
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#07070b'; g.fillRect(0, 0, 96, 54); g.globalCompositeOperation = 'lighter';
  [[.12, 78, 6, 58], [.42, 14, 52, 50], [.02, 48 + Math.sin(T * .2) * 26, 30, 44]].forEach(([k, X, Y, r], i) => {
    const goal = rampRGB(pal, k), c = now[i] = now[i].map((v, j) => still ? goal[j] : v + (goal[j] - v) * .035);
    const cx = X + Math.sin(T * .23 + i * 2) * 9, cy = Y + Math.cos(T * .19 + i) * 6, f = g.createRadialGradient(cx, cy, 0, cx, cy, r), s = c.map(v => Math.round(v * 255)).join();
    f.addColorStop(0, `rgba(${s},.25)`); f.addColorStop(.5, `rgba(${s},.085)`); f.addColorStop(1, `rgba(${s},0)`);
    g.fillStyle = f; g.fillRect(0, 0, 96, 54);
  });
  x.drawImage(glow, 0, 0, x.canvas.width, x.canvas.height);
}
/** Bright parts spill a little light around them. */
export function bloom(x) {
  const c = x.canvas; let from = c;
  steps.forEach((s, i) => {
    const w = Math.max(1, c.width >> (i + 2)), h = Math.max(1, c.height >> (i + 2));
    if (s.width !== w || s.height !== h) { s.width = w; s.height = h; }
    const sx = s.getContext('2d'); sx.globalCompositeOperation = 'copy'; sx.imageSmoothingQuality = 'medium'; sx.drawImage(from, 0, 0, w, h); from = s;
  });
  const mid = steps[1].getContext('2d'); mid.globalCompositeOperation = 'source-over'; mid.globalAlpha = .6; mid.drawImage(steps[2], 0, 0, steps[1].width, steps[1].height); mid.globalAlpha = 1;
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = .2; x.drawImage(steps[1], 0, 0, c.width, c.height); x.restore();
}
export function dust(x, still) {
  grain ||= x.createPattern(noise, 'repeat');
  const X = still ? 0 : Math.random() * 256 | 0, Y = still ? 0 : Math.random() * 256 | 0;
  x.setTransform(1, 0, 0, 1, -X, -Y); x.fillStyle = grain; x.fillRect(X, Y, x.canvas.width, x.canvas.height); x.setTransform(1, 0, 0, 1, 0, 0);
}
