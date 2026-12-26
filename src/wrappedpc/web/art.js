// The visual identity: things leave a trail of themselves, like a frozen window dragged across a screen.
export const INK = '#07070b', WHITE = '#fffaf0', SOFT = '#cfcac0';
export const PAL = {
  sunset: ['#1b2bff', '#8a2bff', '#ff2e88', '#ff7a2f', '#ffd84a'],
  lagoon: ['#0a4a86', '#0077ff', '#19d3ff', '#5df5c4', '#d9ff6a'],
  ember: ['#5a0f3c', '#e0245e', '#ff6a3d', '#ffc247', '#fff0a8'],
  garden: ['#1a2bd0', '#0077ff', '#00b8a9', '#3fe07a', '#e2ff70'],
  candy: ['#3a1bd6', '#a32bff', '#ff3fa4', '#ff8fb0', '#ffe0c2'],
  dawn: ['#7a1fa8', '#ff3d7f', '#ff7a3d', '#ffb92e', '#fff3a0'],
  rainbow: ['#3b4bff', '#19c8ff', '#2fe08a', '#ffe04a', '#ff7a2f', '#ff2e88'],
};
const TAU = Math.PI * 2;
/** Share of the trail copies drawn; lowered on slower computers. */
let detail = 1;
export const setDetail = v => { detail = v; };
export const getDetail = () => detail;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = v => 1 - (1 - clamp(v)) ** 4;
export const mix = (a, b, k) => a + (b - a) * k;
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export function ramp(colors, k) {
  k = clamp(k) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(k)), a = rgb(colors[i]), b = rgb(colors[i + 1]);
  return `rgb(${a.map((v, j) => Math.round(mix(v, b[j], k - i))).join()})`;
}

export const setFont = (x, size, weight = 600, wide = false) => {
  // Written inside `font` because Safari's engine, used on Macs, has no `fontStretch`.
  x.font = `${weight} ${wide ? 'extra-expanded ' : ''}${size}px Anybody, sans-serif`;
};
/** Largest size up to `size` at which `s` fits in `max`; leaves the font set. */
export function fit(x, s, max, size, weight = 600, wide = false) {
  setFont(x, size, weight, wide);
  const w = x.measureText(s).width;
  if (w > max) setFont(x, size *= max / w, weight, wide);
  return size;
}
export function text(x, s, X, Y, color = WHITE, align = 'left') {
  x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillStyle = color; x.fillText(s, X, Y);
}
/** Text that stays readable on top of a trail. */
export function solidText(x, s, X, Y, outline = 12, align = 'left') {
  x.textAlign = align; x.lineJoin = 'round'; x.lineWidth = outline; x.strokeStyle = INK;
  x.strokeText(s, X, Y); text(x, s, X, Y, WHITE, align);
}
export const disc = (x, X, Y, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, Math.max(0, r), 0, TAU); x.fill(); };

/** `path(q)` gives [dx, dy, scale, angle] of the copy at distance q (0 = front, 1 = oldest). */
export function trail(x, s, X, Y, size, pal, path, {n = 54, wide = true, weight = 900, front = true} = {}) {
  n = Math.round(n * detail);
  setFont(x, size, weight, wide);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.strokeStyle = INK;
  for (let i = 0; i < n; i++) {
    const k = i / n, [dx, dy, scale, angle = 0] = path(1 - k);
    x.save(); x.translate(X + dx, Y + dy); x.scale(scale, scale); x.rotate(angle);
    x.lineWidth = 5 / scale; x.strokeText(s, 0, 0);
    x.fillStyle = ramp(pal, k ** 1.15); x.fillText(s, 0, 0); x.restore();
  }
  if (front) solidText(x, s, X, Y, Math.min(12, size * .06));
}
/** Short stacked shadow for the figures of the summary. */
export function stack(x, s, X, Y, max, size, pal, depth = 9) {
  size = fit(x, s, max - depth * 5, size, 900);
  x.lineJoin = 'round';
  for (let j = depth; j >= 0; j--) {
    x.lineWidth = j ? 3 : 7; x.strokeStyle = INK; x.textAlign = 'left';
    x.strokeText(s, X + j * 5, Y - j * 6);
    text(x, s, X + j * 5, Y - j * 6, j ? ramp(pal, 1 - j / depth) : WHITE);
  }
}

/** Mouse pointer whose tip is at the origin of the shape, turned by `angle` (0 = usual, up-left). */
export function pointer(x, X, Y, size, angle, color) {
  x.save(); x.translate(X, Y); x.rotate(angle); x.scale(size / 20, size / 20);
  x.beginPath();
  [[0, 0], [0, 18.4], [4.3, 14.3], [7, 20.6], [10.2, 19.2], [7.5, 13], [13.4, 13]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p));
  x.closePath(); x.lineJoin = 'round'; x.lineWidth = 2.6; x.strokeStyle = INK; x.stroke(); x.fillStyle = color; x.fill(); x.restore();
}
const DOWN = Math.PI + .40;  // the pointer aims straight down: a beak

