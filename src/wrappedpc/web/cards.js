// What each card says and draws. A card exists only if its data exists.
import {t, num, pct, month, monthIn, hour, day, size, clock, weekday, dayMonth} from './i18n.js';
import {PAL, WHITE, SOFT, INK, FACE_PAL, FACE_KEYS, clamp, ease, mix, ramp, fit, setFont, text, solidText, trail, stack, face, columns, disc, pointer} from './art.js';
import {at, spring, bounce, rnd, echo, shake, letters, hero, burst, pane, placed, rise} from './motion.js';

const TAU = Math.PI * 2;
// Shapes of the long trails. T sways them for ever, g unfolds them.
const tall = T => g => q => [(q * 640 + Math.sin(q * 4.2 + T * .6) * q * 230) * g, (-q * 600 + Math.sin(q * 6 + T * .5) * q * 110) * g, 1 - q * .62 * g, Math.sin(q * 3 + T * .4) * q * .16 * g];
const ring = T => g => q => { const a = q * 5.8 * g + Math.sin(T * .4) * .05 * q; return [Math.sin(a) * 660 + q * 300, -(1 - Math.cos(a)) * 255 - q * 20, 1 - q * .7]; };
const wave = T => g => q => [(q * 520 + Math.sin(q * 3 + T * .5) * q * 160) * g, (-q * 330 + Math.sin(q * 7 + T * .7) * q * 90) * g, 1 - q * .5 * g];
const slide = T => g => q => [q * 330 * g, (-q * 390 + Math.sin(q * 5 + T * .6) * q * 60) * g, 1 - q * .3 * g];
const short = T => g => q => [(q * 90 + Math.sin(q * 5 + T * .7) * q * 60) * g, -q * 260 * g, 1 - q * .35 * g];

const browserName = key => t(`browser.${key}`);
export const topKind = d => d.files?.kinds.find(k => k.key !== 'other');
const period = p => p.first === p.last ? t('card.periodDay', {name: browserName(p.browser), a: day(p.first)})
  : t('card.period', {name: browserName(p.browser), a: day(p.first), b: day(p.last)});
const range = r => r.first ? t('card.range', {a: dayMonth(r.first), b: dayMonth(r.last)}) : '';
/** Shrinks to `max`; below `least` pixels, cuts the middle so that the extension stays visible. */
function named(x, s, max, big, least, weight = 700, wide = false) {
  if (fit(x, s, max, big, weight, wide) >= least) return s;
  setFont(x, least, weight, wide);
  const letters = [...s]; let keep = letters.length;
  const cut = () => `${letters.slice(0, Math.ceil(keep * .65)).join('')}…${letters.slice(letters.length - Math.floor(keep * .35)).join('')}`;
  while (keep > 6 && x.measureText(cut()).width > max) keep--;
  return cut();
}
const sum = values => values.reduce((a, b) => a + b, 0);

/**
 * The whole story, in order. Each card: `chapter`, `say()` = its content for screen readers,
 * `draw(x, T, s)` on a 1920x1080 stage, `time` in seconds, and `quiz` for the guessing cards.
 */
