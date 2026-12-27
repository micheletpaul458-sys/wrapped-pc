// Drawings shared by the cards and the pictures to share. Like the cards, they live on a 1920x1080 stage.
import {PAL, WHITE, INK, clamp, ease, mix, ramp, fit, text, disc, put, flush, rampRGB, WHITE_RGB, sheen, textShape, discShape, tileShape, paneShape, pathShape, setFont} from './art.js';
import {at, spring, bounce, rnd, echo, placed} from './motion.js';

const TAU = Math.PI * 2;

/** The files of one day pile up. */
export function pile(x, s, count) {
  const n = Math.min(count, 64);
  for (let i = 0; i < n; i++) {            // the day's files pile up
    const delay = .25 + i / n * 2, X = 1090 + rnd(i) * 660, Y = 860 - i / n * 590 + rnd(i, 1) * 60, a = (rnd(i, 2) - .5) * .7;
    if (s < delay) continue;
    echo(s - delay, s - delay < .9 ? 6 : 0, .024, (u, k) => put(paneShape(210, 146), X, Y - 1000 * (1 - bounce(u / .9)), rampRGB(PAL.dawn, k === 1 ? .12 + .88 * i / n : k * .5), {angle: a + (1 - bounce(u / .9)) * 2}));
  }
  flush(x);
}

/** One tile per day, chained along a wave. */
export function chain(x, T, s, days) {
  const n = Math.min(days, 70), step = 1690 / n, wide = Math.min(110, step * .82), tile = tileShape(wide, 160, Math.min(16, wide * .3), Math.min(5, wide * .2));
  for (let i = 0; i < n; i++) {            // one tile per day, chained along a wave
    const u = s - .2 - i / n * 1.9; if (u <= 0) continue;
    const e = spring(u), jump = Math.max(0, Math.sin((T * 1.4 - i / n * 5) % TAU)) ** 8;
    for (let j = 7; j >= 0; j--) put(tile, 116 + (i + .5) * step + j * 4, 300 + Math.sin(i / n * 9 + T * .8) * 80 - j * 10 - jump * 70, rampRGB(PAL.garden, j ? .7 - j * .09 : .25 + .75 * i / n), {angle: (1 - e) * 2, sx: Math.max(0, e)});
  }
  flush(x);
}

/** Two closed eyes, breathing. */
export function asleep(x, T, s) {
  const breath = Math.sin(T * 1.3), close = ease(at(s, .5, 1.2)), cy = 420 + breath * 14, R = 190;
  for (const side of [-1, 1]) for (let j = 12; j >= 0; j--) {
    const X = 1290 + side * 215 + Math.sin(j * .3 + T * .5) * j * 3, Y = cy - j * 15 * ease(s / 2), open = R * (1 - close) + 8;
    x.beginPath(); x.ellipse(X, Y, R - j * 5, Math.max(8, open - j * 2), 0, 0, Math.PI, false);
    x.lineWidth = j ? 26 : 34; x.lineCap = 'round'; x.strokeStyle = INK; x.stroke(); x.lineWidth = j ? 18 : 24; x.strokeStyle = j ? ramp(PAL.lagoon, .75 - j * .06) : WHITE; x.stroke();
  }
  for (let i = 0; i < 4; i++) {            // z z z
    const u = ((T * .22 + i / 4) % 1), e = ease(at(s, 1.4, .8));
    for (let j = 6; j >= 0; j--) { const v = Math.max(0, u - j * .012); put(textShape('z', 200, {line: 8, centred: true}), 1580 + v * 190 + Math.sin(v * 9) * 45, 400 - v * 270, j ? rampRGB(PAL.lagoon, .9 - j * .12) : WHITE_RGB, {sx: .3 + .75 * v, alpha: e * Math.min(1, u * 5, (1 - u) * 4), lit: j ? 1 : .3}); }
  }
  flush(x);
}

/** Stars, and the moon crossing the sky. */
export function moon(x, T, s) {
  for (let i = 0; i < 90; i++) { const e = ease(at(s, rnd(i, 4) * 1.4, .8)); disc(x, rnd(i) * 1920, 90 + rnd(i, 1) * 640, e * (2 + 4 * rnd(i, 2)) * (.7 + .3 * Math.sin(T * 1.5 + i)), i % 7 ? '#8d8aa0' : '#ffd84a'); }
  const e = ease(at(s, .1, 2.6));          // the moon crosses the sky
  for (let j = 44; j >= 0; j--) {
    const v = e - j * .019 * e, X = mix(-200, 1540, v), Y = 760 - Math.sin(v * 1.75) * 450 + Math.sin(T * .6 + j * .1) * 8, r = 150 - j * 1.6;
    put(discShape(150), X, Y, j ? rampRGB(PAL.lagoon, .95 - j / 46) : WHITE_RGB, {sx: r / 150, lit: j ? 1 : .3});
    if (!j) flush(x);
    if (!j) for (const [a, b, c] of [[-50, -40, 30], [45, 20, 42], [-30, 62, 20]]) disc(x, X + a, Y + b, c, '#ded8c8');
  }
}