const round = (x, X, Y, r) => { x.beginPath(); x.arc(X, Y, r, 0, TAU); };
const almond = slant => (x, X, Y, r, side) => {
  x.save(); x.translate(X, Y); x.rotate(side * -slant);
  x.beginPath(); x.moveTo(-r * 1.15, 0); x.quadraticCurveTo(0, -r * 1.55, r * 1.15, 0); x.quadraticCurveTo(0, r * 1.35, -r * 1.15, 0);
  x.closePath(); x.restore();
};
const oval = (x, X, Y, r, side) => { x.beginPath(); x.ellipse(X, Y, r * .82, r * 1.12, side * -.22, 0, TAU); };

function eyes(x, cx, cy, R, pal, path, {shape = round, gap = 1.02, n = 28} = {}) {
  x.lineJoin = 'round';
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    for (const s of [-1, 1]) {
      const [dx, dy, scale] = path(1 - k, s);
      shape(x, cx + s * R * gap + dx * R, cy + dy * R, R * scale, s);
      x.lineWidth = i === n ? 12 : 7; x.strokeStyle = INK; x.stroke();
      x.fillStyle = i === n ? WHITE : ramp(pal, k); x.fill();
    }
  }
}
function pupils(x, cx, cy, R, gap, size, look, {slit = false} = {}) {
  for (const s of [-1, 1]) {
    const [lx, ly] = look(s), X = cx + s * R * gap + lx * R, Y = cy + ly * R;
    if (slit) { x.fillStyle = INK; x.beginPath(); x.ellipse(X, Y, R * size * .42, R * size * 1.25, 0, 0, TAU); x.fill(); }
    else disc(x, X, Y, R * size, INK);
    disc(x, X + R * size * (slit ? .18 : .33), Y - R * size * .36, R * size * (slit ? .2 : .27), WHITE);
  }
}