export function buildCards(d) {
  const f = d.files, w = d.web, kind = topKind(d), chapters = [];
  let chapter = {key: null, cards: []}; chapters.push(chapter);
  const open = key => { chapter = {key, cards: []}; chapters.push(chapter); };
  const add = (say, draw, more = {}) => chapter.cards.push({say, draw, time: 8.5, ...more});
  const quiz = (key, best, options, label) => {
    if (options.length < 3) return;
    const order = options.map((o, i) => [rnd(i, sum(options.map(Number).map(v => v || 0)) + key.length), o]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    add(() => `${t(`quiz.${key}`)} ${order.map(label).join(', ')}`, (x, T, s) => {
      hero(x, '?', 1290, 850, 560, 760, PAL.candy, g => q => [(Math.sin(q * 5 + T * .8) * 330 * q) * g, (-q * 420 + Math.cos(q * 4 + T * .6) * q * 160) * g, 1 - q * .6 * g, Math.sin(q * 4 + T * .7) * q * .5 * g], s, {how: 'spin'});
    }, {time: 16, quiz: {key, best, options: order, label}});
  };

  // ---------- opening
  add(() => `2026. ${t('card.intro')}`, (x, T, s) => {
    shake(x, s, .25, 34);
    hero(x, '2026', 100, 830, 1500, 520, PAL.sunset, tall(T), s, {how: 'depth'});
    burst(x, 900, 640, s - .5, PAL.sunset, 40);
    rise(x, t('card.intro'), 116, 950, s, 1.1);
  }, {time: 7});

  if (f) {
    const label = () => t(f.total === 1 ? 'card.filesOne' : 'card.files');
    const sub = () => f.created === null ? t('card.filesSub') : t('card.filesCreated', {n: num(f.created)});
    add(() => `${num(f.total)} ${label()}, ${sub()}`, (x, T, s) => {
      shake(x, s, 2.1, 38);
      const full = fit(x, num(f.total), 1560, 430, 900, true), e = ease(s / 2.1), g = ease(s / 2.4);
      const rush = 1 - at(s, 0, 2.1);          // while counting, the trail whips around
      trail(x, num(Math.round(f.total * e)), 110, 780, full, PAL.sunset, q => { const p = tall(T + rush * 9)(g)(q); return [p[0], p[1], p[2], p[3] * (1 + rush * 2)]; });
      burst(x, 1000, 600, s - 2.1, PAL.sunset, 46, 1.2);
      rise(x, label(), 116, 905, s, .9, {size: 62}); rise(x, sub(), 116, 975, s, 1.2, {size: 40, weight: 600, color: SOFT});
    });
  }

  // ---------- chapter 1: rhythm
  open('rhythm');
  if (f) {
    if (f.topMonth !== null) {
      const others = f.months.map((n, i) => [n, i]).filter(([, i]) => i !== f.topMonth).sort((a, b) => b[0] - a[0]);
      quiz('month', f.topMonth, [f.topMonth, others[0][1], others[4][1]], i => month(i));
      const say = () => t('card.month', {n: num(f.months[f.topMonth])});
      add(() => `${month(f.topMonth)}. ${say()}`, (x, T, s) => {
        hero(x, month(f.topMonth), 110, 625, 1250, 400, PAL.ember, wave(T), s, {how: 'above'});
        rise(x, say(), 116, 735, s, .8, {size: 54});
        columns(x, f.months, f.topMonth, PAL.ember, 116, 915, 1688, 130, (s - .5) / 1.7, f.months.map((_, i) => [i, month(i, 'short')]));
      });
    }
    if (f.topWeekday !== null) add(() => `${weekday(f.topWeekday)}. ${t('card.weekday', {n: num(f.weekdays[f.topWeekday])})}`, (x, T, s) => {
      const max = Math.max(...f.weekdays);
      f.weekdays.forEach((n, i) => {           // a race: seven windows dash along their lanes
        const Y = 142 + i * 96, best = i === f.topWeekday, u = at(s, .35, 2.4), pal = PAL[['sunset', 'dawn', 'ember', 'candy', 'garden', 'lagoon', 'rainbow'][i]];
        const run = clamp(mix(u ** (1 + rnd(i) * 1.4), ease(u), u) + Math.sin(u * 9 + i * 2) * .06 * (1 - u) * u * 4), head = 330 + 1390 * n / max * run;
        rise(x, weekday(i, 'short'), 116, Y + 16, s, i * .06, {size: 44, max: 180, color: best ? WHITE : SOFT});
        const count = Math.ceil((head - 330) / 24);
        for (let k = 0; k <= count; k++) {
          const X = mix(330, head, count ? k / count : 1), front = k === count;
          x.beginPath(); x.roundRect(X - 8, Y - 38 + Math.sin(T * 2 + X * .012 + i) * 5, 136, 72, 14);
          x.fillStyle = front ? (best ? WHITE : ramp(pal, .95)) : ramp(pal, k / count * .85); x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
        }
        const b = Math.sin(T * 2 + head * .012 + i) * 5; fit(x, num(Math.round(n * run)), 112, 34, 800); text(x, num(Math.round(n * run)), head + 60, Y + 10 + b, INK, 'center');
      });
      burst(x, 1720, 142 + f.topWeekday * 96, s - 2.75, PAL.sunset, 30);
      if (s > 2.6) letters(x, weekday(f.topWeekday), 110, 925, fit(x, weekday(f.topWeekday), 1000, 150, 900, true), PAL.sunset, s - 2.6, {how: 'below', gap: .04});
      rise(x, t('card.weekday', {n: num(f.weekdays[f.topWeekday])}), 116, 1005, s, 3, {size: 46, max: 1200});
    }, {time: 9.5});
    if (f.record) add(() => `${dayMonth(f.record.date)}. ${num(f.record.count)} ${t('card.record')}`, (x, T, s) => {
      const n = Math.min(f.record.count, 64);
      for (let i = 0; i < n; i++) {            // the day's files pile up
        const delay = .25 + i / n * 2, X = 1090 + rnd(i) * 660, Y = 860 - i / n * 590 + rnd(i, 1) * 60, a = (rnd(i, 2) - .5) * .7;
        if (s < delay) continue;
        echo(s - delay, s - delay < .7 ? 4 : 0, .03, (u, k) => placed(x, X, Y - 1000 * (1 - bounce(u / .9)), a + (1 - bounce(u / .9)) * 2, 1, () => pane(x, 210, 146, k === 1 ? ramp(PAL.dawn, .12 + .88 * i / n) : ramp(PAL.dawn, k * .5))));
      }
      shake(x, s, 2.3, 24);
      const v = Math.round(f.record.count * ease(at(s, .2, 2.1))), full = fit(x, num(f.record.count), 880, 420, 900, true);
      setFont(x, full, 900, true); solidText(x, num(v), 106, 560, 30);
      fit(x, t('card.record'), 900, 54, 700); solidText(x, t('card.record'), 116, 670, 16);
      if (s > 1.6) letters(x, dayMonth(f.record.date), 110, 860, fit(x, dayMonth(f.record.date), 900, 130, 900, true), PAL.dawn, s - 1.6, {how: 'left', gap: .03});
    });
    if (f.streak) add(() => `${t('card.days', {n: num(f.streak.days)})} ${t('card.streak')}. ${range(f.streak)}`, (x, T, s) => {
      const n = Math.min(f.streak.days, 70), step = 1690 / n, wide = Math.min(110, step * .82);
      for (let i = 0; i < n; i++) {            // one tile per day, chained along a wave
        const u = s - .2 - i / n * 1.9; if (u <= 0) continue;
        const e = spring(u), jump = Math.max(0, Math.sin((T * 1.4 - i / n * 5) % TAU)) ** 8;
        for (let j = 3; j >= 0; j--) placed(x, 116 + (i + .5) * step + j * 7, 300 + Math.sin(i / n * 9 + T * .8) * 80 - j * 13 - jump * 70, (1 - e) * 2, Math.max(0, e), () => {
          x.beginPath(); x.roundRect(-wide / 2, -80, wide, 160, Math.min(16, wide * .3)); x.fillStyle = j ? ramp(PAL.garden, .6 - j * .18) : ramp(PAL.garden, .25 + .75 * i / n); x.fill(); x.lineWidth = Math.min(5, wide * .2); x.strokeStyle = INK; x.stroke();
        });
      }
      const label = t('card.days', {n: num(Math.max(1, Math.round(f.streak.days * at(s, .2, 1.9))))}), full = fit(x, t('card.days', {n: num(f.streak.days)}), 1500, 330, 900, true);
      shake(x, s, 2.1, 22); setFont(x, full, 900, true); solidText(x, label, 106, 780, 20);
      rise(x, t('card.streak'), 116, 895, s, .8); rise(x, range(f.streak), 116, 970, s, 2, {size: 42, weight: 600, color: SOFT});
    });
    if (f.pause) add(() => `${t('card.days', {n: num(f.pause.days)})} ${t('card.pause')}. ${range(f.pause)}`, (x, T, s) => {
      const breath = Math.sin(T * 1.3), close = ease(at(s, .5, 1.2)), cy = 420 + breath * 14, R = 190;
      for (const side of [-1, 1]) for (let j = 12; j >= 0; j--) {
        const X = 1290 + side * 215 + Math.sin(j * .3 + T * .5) * j * 3, Y = cy - j * 15 * ease(s / 2), open = R * (1 - close) + 8;
        x.beginPath(); x.ellipse(X, Y, R - j * 5, Math.max(8, open - j * 2), 0, 0, Math.PI, false);
        x.lineWidth = j ? 26 : 34; x.lineCap = 'round'; x.strokeStyle = INK; x.stroke(); x.lineWidth = j ? 18 : 24; x.strokeStyle = j ? ramp(PAL.lagoon, .75 - j * .06) : WHITE; x.stroke();
      }
      for (let i = 0; i < 4; i++) {            // z z z
        const u = ((T * .22 + i / 4) % 1), e = ease(at(s, 1.4, .8));
        for (let j = 6; j >= 0; j--) { const v = Math.max(0, u - j * .012); setFont(x, 60 + 150 * v, 900, true); x.globalAlpha = e * Math.min(1, u * 5, (1 - u) * 4); x.lineWidth = 6; x.strokeStyle = INK; x.textAlign = 'center'; const X = 1580 + v * 190 + Math.sin(v * 9) * 45, Y = 400 - v * 270; x.strokeText('z', X, Y); text(x, 'z', X, Y, j ? ramp(PAL.lagoon, .9 - j * .12) : WHITE, 'center'); }
        x.globalAlpha = 1;
      }
      hero(x, t('card.days', {n: num(f.pause.days)}), 106, 780, 1500, 330, PAL.lagoon, short(T * .5), s, {how: 'below', delay: .5, n: 24});
      rise(x, t('card.pause'), 116, 895, s, 1.4); rise(x, range(f.pause), 116, 970, s, 1.8, {size: 42, weight: 600, color: SOFT});
    });
    if (f.days) add(() => `${num(f.activeDays)} ${t('card.year', {n: num(f.days.length)})}`, (x, T, s) => {
      const max = Math.max(...f.days), lead = s / 3 * f.days.length; let i = 0;
      for (let m = 0; m < 12; m++) {           // the year lights up, day after day
        rise(x, month(m, 'short'), 116, 142 + m * 58, s, m * .22, {size: 32, max: 120, weight: 600, color: SOFT});
        for (let dd = 0; new Date(d.year, m, dd + 1).getMonth() === m; dd++, i++) {
          if (i > lead) continue;
          const u = spring((lead - i) / 40), v = f.days[i], X = 275 + dd * 50, Y = 130 + m * 58, ripple = Math.sin(Math.hypot(X - 960, (Y - 450) * 1.4) * .012 - T * 2.4), z = Math.max(0, u) * (1 + ripple * .11);
          if (!v) { disc(x, X, Y, 5, '#4a4854'); continue; }
          const c = ramp(PAL.sunset, .12 + .88 * Math.sqrt(v / max));
          placed(x, X, Y, 0, z, () => { x.beginPath(); x.roundRect(-21, -23, 42, 46, 10); x.fillStyle = i > lead - 6 ? WHITE : c; x.fill(); });
        }
      }
      const n = num(Math.round(f.activeDays * at(s, 0, 3))), full = fit(x, num(f.activeDays), 520, 170, 900, true); setFont(x, full, 900, true); solidText(x, n, 106, 985);
      const X = 150 + x.measureText(num(f.activeDays)).width;
      rise(x, t('card.year', {n: num(f.days.length)}), X, 885, s, .6, {size: 54, max: 1000}); rise(x, t('card.yearSub'), X, 947, s, 1, {size: 34, max: 1800 - X, weight: 600, color: SOFT});
    }, {time: 10});
    if (f.topHour !== null) {
      const h = f.topHour, far = f.hours.map((n, i) => [n, i]).filter(([, i]) => Math.min(Math.abs(i - h), 24 - Math.abs(i - h)) >= 3).sort((a, b) => b[0] - a[0]);
      quiz('hour', h, [h, far[0][1], far.find(([, i]) => Math.abs(i - far[0][1]) >= 3)[1]], hour);
      const say = () => t('card.hour', {n: num(f.hours[h]), a: hour(h), b: hour((h + 1) % 24)});
      add(() => `${hour(h)}. ${say()}`, (x, T, s) => {
        hero(x, hour(h), 130, 625, 1000, 440, PAL.lagoon, ring(T), s, {how: 'depth', n: 70, after: .3});
        rise(x, say(), 116, 735, s, .9, {size: 54});
        columns(x, f.hours, h, PAL.lagoon, 116, 915, 1688, 130, (s - .6) / 1.7, [0, 6, 12, 18].map(i => [i, hour(i)]));
      });
    }
    if (f.latest) add(() => `${clock(f.latest.hour, f.latest.minute)}. ${t('card.latest')} ${t('card.latestSub', {a: dayMonth(f.latest.date)})}`, (x, T, s) => {
      for (let i = 0; i < 90; i++) { const e = ease(at(s, rnd(i, 4) * 1.4, .8)); disc(x, rnd(i) * 1920, 90 + rnd(i, 1) * 640, e * (2 + 4 * rnd(i, 2)) * (.7 + .3 * Math.sin(T * 1.5 + i)), i % 7 ? '#8d8aa0' : '#ffd84a'); }
      const e = ease(at(s, .1, 2.6));          // the moon crosses the sky
      for (let j = 44; j >= 0; j--) {
        const v = e - j * .019 * e, X = mix(-200, 1540, v), Y = 760 - Math.sin(v * 1.75) * 450 + Math.sin(T * .6 + j * .1) * 8, r = 150 - j * 1.6;
        disc(x, X, Y, r + 4, INK); disc(x, X, Y, r, j ? ramp(PAL.lagoon, .95 - j / 46) : WHITE);
        if (!j) for (const [a, b, c] of [[-50, -40, 30], [45, 20, 42], [-30, 62, 20]]) disc(x, X + a, Y + b, c, '#ded8c8');
      }
      hero(x, clock(f.latest.hour, f.latest.minute), 106, 790, 1300, 340, PAL.lagoon, short(T), s, {how: 'spin', delay: 1, n: 26});
      rise(x, t('card.latest'), 116, 900, s, 2); rise(x, t('card.latestSub', {a: dayMonth(f.latest.date)}), 116, 975, s, 2.3, {size: 40, max: 1215, weight: 600, color: SOFT});
    });
  }

  // ---------- chapter 2: files
  open('files');
  if (kind) {
    const share = kind.count / f.total;
    add(() => `${pct(share)} ${t(`card.kind.${kind.key}`)}`, (x, T, s) => {
      hero(x, pct(share), 110, 640, 1200, 430, PAL.garden, slide(T), s, {how: 'left'});
      rise(x, t(`card.kind.${kind.key}`), 116, 760, s, .9, {size: 62});
      let X = 116;
      f.kinds.forEach((k, i) => {
        const wide = k.count / f.total * 1688, e = spring(s - .8 - i * .13); if (e <= 0) { X += wide; return; }
        x.fillStyle = k === kind ? WHITE : ramp(PAL.garden, .9 - i * .14); x.beginPath(); x.roundRect(X, 820 + 260 * (1 - e), Math.max(3, wide - 8), 64, Math.min(12, wide / 3)); x.fill();
        setFont(x, 30, 600); const name = t(`kind.${k.key}`);
        if (x.measureText(name).width < wide - 14) { text(x, name, X, 924 + 260 * (1 - e)); text(x, pct(k.count / f.total), X, 960 + 260 * (1 - e), SOFT); }
        X += wide;
      });
    });
  }
  if (f?.bytes) add(() => `${size(f.bytes)}, ${t('card.bytes')}. ${t('card.bytesSub', {n: num(Math.round(f.bytes / 5e6))})}`, (x, T, s) => {
    const u = bounce(s / 1.1), hit = s - .44, squash = hit > 0 ? Math.exp(-5 * hit) * Math.cos(hit * 22) : 0;
    shake(x, s, .44, 60);
    for (let j = 9; j >= 0; j--) {             // the floor gives way under the weight
      const sink = Math.exp(-j * .25) * squash * 60, wide = 1688 - j * 90; x.beginPath(); x.roundRect(116 + j * 45, 590 + j * 24 + sink, wide, 60, 20); x.fillStyle = ramp(PAL.ember, .95 - j * .1); x.fill(); x.lineWidth = 6; x.strokeStyle = INK; x.stroke();
    }
    const label = size(f.bytes), full = fit(x, label, 1560, 440, 900, true), wide = x.measureText(label).width;
    echo(s, s < 1.2 ? 14 : 0, .022, (v, k) => placed(x, 960, 590 - 1100 * (1 - bounce(v / 1.1)), 0, 1, () => {
      x.scale(1 + squash * .10 * (k === 1), 1 - squash * .22 * (k === 1)); setFont(x, full, 900, true); x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = INK; x.strokeText(label, 0, 0); text(x, label, 0, 0, k === 1 ? WHITE : ramp(PAL.ember, k), 'center');
    }));
    burst(x, 960 - wide / 2, 600, hit, PAL.ember, 22, .9); burst(x, 960 + wide / 2, 600, hit, PAL.ember, 22, .9);
    rise(x, t('card.bytes'), 116, 925, s, 1.2); rise(x, t('card.bytesSub', {n: num(Math.round(f.bytes / 5e6))}), 116, 995, s, 1.6, {size: 40, max: 1215, weight: 600, color: SOFT});
  });
  if (f?.biggest) add(() => `${t('card.biggest')}: ${f.biggest.name}, ${size(f.biggest.bytes)}`, (x, T, s) => {
    for (let j = 20; j >= 0; j--) {            // a window that keeps growing
      const e = spring((s - .1 - (20 - j) * .035) * .8), a = Math.sin(j * .16 + T * .5) * j * .012, k = (.16 + .84 * (1 - j / 26)) * Math.max(0, e);
      placed(x, 730 + j * 44 + Math.sin(j * .3 + T * .6) * j * 5, 545 - j * 19, a, k, () => pane(x, 1200, 540, j ? ramp(PAL.candy, 1 - j / 21) : WHITE));
    }
    const label = size(f.biggest.bytes), e = spring(s - 1); if (e > 0) placed(x, 730, 600, 0, e, () => { const z = fit(x, label, 1050, 290, 900, true); text(x, label, 0, z * .36, INK, 'center'); });
    rise(x, t('card.biggest'), 116, 890, s, 1.2, {size: 46, weight: 600, color: SOFT});
    if (s > 1.4) { const n = named(x, f.biggest.name, 1210, 84, 44, 900); x.globalAlpha = ease((s - 1.4) / .6); text(x, n, 114, 985); x.globalAlpha = 1; }
  });
  if (f?.shots) {
    const sub = () => f.shots.topMonth === null ? '' : t('card.shotsSub', {m: monthIn(f.shots.topMonth), n: num(f.shots.best)});
    add(() => `${num(f.shots.count)} ${t('card.shots')}. ${sub()}`, (x, T, s) => {
      const n = Math.min(f.shots.count, 26);
      for (let i = 0; i < n; i++) {            // pictures fly out of the lens
        const u = s - .55 - i * .05; if (u <= 0) continue;
        const a = i * 2.4, r = 260 + 330 * Math.sqrt((i + 1) / n);
        echo(u, u < .8 ? 6 : 0, .03, (v, k) => { const e = spring(v * .9); placed(x, 1340 + Math.cos(a) * r * 1.05 * e, 460 + Math.sin(a) * r * .72 * e, a * .3 + Math.sin(T * .8 + i) * .08 + (1 - e) * 4, clamp(v * 3), () => pane(x, 190, 134, ramp(PAL.garden, k === 1 ? .25 + .75 * i / n : k * .4))); });
      }
      for (let j = 7; j >= 0; j--) disc(x, 1340 + Math.sin(T * .5 + j * .4) * j * 3, 460, (230 - (7 - j) * 26) * spring(s * 1.2), j === 7 ? WHITE : j % 2 ? ramp(PAL.garden, j / 7) : INK);
      disc(x, 1375, 425, 22 * ease(s), WHITE);
      const flash = s > .5 && s < 1.3 ? .4 * Math.exp(-5 * (s - .5)) : 0; if (flash > .01) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = `rgba(255,250,240,${flash})`; x.fillRect(0, 0, 9999, 9999); x.restore(); }
      const full = fit(x, num(f.shots.count), 900, 430, 900, true); setFont(x, full, 900, true); solidText(x, num(Math.round(f.shots.count * ease(at(s, .5, 1.8)))), 106, 780, 34);
      rise(x, t('card.shots'), 116, 895, s, 1, {max: 1400}); rise(x, sub(), 116, 970, s, 1.5, {size: 42, max: 1200, weight: 600, color: SOFT});
    });
  }
  if (f?.names) add(() => `${num(f.names.count)} ${t('card.names')}. ${f.names.best ? t('card.namesBest', {name: f.names.best}) : ''}`, (x, T, s) => {
    const rows = [['final', f.names.final, 'sunset'], ['v2', f.names.version, 'lagoon'], [t('card.copyWord'), f.names.copy, 'candy']].filter(r => r[1]);
    rows.forEach(([word, count, pal], i) => {  // three endless ribbons of names
      const e = ease((s - i * .18) / 1.1), dir = i % 2 ? 1 : -1, z = rows.length === 3 ? 165 : 210, Y = 235 + i * (z + 15) + (3 - rows.length) * 70; setFont(x, z, 900, true);
      const label = word, step = x.measureText(label).width + 70, off = (T * 130 * dir + dir * (1 - e) * -2600) % step;
      for (let k = -1; k * step < 1920 + 2 * step; k++) {
        const X = off + k * step;
        for (let j = 5; j >= 0; j--) { x.lineWidth = 6; x.strokeStyle = INK; x.lineJoin = 'round'; x.textAlign = 'left'; x.strokeText(label, X - dir * j * 9, Y - j * 5); text(x, label, X - dir * j * 9, Y - j * 5, j ? ramp(PAL[pal], .8 - j * .14) : ramp(PAL[pal], (k % 3 + 3) % 3 / 3 * .4 + .6)); }
      }
    });
    const n = num(Math.round(f.names.count * ease(at(s, .6, 1.5)))), full = fit(x, num(f.names.count), 620, 270, 900, true); setFont(x, full, 900, true); solidText(x, n, 106, 890, 30);
    const X = 160 + x.measureText(num(f.names.count)).width; rise(x, t('card.names'), X, 830, s, 1, {size: 56, max: 1800 - X});
    if (f.names.best && s > 1.8) {             // the best one types itself
      const whole = named(x, t('card.namesBest', {name: f.names.best}), 1210, 46, 30, 700), chars = [...whole], shown = chars.slice(0, Math.ceil(chars.length * at(s, 1.8, 1.8))).join('');
      text(x, shown, 116, 985); if (s < 90 && Math.sin(T * 6) > 0) { x.fillStyle = PAL.dawn[3]; x.fillRect(124 + x.measureText(shown).width, 948, 7, 46); }
    }
  }, {time: 9.5});
  if (f?.oldest) add(() => `${f.oldest.date.slice(0, 4)}. ${f.oldest.name}. ${t('card.oldest', {a: day(f.oldest.date)})}`, (x, T, s) => {
    const goal = +f.oldest.date.slice(0, 4), e = at(s, .3, 2.5), now = mix(d.year, goal, e * e * (3 - 2 * e)), base = Math.floor(now + .0001), part = now - base;
    shake(x, s, 2.8, 26);
    for (let j = 15; j >= 0; j--) {            // back through the years
      const y = base + j; if (y > d.year) continue;
      const q = Math.max(0, j - part), k = .86 ** q, X = 116 + q * 62 + Math.sin(q * .5 + T * .5) * q * 9, Y = 700 - 480 * (1 - .84 ** q) - q * 6;
      x.globalAlpha = j === 0 ? 1 - part * .8 : 1; setFont(x, 440 * k, 900, true); x.textAlign = 'left'; x.lineJoin = 'round'; x.lineWidth = 14 * k; x.strokeStyle = INK; x.strokeText(String(y), X, Y); text(x, String(y), X, Y, j ? ramp(PAL.dawn, .95 - q / 15) : WHITE); x.globalAlpha = 1;
    }
    burst(x, 800, 560, s - 2.8, PAL.dawn, 34);
    if (s > 2.4) { const n = named(x, f.oldest.name, 1650, 110, 50, 900); x.globalAlpha = ease((s - 2.4) / .6); text(x, n, 112, 865); x.globalAlpha = 1; }
    rise(x, t('card.oldest', {a: day(f.oldest.date)}), 116, 965, s, 2.8, {size: 48, max: 1215});
  }, {time: 9.5});
  if (f?.folder) add(() => `${f.folder.name}. ${t('card.folder', {n: num(f.folder.count)})}`, (x, T, s) => {
    const X = 1360, Y = 560, e = spring(s * .9), loop = s > 90 ? .55 : T;
    placed(x, X, Y, 0, Math.max(0, e), () => { x.beginPath(); x.roundRect(-330, -210, 260, 120, 26); x.roundRect(-330, -160, 660, 440, 30); x.fillStyle = PAL.sunset[2]; x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); });
    if (s > .7) for (let i = 0; i < 12; i++) { // it spits out windows without stopping
      const life = (loop * .32 + i / 12) % 1; if (s < 90 && s - .7 < life * 3) continue;
      echo(life, 7, .012, (v, k) => placed(x, X + (rnd(i) - .5) * 900 * v, Y - 60 - 2100 * v + 2100 * v * v, (rnd(i, 1) - .5) * 5 * v, .5 + v * .6, () => pane(x, 170, 120, k === 1 ? ramp(PAL.lagoon, .4 + .6 * rnd(i, 2)) : ramp(PAL.lagoon, k * .5))));
    }
    placed(x, X, Y + 280, 0, Math.max(0, e), () => { const open = Math.sin(T * 2) * .04 + .12; x.transform(1, 0, -open * 1.4, 1, 0, 0); x.beginPath(); x.roundRect(-330, -370, 660, 370, 30); x.fillStyle = PAL.sunset[3]; x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); });
    const name = named(x, f.folder.name, 860, 260, 64, 900, true);
    hero(x, name, 106, 690, 860, 260, PAL.sunset, slide(T), s, {how: 'above', delay: .8, n: 34});
    rise(x, t('card.folder', {n: num(f.folder.count)}), 116, 810, s, 1.6, {size: 50, max: 860});
  });

  // ---------- chapter 3: web
  open('web');
  if (w) {
    const [first, ...rest] = w.sites, say = () => t(first.count === 1 ? 'card.siteOne' : 'card.site', {n: num(first.count)});
    const pages = n => t(n === 1 ? 'card.page' : 'card.pages', {n: num(n)}), periods = () => `${t('card.periodTitle')} · ${w.periods.map(period).join(' · ')}`;
    if (w.sites.length >= 3 && w.sites[0].count > w.sites[1].count) quiz('site', 0, [0, 1, 2], i => w.sites[i].host);
    add(() => [`${first.host}. ${say()}`, ...rest.map(s => `${s.host}, ${pages(s.count)}`), periods()].join('. '), (x, T, s) => {
      const host = named(x, first.host, 1690, 250, 64, 900, true);
      hero(x, host, 110, 590, 1690, 250, PAL.candy, wave(T), s, {how: 'above', after: .3});
      rise(x, say(), 116, 700, s, 1.1, {size: 54});
      rest.forEach((r, i) => {
        const X = 116 + i * 428, e = spring(s - 1.5 - i * .18); if (e <= 0) return;
        x.save(); x.translate(0, 300 * (1 - e)); setFont(x, 60, 900); text(x, String(i + 2), X, 850, ramp(PAL.candy, .85 - i * .16));
        text(x, named(x, r.host, 345, 36, 26), X + 60, 826); setFont(x, 32, 600); text(x, pages(r.count), X + 60, 868, SOFT); x.restore();
      });
      rise(x, periods(), 116, 950, s, 2.2, {size: 34, max: 1688, weight: 600, color: SOFT});
    }, {time: 10});
    if (w.distinct >= 5) add(() => `${num(w.distinct)} ${t('card.distinct')}. ${t('card.distinctSub', {n: num(w.visits)})}`, (x, T, s) => {
      const n = Math.min(w.distinct, 500), g = ease(at(s, .3, 2.6)), z = Math.max(5, 210 / Math.sqrt(n));
      for (let i = n - 1; i >= 0; i--) {       // one planet per site
        const r = 440 * Math.sqrt((i + .5) / n), spin = T * .1 + (1 - g) * 9 / (1 + i / n * 3);
        echo(g < 1 ? 1 : 0, g < 1 ? 3 : 0, .1, (v, k) => { const a = i * 2.39996 + spin + (k === 1 ? 0 : (1 - k) * .25 * (1 - g) * 4); disc(x, 1330 + Math.cos(a) * r * 1.1 * g, 480 + Math.sin(a) * r * .92 * g, z * (k === 1 ? 1 : k * .7) * (.8 + .3 * Math.sin(T * 2 - r * .02)), i ? ramp(PAL.rainbow, k === 1 ? i / n : i / n * k) : WHITE); });
      }
      const v = num(Math.round(w.distinct * g)); fit(x, num(w.distinct), 860, 430, 900, true); solidText(x, v, 106, 780, 34);
      fit(x, t('card.distinct'), 1400, 58, 700); x.globalAlpha = ease((s - .8) / .6); solidText(x, t('card.distinct'), 116, 895, 14); x.globalAlpha = 1; rise(x, t('card.distinctSub', {n: num(w.visits)}), 116, 970, s, 1.2, {size: 42, max: 1215, weight: 600, color: SOFT});
    });
    if (w.dayNight) {
      const {morning, night} = w.dayNight, same = morning === night;
      add(() => same ? `${t('card.bothTimes')}: ${morning}` : `${t('card.dayNight')}. ${t('card.morning')}: ${morning}. ${t('card.night')}: ${night}`, (x, T, s) => {
        const e = ease(at(s, .1, 2));          // the sun climbs while the moon comes down
        for (const side of [0, 1]) for (let j = 26; j >= 0; j--) {
          const v = e - j * .02 * e, X = side ? mix(1980, 1430, v) + Math.sin(j * .2 + T * .5) * j * 3 : mix(-60, 490, v) + Math.sin(j * .2 + T * .5) * j * 3, Y = side ? mix(-240, 370, v) : mix(1200, 370, v), r = 190 - j * 3;
          disc(x, X, Y, r + 4, INK); disc(x, X, Y, r, ramp(side ? PAL.lagoon : PAL.dawn, .95 - j / 28));
          if (!j) { if (side) { disc(x, X, Y, r, WHITE); disc(x, X + 75, Y - 40, r * .86, INK); } else { x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + T * .25; x.lineWidth = 20; x.strokeStyle = PAL.dawn[3]; x.beginPath(); x.moveTo(X + Math.cos(a) * 225, Y + Math.sin(a) * 225); x.lineTo(X + Math.cos(a) * 268, Y + Math.sin(a) * 268); x.stroke(); } disc(x, X, Y, r, PAL.dawn[3]); } }
        }
        const label = (host, X, delay, pal) => { const u = s - delay; if (u <= 0) return; const n = named(x, host, 800, 130, 46, 900); echo(u, u < 1 ? 8 : 0, .03, (v, k) => { x.textAlign = 'center'; x.lineWidth = 10; x.strokeStyle = INK; x.strokeText(n, X, 800 + 500 * (1 - spring(v))); text(x, n, X, 800 + 500 * (1 - spring(v)), k === 1 ? WHITE : ramp(pal, k), 'center'); }); };
        if (same) { label(morning, 960, 1, PAL.dawn); rise(x, t('card.bothTimes'), 960, 900, s, 1.6, {size: 54, align: 'center'}); }
        else { rise(x, t('card.morning'), 490, 680, s, .9, {size: 46, align: 'center', max: 700, color: PAL.dawn[3], solid: true}); label(morning, 490, 1.1, PAL.dawn); rise(x, t('card.night'), 1430, 680, s, 1.4, {size: 46, align: 'center', max: 700, color: PAL.lagoon[2]}); label(night, 1430, 1.6, PAL.lagoon); rise(x, t('card.dayNight'), 116, 960, s, 2, {size: 50, max: 1215}); }
      });
    }
    if (w.crush) add(() => `${t('card.crush')}: ${w.crush.host}. ${t('card.crushSub', {n: num(w.crush.count), a: dayMonth(w.crush.first), b: dayMonth(w.crush.last)})}`, (x, T, s) => {
      const beat = 1 + .09 * Math.max(0, Math.sin(T * 5)) ** 6, heart = r => { x.beginPath(); x.moveTo(0, r * .95); x.bezierCurveTo(-r * 1.7, -r * .1, -r * .95, -r * 1.25, 0, -r * .45); x.bezierCurveTo(r * .95, -r * 1.25, r * 1.7, -r * .1, 0, r * .95); x.closePath(); };
      for (let j = 30; j >= 0; j--) {
        const e = spring((s - .1 - (30 - j) * .012) * .8), q = j / 30, X = 1130 + q * 620 + Math.sin(q * 4 + T * .7) * q * 90, Y = 475 - q * 330 + Math.sin(q * 5 + T * .5) * q * 60;
        placed(x, X, Y, Math.sin(q * 3 + T * .6) * q * .5, Math.max(0, e) * (1 - q * .55) * (j ? 1 : beat), () => { heart(290); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = INK; x.stroke(); x.fillStyle = j ? ramp(PAL.candy, 1 - q) : '#ff3fa4'; x.fill(); });
      }
      burst(x, 1130, 475, s - .7, PAL.candy, 26);
      rise(x, t('card.crush'), 116, 170, s, .5, {size: 50, max: 900});
      if (s > .8) { const n = named(x, w.crush.host, 1680, 210, 60, 900, true); const z = parseFloat(x.font.match(/([\d.]+)px/)[1]); letters(x, n, 106, 850, z, PAL.candy, s - .8, {how: 'below', gap: .04}); }
      rise(x, t('card.crushSub', {n: num(w.crush.count), a: dayMonth(w.crush.first), b: dayMonth(w.crush.last)}), 116, 960, s, 1.8, {size: 48, max: 1215});
    });
  }

  // ---------- chapter 4: the finale
  open('final');
  if (f?.halves) add(() => `${t('card.duel')}. ${t('card.first')}: ${num(f.halves[0])}. ${t('card.second')}: ${num(f.halves[1])}. ${t(f.halves[0] > f.halves[1] ? 'card.firstWins' : 'card.secondWins')}`, (x, T, s) => {
    const share = f.halves[0] / sum(f.halves), clash = .75, push = s < clash ? 0 : spring((s - clash - .35) * .55), line = 116 + 1688 * mix(.5, clamp(share, .16, .84), push) + (s > clash && s < 2.6 ? Math.sin(s * 40) * 12 * (1 - at(s, clash, 1.8)) : 0);
    shake(x, s, clash, 60);
    for (const side of [0, 1]) for (let j = 0; j < 23; j++) { // two walls of windows push each other
      const reach = ease(at(s, 0, clash)) ** 3, edge = side ? mix(1980, line, reach) : mix(-60, line, reach);
      const lo = side ? edge + j * 40 : -80, hi = side ? 2000 : edge - j * 40; if (hi <= lo) continue;
      x.beginPath(); x.roundRect(lo, 150 + Math.sin(j * .4 + T * 1.2 + side) * 14, hi - lo, 520, 26); x.fillStyle = ramp(side ? PAL.lagoon : PAL.sunset, .95 - j / 24 * .8); x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    }
    burst(x, line, 410, s - clash, PAL.rainbow, 54, 1.3);
    const e = at(s, clash, 1.6);
    if (e > 0) f.halves.forEach((n, i) => { const wide = i ? 1920 - line : line, X = i ? line + wide / 2 : wide / 2; fit(x, num(n), wide - 130, 210, 900, true); solidText(x, num(Math.round(n * ease(e))), X, 450, 26, 'center'); fit(x, t(i ? 'card.second' : 'card.first'), wide - 100, 46, 700); solidText(x, t(i ? 'card.second' : 'card.first'), X, 560, 16, 'center'); });
    const win = t(f.halves[0] > f.halves[1] ? 'card.firstWins' : 'card.secondWins');
    if (s > 2) letters(x, win, 110, 860, fit(x, win, 1690, 130, 900, true), PAL.sunset, s - 2, {how: 'above', gap: .025});
    rise(x, t('card.duel'), 116, 965, s, 2.4, {size: 46, max: 1215, weight: 600, color: SOFT});
  });
  if (d.badges.length) add(() => `${t('card.badges')}. ${d.badges.map(b => `${t(`badge.${b.key}`)}: ${b.key === 'heavy' ? size(b.value) : num(b.value)} ${t(`badge.${b.key}.sub`)}`).join('. ')}`, (x, T, s) => {
    letters(x, t('card.badges'), 110, 265, fit(x, t('card.badges'), 1500, 160, 900, true), PAL.sunset, s, {how: 'left', gap: .04});
    const n = d.badges.length, step = 1688 / n, pals = ['sunset', 'garden', 'candy', 'lagoon', 'dawn'];
    d.badges.forEach((b, i) => {
      const u = s - .7 - i * .5, X = 116 + step * (i + .5), pal = PAL[pals[i]], R = Math.min(150, step * .43); if (u <= 0) return;
      echo(u, u < 1 ? 7 : 0, .03, (v, k) => {  // each medal spins down and lands
        const e = bounce(v / 1), turn = v > 1.6 ? 1 : Math.cos((1.6 - v) * 9), Y = 540 - 950 * (1 - e) + Math.sin(T * 1.6 + i) * 8 * at(v, 1.6, .5);
        for (let j = k === 1 ? 7 : 0; j >= 0; j--) placed(x, X + j * 6 * at(v, 1, .8), Y - j * 9 * at(v, 1, .8), 0, 1, () => { x.scale(Math.max(.06, Math.abs(turn)), 1); disc(x, 0, 0, R + 4, INK); disc(x, 0, 0, R, j ? ramp(pal, .9 - j * .11) : k === 1 ? WHITE : ramp(pal, k)); });
        if (k === 1 && Math.abs(turn) > .2) placed(x, X, Y, 0, 1, () => { x.scale(Math.abs(turn), 1); x.beginPath(); x.arc(0, 0, R * .86, 0, TAU); x.lineWidth = 8; x.strokeStyle = ramp(pal, .55); x.stroke(); const v = b.key === 'heavy' ? size(b.value) : num(b.value), z = fit(x, v, R * 1.4, 100, 900); text(x, v, 0, z * .36, INK, 'center'); });
      });
      burst(x, X, 660, u - .42, pal, 14, .6);
      rise(x, t(`badge.${b.key}`), X, 770, u, .5, {size: 42, max: step - 24, weight: 800, align: 'center'}); rise(x, t(`badge.${b.key}.sub`), X, 820, u, .65, {size: 32, max: step - 24, weight: 600, align: 'center', color: SOFT});
    });
  }, {time: 10});
  if (d.profile) {
    const {key, share, source} = d.profile, why = () => t(`why.${key}`, {p: pct(share)}), others = FACE_KEYS.filter(k => k !== key), wait = 2.7;
    add(() => `${t('card.profile')}. ${t(`profile.${key}`)}. ${why()}. ${t(`why.${source}`)}`, (x, T, s) => {
      const drum = s < wait, u = s - wait;     // the other animals file past before the right one
      shake(x, s, wait, 60);
      if (drum) { const i = Math.floor(s / wait * others.length), v = (s / wait * others.length) % 1; placed(x, 1290 + (1 - ease(v * 1.4)) * 900 - at(v, .75, .25) * 1500, 505, (1 - ease(v)) * .4, .8, () => face(x, others[i % others.length], 0, 0, 230, T, ease(v))); }
      else { const e = spring(u * .9); placed(x, 1290, 505, (1 - e) * 1.2, Math.max(.01, e), () => face(x, key, 0, 0, 250, T, ease(u / 1.6))); burst(x, 1290, 505, u, PAL[FACE_PAL[key]], 60, 1.4); }
      setFont(x, 46, 700); text(x, t('card.profile'), 116, 170);
      const name = t(`profile.${key}`), z = fit(x, name, 1180, 320, 900, true);
      if (drum) { setFont(x, 320, 900, true); solidText(x, '?', 106, 850 + Math.sin(s * 14) * 8, 26); } else if (u > 1.9) { setFont(x, z, 900, true); solidText(x, name, 106, 850, 26); } else letters(x, name, 106, 850, z, PAL[FACE_PAL[key]], u, {how: 'depth', gap: .05});
      rise(x, why(), 116, 940, s, wait + .7, {size: 50, max: 1215}); rise(x, t(`why.${source}`), 116, 1000, s, wait + 1, {size: 40, max: 1215, weight: 600, color: SOFT});
    }, {time: 12});
  }

  // Empty chapters disappear; the others open with their title.
  const kept = chapters.filter(c => c.cards.length), cards = [];
  kept.forEach((c, i) => {
    if (c.key) c.cards.unshift({time: 3.6, say: () => `${t('chapter.label', {n: i})}. ${t(`chapter.${c.key}`)}`, draw: (x, T, s) => title(x, T, s, t('chapter.label', {n: i}), t(`chapter.${c.key}`), PAL[['sunset', 'sunset', 'garden', 'candy', 'rainbow'][i % 5]])});
    c.cards.forEach(card => cards.push({...card, chapter: i}));
  });
  return cards;
}