/** A window that keeps growing. */
export function growing(x, T, s) {
  for (let j = 20; j >= 0; j--) {            // a window that keeps growing
    const e = spring((s - .1 - (20 - j) * .035) * .8), a = Math.sin(j * .16 + T * .5) * j * .012, k = (.16 + .84 * (1 - j / 26)) * Math.max(0, e);
    put(paneShape(1200, 540), 730 + j * 44 + Math.sin(j * .3 + T * .6) * j * 5, 545 - j * 19, j ? rampRGB(PAL.candy, 1 - j / 21) : WHITE_RGB, {angle: a, sx: k, lit: j ? 1 : .15});
  }
  flush(x);
}

/** Pictures fly out of a lens. */
export function lens(x, T, s, count) {
  const n = Math.min(count, 26);
  for (let i = 0; i < n; i++) {            // pictures fly out of the lens
    const u = s - .55 - i * .05; if (u <= 0) continue;
    const a = i * 2.4, r = 260 + 330 * Math.sqrt((i + 1) / n);
    echo(u, u < .8 ? 6 : 0, .03, (v, k) => { const e = spring(v * .9); put(paneShape(190, 134), 1340 + Math.cos(a) * r * 1.05 * e, 460 + Math.sin(a) * r * .72 * e, rampRGB(PAL.garden, k === 1 ? .25 + .75 * i / n : k * .4), {angle: a * .3 + Math.sin(T * .8 + i) * .08 + (1 - e) * 4, sx: clamp(v * 3)}); });
  }
  flush(x);
  for (let j = 7; j >= 0; j--) disc(x, 1340 + Math.sin(T * .5 + j * .4) * j * 3, 460, (230 - (7 - j) * 26) * spring(s * 1.2), j === 7 ? WHITE : j % 2 ? ramp(PAL.garden, j / 7) : INK);
  disc(x, 1375, 425, 22 * ease(s), WHITE);
}

/** Endless ribbons of words; `rows` holds [word, count, palette]. */
export function ribbons(x, T, s, rows) {
  rows.forEach(([word, count, pal], i) => {  // three endless ribbons of names
    const e = ease((s - i * .18) / 1.1), dir = i % 2 ? 1 : -1, z = rows.length === 3 ? 165 : 210, Y = 235 + i * (z + 15) + (3 - rows.length) * 70; setFont(x, z, 900, true);
    const label = word, step = x.measureText(label).width + 70, off = (T * 130 * dir + dir * (1 - e) * -2600) % step;
    for (let k = -1; k * step < 1920 + 2 * step; k++) {
      const X = off + k * step;
      for (let j = 9; j >= 0; j--) put(textShape(label, z, {line: 6}), X - dir * j * 6, Y - j * 4, rampRGB(PAL[pal], j ? .85 - j * .085 : (k % 3 + 3) % 3 / 3 * .4 + .6));
    }
    flush(x);
  });
}

/** A folder that spits out windows without stopping. */
export function folder(x, T, s) {
  const X = 1360, Y = 560, e = spring(s * .9), loop = s > 90 ? .55 : T;
  placed(x, X, Y, 0, Math.max(0, e), () => { x.beginPath(); x.roundRect(-330, -210, 260, 120, 26); x.roundRect(-330, -160, 660, 440, 30); x.fillStyle = sheen(x, PAL.sunset, .55, -210, 280); x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); });
  if (s > .7) for (let i = 0; i < 12; i++) { // it spits out windows without stopping
    const life = (loop * .32 + i / 12) % 1; if (s < 90 && s - .7 < life * 3) continue;
    echo(life, 7, .012, (v, k) => put(paneShape(170, 120), X + (rnd(i) - .5) * 900 * v, Y - 60 - 2100 * v + 2100 * v * v, rampRGB(PAL.lagoon, k === 1 ? .4 + .6 * rnd(i, 2) : k * .5), {angle: (rnd(i, 1) - .5) * 5 * v, sx: .5 + v * .6}));
  }
  flush(x);
  placed(x, X, Y + 280, 0, Math.max(0, e), () => { const open = Math.sin(T * 2) * .04 + .12; x.transform(1, 0, -open * 1.4, 1, 0, 0); x.beginPath(); x.roundRect(-330, -370, 660, 370, 30); x.fillStyle = sheen(x, PAL.sunset, .8, -370, 0); x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); });
}