/** The seven profiles share one anatomy: two trailing eyes and a mouse pointer. */
const FACES = {
  owl(x, cx, cy, R, t, g) {
    eyes(x, cx, cy, R, PAL.ember, q => [Math.sin(q * 3 + t * .5) * q * g, (-q * q * 1.15 + Math.cos(q * 4 + t * .4) * q * .12) * g, 1 - q * .5]);
    pupils(x, cx, cy + R * .06, R, 1.02, .62, () => [Math.sin(t * .7) * .14, 0]);
    pointer(x, cx, cy + R * 1.0, R * 1.05, DOWN, '#ffc247');
  },
  lark(x, cx, cy, R, t, g) {
    const r = R * .8;
    eyes(x, cx, cy, r, PAL.dawn, (q, s) => [s * q * 1.15 * g, (-q * 1.75 + Math.sin(q * 5 + t * .6) * q * .14) * g, 1 - q * .66], {gap: 1.0, n: 34});
    pupils(x, cx, cy, r, 1.0, .46, () => [Math.sin(t * .8) * .06, -.34]);
    pointer(x, cx, cy + R * .98, R * 1.15, DOWN, '#ff7a3d');
  },
  cheetah(x, cx, cy, R, t, g) {
    const shape = almond(.3);
    eyes(x, cx, cy, R * .95, PAL.sunset, q => [q * 1.25 * g, (-q * .55 + Math.sin(q * 6 + t * 1.4) * q * .10) * g, 1 - q * .55], {shape, gap: 1.12, n: 40});
    pupils(x, cx, cy - R * .04, R * .95, 1.12, .5, () => [Math.sin(t * .9) * .12, 0]);
    x.lineCap = 'round';
    for (const s of [-1, 1]) for (const [w, c] of [[R * .24, INK], [R * .13, '#ffd84a']]) {
      x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.moveTo(cx + s * R * .52, cy + R * .5);
      x.quadraticCurveTo(cx + s * R * .42, cy + R * .95, cx + s * R * .62, cy + R * 1.35); x.stroke();
    }
    pointer(x, cx, cy + R * 1.16, R * .72, DOWN, '#ff7a2f');
  },
  cat(x, cx, cy, R, t, g) {
    x.lineJoin = 'round';
    for (let i = 0; i <= 18; i++) {
      const k = i / 18, q = (1 - k) * g;
      for (const s of [-1, 1]) {
        const w = s * Math.sin(t * .8) * .05 * q, X = a => cx + s * R * a * (1 - q * .12), Y = b => cy + R * (b - q * .62);
        x.beginPath(); x.moveTo(X(.62), Y(-.72)); x.lineTo(X(1.72 + w), Y(-1.62)); x.lineTo(X(2.05), Y(-.25)); x.closePath();
        x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); x.fillStyle = ramp(PAL.candy, k); x.fill();
      }
    }
    eyes(x, cx, cy, R, PAL.candy, q => [0, -q * .5 * g, 1 - q * .16], {shape: almond(.16), n: 12});
    pupils(x, cx, cy - R * .06, R, 1.02, .52, () => [Math.sin(t * .6) * .16, 0], {slit: true});
    pointer(x, cx, cy + R * 1.12, R * .74, DOWN, '#ff8fb0');
  },
  peacock(x, cx, cy, R, t, g) {
    for (let ring = 2; ring >= 0; ring--) for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i + (ring % 2) * .5) / (8 + ring % 2) * Math.PI, d = R * (1.35 + ring * .52) * mix(.4, 1, g) + Math.sin(t + i) * R * .02;
      for (let j = 5; j >= 0; j--) {
        const r = R * (.36 - j * .0), dd = d - j * R * .1, X = cx + Math.cos(a) * dd * 1.08, Y = cy + R * .2 + Math.sin(a) * dd * .82;
        disc(x, X, Y, r + 4, INK); disc(x, X, Y, r, ramp(PAL.garden, 1 - j / 6 - ring * .12));
      }
      const X = cx + Math.cos(a) * d * 1.08, Y = cy + R * .2 + Math.sin(a) * d * .82;
      disc(x, X, Y, R * .2, '#1a2bd0'); disc(x, X, Y, R * .1, '#ff3fa4');
    }
    eyes(x, cx, cy + R * .35, R * .72, PAL.garden, q => [0, -q * .5 * g, 1 - q * .3], {gap: .98, n: 10});
    pupils(x, cx, cy + R * .38, R * .72, .98, .5, () => [Math.sin(t * .7) * .14, 0]);
    pointer(x, cx, cy + R * 1.42, R * .85, DOWN, '#ffd84a');
  },
  ant(x, cx, cy, R, t, g) {
    for (let i = 0; i <= 30; i++) {
      const k = i / 30;
      for (const s of [-1, 1]) {
        const e = k * g, X = cx + s * R * (.5 + 1.5 * e ** 1.7), Y = cy - R * (.7 + 1.25 * Math.sin(e * 1.9)) + Math.sin(t * 1.3 + s) * R * .06 * e, r = R * (i === 30 ? .27 : .13 + k * .05);
        disc(x, X, Y, r + 4, INK); disc(x, X, Y, r, i === 30 ? WHITE : ramp(PAL.sunset, k));
      }
    }
    eyes(x, cx, cy, R, PAL.sunset, (q, s) => [s * q * .25 * g, -q * .7 * g, 1 - q * .4], {shape: oval, gap: .98, n: 18});
    for (const s of [-1, 1]) { oval(x, cx + s * R * .98, cy + R * .1, R * .68, s); x.fillStyle = INK; x.fill(); disc(x, cx + s * R * .98 + R * .2, cy - R * .25, R * .17, WHITE); }
    pointer(x, cx - R * .10, cy + R * 1.5, R * .8, DOWN - .55, '#ff7a2f');
    x.save(); x.translate(cx * 2, 0); x.scale(-1, 1); pointer(x, cx - R * .10, cy + R * 1.5, R * .8, DOWN - .55, '#ff7a2f'); x.restore();
  },
  chameleon(x, cx, cy, R, t, g) {
    const n = PAL.rainbow.length, turned = PAL.rainbow.map((_, i) => PAL.rainbow[(i + Math.floor(t * .25)) % n]);
    eyes(x, cx, cy, R, turned, (q, s) => [Math.sin(q * 5 + t * .4) * q * .55 * g, (-q * 1.35) * g, 1 - q * .62], {n: 36});
    const look = s => s < 0 ? [Math.sin(t * .8) * .2 - .1, -.2] : [Math.cos(t * .6) * .2 + .1, .18];
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
      const [lx, ly] = look(s), f = j / 4; disc(x, cx + s * R * 1.02 + lx * R * f, cy + ly * R * f, R * (.82 - j * .14), ramp(turned, .15 + j * .25));
    }
    pupils(x, cx, cy, R, 1.02, .27, look);
    pointer(x, cx, cy + R * 1.18, R * .9, DOWN, '#2fe08a');
  },
};
// Some animals need more room above or beside the eyes: [size, shift down].
const ROOM = {cheetah: [.9, -.28], cat: [.86, .3], peacock: [.78, .18], ant: [.8, .22]};
export function face(x, key, cx, cy, R, t, g = 1) {
  const [size, down] = ROOM[key] || [1, 0];
  FACES[key](x, cx, cy + R * down, R * size, t, g);
}
export const FACE_KEYS = Object.keys(FACES);
export const FACE_PAL = {owl: 'ember', lark: 'dawn', cheetah: 'sunset', cat: 'candy', peacock: 'garden', ant: 'sunset', chameleon: 'rainbow'};

/** Column chart; the highlighted column is white. Labels are [index, text]. */
export function columns(x, values, best, pal, X, Y, w, h, p, labels) {
  const max = Math.max(...values), step = w / values.length, gap = Math.min(14, step * .2);
  values.forEach((v, i) => {
    const hh = Math.max(6, v / max * h * ease(p * 1.4 - i / values.length * .4));
    x.fillStyle = i === best ? WHITE : ramp(pal, .28 + .6 * i / values.length);
    x.beginPath(); x.roundRect(X + i * step, Y - hh, step - gap, hh, 7); x.fill();
  });
  setFont(x, 30, 600);
  for (const [i, s] of labels) text(x, s, X + i * step + (step - gap) / 2, Y + 42, i === best ? WHITE : SOFT, 'center');
}