/** Chapter title: a tunnel of windows rushing past. */
function title(x, T, s, small, big, pal) {
  const n = 15, move = (T * .55) % 1, e = ease(s / .8);
  for (let j = n; j >= 0; j--) {
    const q = (j - move) / n, k = .74 + 2.6 * Math.max(0, q) ** 1.6; if (q < 0) continue;
    placed(x, 960 + Math.sin(q * 3 + T * .8) * q * 190, 540 + Math.cos(q * 3 + T * .6) * q * 90, Math.sin(q * 2.4 + T * .5) * q * .3 * e, mix(6, k, e), () => { x.beginPath(); x.roundRect(-900, -470, 1800, 940, 44); x.fillStyle = ramp(pal, 1 - q); x.fill(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); });
  }
  placed(x, 960, 540, 0, mix(4, 1, e), () => { x.beginPath(); x.roundRect(-660, -345, 1320, 690, 36); x.fillStyle = INK; x.fill(); });
  const z = fit(x, big, 1180, 260, 900, true), wide = x.measureText(big).width;
  rise(x, small, 960, 400, s, .45, {size: 50, align: 'center', color: ramp(pal, .85)});
  if (s > .35) letters(x, big, 960 - wide / 2, 540 + z * .42, z, pal, s - .35, {how: 'depth', gap: .045});
}