/** One planet per site. */
export function planets(x, T, s, count) {
  const n = Math.min(count, 500), g = ease(at(s, .3, 2.6)), z = Math.max(5, 210 / Math.sqrt(n));
  for (let i = n - 1; i >= 0; i--) {       // one planet per site
    const r = 440 * Math.sqrt((i + .5) / n), spin = T * .1 + (1 - g) * 9 / (1 + i / n * 3);
    echo(g < 1 ? 1 : 0, g < 1 ? 3 : 0, .1, (v, k) => { const a = i * 2.39996 + spin + (k === 1 ? 0 : (1 - k) * .25 * (1 - g) * 4); put(discShape(40, 0), 1330 + Math.cos(a) * r * 1.1 * g, 480 + Math.sin(a) * r * .92 * g, i ? rampRGB(PAL.rainbow, k === 1 ? i / n : i / n * k) : WHITE_RGB, {sx: z / 40 * (k === 1 ? 1 : k * .7) * (.8 + .3 * Math.sin(T * 2 - r * .02))}); });
  }
  flush(x);
}

/** The sun climbs while the moon comes down. */
export function orbs(x, T, s, sides = [0, 1]) {
  const e = ease(at(s, .1, 2));          // the sun climbs while the moon comes down
  for (const side of sides) for (let j = 26; j >= 0; j--) {
    const v = e - j * .02 * e, X = side ? mix(1980, 1430, v) + Math.sin(j * .2 + T * .5) * j * 3 : mix(-60, 490, v) + Math.sin(j * .2 + T * .5) * j * 3, Y = side ? mix(-240, 370, v) : mix(1200, 370, v), r = 190 - j * 3;
    put(discShape(190), X, Y, rampRGB(side ? PAL.lagoon : PAL.dawn, .95 - j / 28), {sx: r / 190});
    if (!j) flush(x);
    if (!j) { if (side) { disc(x, X, Y, r, WHITE); disc(x, X + 75, Y - 40, r * .86, INK); } else { x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + T * .25; x.lineWidth = 20; x.strokeStyle = PAL.dawn[3]; x.beginPath(); x.moveTo(X + Math.cos(a) * 225, Y + Math.sin(a) * 225); x.lineTo(X + Math.cos(a) * 268, Y + Math.sin(a) * 268); x.stroke(); } disc(x, X, Y, r, PAL.dawn[3]); } }
  }
}

/** A beating heart and its trail. */
export function heart(x, T, s) {
  const beat = 1 + .09 * Math.max(0, Math.sin(T * 5)) ** 6, love = pathShape('heart', [-420, -340, 840, 640], x => { const r = 290; x.beginPath(); x.moveTo(0, r * .95); x.bezierCurveTo(-r * 1.7, -r * .1, -r * .95, -r * 1.25, 0, -r * .45); x.bezierCurveTo(r * .95, -r * 1.25, r * 1.7, -r * .1, 0, r * .95); x.closePath(); }, 9);
  for (let j = 30; j >= 0; j--) {
    const e = spring((s - .1 - (30 - j) * .012) * .8), q = j / 30, X = 1130 + q * 620 + Math.sin(q * 4 + T * .7) * q * 90, Y = 475 - q * 330 + Math.sin(q * 5 + T * .5) * q * 60;
    put(love, X, Y, j ? rampRGB(PAL.candy, 1 - q) : [1, .247, .643], {angle: Math.sin(q * 3 + T * .6) * q * .5, sx: Math.max(0, e) * (1 - q * .55) * (j ? 1 : beat)});
  }
  flush(x);
}

/** A medal turned by `turn` (1 = facing), its edge unfolded by `open`; k < 1 for its echoes. */
export function medal(x, X, Y, R, pal, value, turn = 1, open = 1, k = 1) {
  for (let j = k === 1 ? 7 : 0; j >= 0; j--) put(discShape(R), X + j * 6 * open, Y - j * 9 * open, j ? rampRGB(pal, .9 - j * .11) : k === 1 ? WHITE_RGB : rampRGB(pal, k), {sx: Math.max(.06, Math.abs(turn)), sy: 1, lit: k === 1 && !j ? .3 : 1});
  if (k === 1) flush(x);
  if (k === 1 && Math.abs(turn) > .2) placed(x, X, Y, 0, 1, () => { x.scale(Math.abs(turn), 1); x.beginPath(); x.arc(0, 0, R * .86, 0, TAU); x.lineWidth = 8; x.strokeStyle = ramp(pal, .55); x.stroke(); const z = fit(x, value, R * 1.4, 100, 900); text(x, value, 0, z * .36, INK, 'center'); });
}
