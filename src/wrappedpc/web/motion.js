// How things move. Every function settles into a readable picture when `s` (seconds since the card began) is large,
// which is also what people who asked for less motion see straight away.
import {INK, WHITE, clamp, ease, ramp, fit, setFont, text, solidText, trail, disc, pointer, getDetail} from './art.js';

export const at = (s, from, length) => clamp((s - from) / length);
/** 0 to 1 with an overshoot, then rest. */
export const spring = u => u <= 0 ? 0 : 1 - Math.exp(-5.5 * u) * Math.cos(10 * u);
/** 0 to 1 like a heavy object that lands and bounces twice. */
export function bounce(u) {
  if (u <= 0) return 0;
  if (u < .4) return (u / .4) ** 2;
  if (u < .7) return 1 - .16 * (1 - ((u - .55) / .15) ** 2);
  if (u < .86) return 1 - .04 * (1 - ((u - .78) / .08) ** 2);
  return 1;
}
/** Stable pseudo-random number in 0..1 for the i-th object. */
export const rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7 + 7) * 43758.5453; return v - Math.floor(v); };

/** Draws an object at its past positions, then now: `fn(time, k)`, k = 0 (oldest) to 1 (now). */
export function echo(s, n, gap, fn) {
  n = Math.round(n * getDetail());
  for (let j = n; j > 0; j--) if (s - j * gap > 0) fn(s - j * gap, 1 - j / (n + 1));
  fn(s, 1);
}
export function shake(x, s, when, power = 26) {
  const u = s - when;
  if (u < 0 || u > .7) return;
  const d = power * Math.exp(-6 * u);
  x.translate(Math.sin(u * 70) * d, Math.cos(u * 57) * d);
}

const ENTRANCES = {
  above: (q, i) => [0, -900 * q, 1, (i % 2 ? .5 : -.5) * q],
  below: (q, i) => [0, 760 * q, 1, (i % 2 ? -.4 : .4) * q],
  left: q => [-1700 * q, 0, 1, -.3 * q],
  depth: q => [0, 0, 1 + 5 * Math.max(0, q), .25 * q],
  spin: (q, i) => [500 * q, -500 * q, 1 - .6 * clamp(q), 3 * q * (i % 2 ? 1 : -1)],
};
/** Letters arrive one by one, each leaving echoes of itself. */
export function letters(x, str, X, Y, size, pal, s, {how = 'above', gap = .07, wide = true, delay = 0} = {}) {
  const enter = ENTRANCES[how], total = delay + str.length * gap + 1.1;
  setFont(x, size, 900, wide);
  if (s > total) return solidText(x, str, X, Y, Math.min(12, size * .06));
  [...str].forEach((c, i, all) => {
    const u = s - delay - i * gap;
    if (u <= 0 || !c.trim()) return;
    const left = X + x.measureText(all.slice(0, i + 1).join('')).width - x.measureText(c).width, w = x.measureText(c).width;
    echo(u, 9, .028, (v, k) => {
      const [dx, dy, scale, angle] = enter(1 - spring(v), i);
      x.save(); x.translate(left + w / 2 + dx, Y - size * .35 + dy); x.rotate(angle); x.scale(scale, scale);
      x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = Math.min(12, size * .06); x.strokeStyle = INK; x.strokeText(c, 0, size * .35);
      x.fillStyle = k === 1 ? WHITE : ramp(pal, k); x.fillText(c, 0, size * .35); x.restore();
    });
  });
}
/** The signature: letters slam in, then the long trail unfolds behind them. */
export function hero(x, str, X, Y, max, size, pal, path, s, {how, n, delay = 0, after = .55} = {}) {
  size = fit(x, str, max, size, 900, true);
  const g = ease((s - delay - after - str.length * .05) / 1.5);
  if (g > 0) trail(x, str, X, Y, size, pal, path(g), {n, front: false});
  letters(x, str, X, Y, size, pal, s, {how, delay});
  return size;
}

/** Mouse pointers thrown in every direction. */
export function burst(x, cx, cy, s, pal, n = 34, power = 1) {
  if (s <= 0 || s > 2.6) return;
  for (let i = 0; i < n * getDetail(); i++) {
    const a = rnd(i) * Math.PI * 2, v = (650 + 1000 * rnd(i, 1)) * power, size = 30 + 46 * rnd(i, 2);
    echo(s, 5, .035, (u, k) => {
      const e = 1 - Math.exp(-2.2 * u);
      pointer(x, cx + Math.cos(a) * v * e, cy + Math.sin(a) * v * e * .8 + 520 * u * u, size * (.5 + .5 * k), a + u * 3, ramp(pal, k * .6 + .4 * rnd(i, 3)));
    });
  }
}
/** A small computer window centred on the origin. */
export function pane(x, w, h, color) {
  x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, Math.min(16, w * .1)); x.fillStyle = color; x.fill();
  x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
  x.beginPath(); x.moveTo(-w / 2, -h / 2 + h * .22); x.lineTo(w / 2, -h / 2 + h * .22); x.stroke();
  for (let i = 0; i < 2; i++) disc(x, -w / 2 + h * (.13 + i * .13), -h / 2 + h * .11, h * .038, INK);
}
export function placed(x, X, Y, angle, scale, fn) { x.save(); x.translate(X, Y); x.rotate(angle); x.scale(scale, scale); fn(); x.restore(); }
/** Text that rises into place. */
export function rise(x, str, X, Y, s, delay, {size = 58, max = 1688, weight = 700, color = WHITE, align = 'left', solid = false} = {}) {
  const e = ease((s - delay) / .7);
  if (e <= 0) return;
  fit(x, str, max, size, weight); x.globalAlpha = e; if (solid) { x.textAlign = align; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = INK; x.strokeText(str, X, Y + 50 * (1 - e)); } text(x, str, X, Y + 50 * (1 - e), color, align); x.globalAlpha = 1;
}