/** The 1080x1920 picture. No file name, ever; the site only when `showSite` is true. */
export function drawSummary(x, d, {T = 1.2, showSite = false} = {}) {
  const f = d.files, site = showSite && d.web ? d.web.sites[0].host : null, kind = topKind(d);
  x.fillStyle = INK; x.fillRect(0, 0, 1080, 1920);
  if (d.profile) {
    const {key, share} = d.profile, name = t(`profile.${key}`);
    face(x, key, 540, 530, 200, T);
    setFont(x, 48, 700); text(x, t('sum.title'), 80, 128);
    fit(x, name, 920, 250, 900, true); solidText(x, name, 72, 990, 20);
    const why = t(`why.${key}`, {p: pct(share)}); fit(x, why, 920, 42, 600); text(x, why, 80, 1065);
  } else {
    const z = fit(x, '2026', 860, 330, 900, true);
    trail(x, '2026', 72, 880, z, PAL.sunset, q => [q * 330 + Math.sin(q * 4.2 + T * .6) * q * 90, -q * 520 + Math.sin(q * 6 + T * .5) * q * 60, 1 - q * .6, Math.sin(q * 3) * q * .1]);
    setFont(x, 48, 700); text(x, t('sum.title'), 80, 1010);
  }
  const all = [];
  if (f) all.push([num(f.total), t(f.total === 1 ? 'sum.file' : 'sum.files'), 'sunset']);
  if (f && f.topMonth !== null) all.push([month(f.topMonth), t('sum.month'), 'ember']);
  if (f && f.topHour !== null) all.push([hour(f.topHour), t('sum.hour'), 'lagoon']);
  if (kind) all.push([pct(kind.count / f.total), t(`sum.kind.${kind.key}`), 'garden']);
  if (f?.streak) all.push([num(f.streak.days), t('sum.streak'), 'dawn']);
  if (f?.bytes) all.push([size(f.bytes), t('sum.bytes'), 'candy']);
  const stats = all.slice(0, site ? 4 : 6), rows = Math.ceil(stats.length / 2) + (site ? 1 : 0), tight = rows > 2, top = tight ? 1262 : 1340, step = tight ? 222 : 265;
  stats.forEach(([v, label, pal], i) => {
    const X = 80 + (i % 2) * 480, Y = top + (i >> 1) * step;
    stack(x, v, X, Y, 430, tight ? 106 : 120, PAL[pal]); setFont(x, 38, 600); text(x, label, X, Y + 54);
  });
  if (site) {
    const Y = top + Math.ceil(stats.length / 2) * step;
    stack(x, named(x, site, 870, 100, 44, 900), 80, Y, 920, 100, PAL.candy); setFont(x, 38, 600); text(x, t('sum.site'), 80, Y + 54);
  }
  setFont(x, 30, 600); text(x, 'Wrapped PC 2026', 80, 1862, SOFT);
  if (d.demo) text(x, t('sum.demo'), 1000, 1862, SOFT, 'right');
}
export {FACE_PAL};
