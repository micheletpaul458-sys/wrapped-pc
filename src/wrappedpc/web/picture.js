// The 1080x1920 pictures to share: the summary, and one for each card.
// None of them shows the name of a file, a folder or a site unless the person ticked the box.
import {t, num, pct, month, monthIn, hour, day, size, clock, weekday, dayMonth} from './i18n.js';
import {PAL, WHITE, SOFT, INK, FACE_PAL, clamp, ramp, fit, setFont, text, solidText, trail, stack, face, columns, measure, sheen, put, flush, rampRGB, tileShape} from './art.js';
import {placed} from './motion.js';
import {pile, chain, asleep, moon, growing, lens, ribbons, folder, planets, orbs, heart, medal} from './scenes.js';

export const topKind = d => d.files?.kinds.find(k => k.key !== 'other');

/** Shrinks to `max`; below `least` pixels, cuts the middle so that the extension stays visible. */
export function named(x, s, max, big, least, weight = 700, wide = false) {
  if (fit(x, s, max, big, weight, wide) >= least) return s;
  setFont(x, least, weight, wide);
  const letters = [...s]; let keep = letters.length;
  const cut = () => `${letters.slice(0, Math.ceil(keep * .65)).join('')}…${letters.slice(letters.length - Math.floor(keep * .35)).join('')}`;
  while (keep > 6 && x.measureText(cut()).width > max) keep--;
  return cut();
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
  signature(x, d);
}

/** The name of the program, and where to find it. */
function signature(x, d) {
  setFont(x, 30, 700); solidText(x, 'Wrapped PC 2026', 80, 1842, 10); if (d.demo) solidText(x, t('sum.demo'), 1000, 1842, 10, 'right');
  setFont(x, 28, 600); x.textAlign = 'left'; x.lineWidth = 10; x.strokeStyle = INK; x.strokeText(HOME, 80, 1882); text(x, HOME, 80, 1882, SOFT);
}
const HOME = 'github.com/micheletpaul458-sys/wrapped-pc';
const T = 1.2, DONE = 99;                // the drawings, once settled
const files = n => `${num(n)} ${t(n === 1 ? 'sum.file' : 'sum.files')}`;
const pages = n => t(n === 1 ? 'card.page' : 'card.pages', {n: num(n)});
const span = r => r.first ? t('card.range', {a: dayMonth(r.first), b: dayMonth(r.last)}) : '';
/** Shows a drawing of the 1920x1080 stage: its point (cx, cy) goes to the middle of the free space. */
const scene = (x, cx, cy, k, draw, angle = 0) => placed(x, 540, 730, angle, k, () => { x.translate(-cx, -cy); draw(); });

/**
 * One picture per card. `pal` colours, `art` the drawing (a tall trail of `big` when there is none),
 * then `big`, `label` and `sub` below; `foot` is a chart under them. `show`: names are allowed.
 */
const PICTURES = {
  files: ({files: f}) => ({pal: 'sunset', big: num(f.total), label: t(f.total === 1 ? 'card.filesOne' : 'card.files'), sub: f.created === null ? t('card.filesSub') : t('card.filesCreated', {n: num(f.created)})}),
  month: ({files: f}) => ({pal: 'ember', big: month(f.topMonth), label: t('pic.month'), sub: files(f.months[f.topMonth]), foot: x => columns(x, f.months, f.topMonth, PAL.ember, 80, 1735, 920, 130, 9, f.months.map((_, i) => [i, month(i, 'narrow')]))}),
  weekday: ({files: f}) => ({pal: 'sunset', big: weekday(f.topWeekday), label: t('pic.weekday'), sub: files(f.weekdays[f.topWeekday]), foot: x => columns(x, f.weekdays, f.topWeekday, PAL.sunset, 80, 1735, 920, 130, 9, f.weekdays.map((_, i) => [i, weekday(i, 'short')]))}),
  record: ({files: f}) => ({pal: 'dawn', art: x => scene(x, 1425, 560, 1.12, () => pile(x, DONE, f.record.count)), big: num(f.record.count), label: t('card.record'), sub: dayMonth(f.record.date)}),
  streak: ({files: f}) => ({pal: 'garden', art: x => scene(x, 975, 260, .84, () => chain(x, T, DONE, f.streak.days), -.92), big: t('card.days', {n: num(f.streak.days)}), label: t('card.streak'), sub: span(f.streak)}),
  pause: ({files: f}) => ({pal: 'lagoon', art: x => scene(x, 1345, 340, 1.12, () => asleep(x, T, DONE)), big: t('card.days', {n: num(f.pause.days)}), label: t('pic.pause'), sub: span(f.pause)}),
  year: d => ({pal: 'sunset', art: x => calendar(x, d), big: num(d.files.activeDays), label: t('card.year', {n: num(d.files.days.length)}), sub: ''}),
  hour: ({files: f}) => ({pal: 'lagoon', big: hour(f.topHour), label: t('pic.hour'), sub: files(f.hours[f.topHour]), foot: x => columns(x, f.hours, f.topHour, PAL.lagoon, 80, 1735, 920, 130, 9, [0, 6, 12, 18].map(i => [i, hour(i)]))}),
  latest: ({files: f}) => ({pal: 'lagoon', art: x => scene(x, 1180, 470, .95, () => moon(x, T, DONE)), big: clock(f.latest.hour, f.latest.minute), label: t('pic.latest'), sub: dayMonth(f.latest.date)}),
  kind: d => { const f = d.files, k = topKind(d); return {pal: 'garden', big: pct(k.count / f.total), label: t(`sum.kind.${k.key}`), sub: files(f.total), foot: x => shares(x, f)}; },
  bytes: ({files: f}) => ({pal: 'ember', big: size(f.bytes), label: t('pic.bytes'), sub: t('card.bytesSub', {n: num(Math.round(f.bytes / 5e6))})}),
  biggest: ({files: f}, show) => ({pal: 'candy', art: x => scene(x, 800, 420, .64, () => { growing(x, T, DONE); const s = show ? named(x, f.biggest.name, 1080, 200, 90, 900) : '?'; if (!show) setFont(x, 330, 900, true); text(x, s, 730, show ? 660 : 720, INK, 'center'); }), big: size(f.biggest.bytes), label: t('pic.biggest'), sub: ''}),
  shots: ({files: f}) => ({pal: 'garden', art: x => scene(x, 1340, 460, .8, () => lens(x, T, DONE, f.shots.count)), big: num(f.shots.count), label: t('card.shots'), sub: f.shots.topMonth === null ? '' : t('card.shotsSub', {m: monthIn(f.shots.topMonth), n: num(f.shots.best)})}),
  names: ({files: f}, show) => ({pal: 'candy', art: x => scene(x, 960, 385, 1.5, () => ribbons(x, T, DONE, [['final', f.names.final, 'sunset'], ['v2', f.names.version, 'lagoon'], [t('card.copyWord'), f.names.copy, 'candy']].filter(r => r[1]))), big: num(f.names.count), label: t('card.names'), sub: show && f.names.best ? t('card.namesBest', {name: f.names.best}) : ''}),
  oldest: ({files: f}, show) => ({pal: 'dawn', big: f.oldest.date.slice(0, 4), label: t('pic.oldest'), sub: show ? f.oldest.name : ''}),
  folder: ({files: f}, show) => ({pal: 'sunset', art: x => scene(x, 1360, 440, 1.15, () => folder(x, T, DONE)), big: num(f.folder.count), label: t('pic.folder'), sub: show ? f.folder.name : ''}),
  site: ({web: w}, show) => show ? {pal: 'candy', big: w.sites[0].host, label: t('sum.site'), sub: pages(w.sites[0].count)} : {pal: 'candy', big: num(w.sites[0].count), label: t('pic.site'), sub: ''},
  distinct: ({web: w}) => ({pal: 'rainbow', art: x => scene(x, 1330, 480, 1.06, () => planets(x, T, DONE, w.distinct)), big: num(w.distinct), label: t('card.distinct'), sub: t('card.distinctSub', {n: num(w.visits)})}),
  dayNight: ({web: w}, show) => ({pal: 'lagoon', art: x => {
    placed(x, 540, 480, 0, .92, () => { x.translate(-490, -370); orbs(x, T, DONE, [0]); }); placed(x, 540, 1230, 0, .92, () => { x.translate(-1430, -370); orbs(x, T, DONE, [1]); });
    [['card.morning', w.dayNight.morning, 800, PAL.dawn[3]], ['card.night', w.dayNight.night, 1550, PAL.lagoon[2]]].forEach(([key, host, Y, color]) => {
      setFont(x, 46, 700); solidText(x, t(key), 540, Y, 14, 'center'); text(x, t(key), 540, Y, color, 'center');
      const s = show ? named(x, host, 920, 130, 50, 900) : '???'; if (!show) setFont(x, 130, 900, true); solidText(x, s, 540, Y + 125, 18, 'center');
    });
  }}),
  crush: ({web: w}, show) => ({pal: 'candy', art: x => scene(x, 1190, 430, 1, () => heart(x, T, DONE)), big: show ? w.crush.host : pages(w.crush.count), label: t('pic.crush'), sub: show ? `${pages(w.crush.count)} · ${span(w.crush)}` : span(w.crush)}),
  duel: ({files: f}) => ({pal: 'lagoon', art: x => {     // the two halves push each other, one above the other
    const line = 190 + 980 * clamp(f.halves[0] / (f.halves[0] + f.halves[1]), .25, .75);
    for (const side of [0, 1]) for (let j = 0; j < 14; j++) {
      const top = side ? line + j * 42 : 190, end = side ? 1170 : line - j * 42; if (end - top < 40) continue;
      x.beginPath(); x.roundRect(80 + Math.sin(j * .5 + side) * 14, top, 920, end - top, 26); x.fillStyle = sheen(x, side ? PAL.lagoon : PAL.sunset, .95 - j / 15 * .8, top, end); x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    }
    f.halves.forEach((n, i) => { const Y = i ? (line + 1170) / 2 : (190 + line) / 2; fit(x, num(n), 760, 190, 900, true); solidText(x, num(n), 540, Y + 40, 26, 'center'); setFont(x, 44, 700); solidText(x, t(i ? 'card.second' : 'card.first'), 540, Y + 115, 16, 'center'); });
  }, big: t(f.halves[0] > f.halves[1] ? 'pic.firstWins' : 'pic.secondWins'), label: t('card.duel'), sub: ''}),
  badges: ({badges: b}) => ({pal: 'rainbow', art: x => {
    const spots = [[[540, 640]], [[290, 640], [790, 640]], [[290, 400], [790, 400], [540, 890]], [[290, 400], [790, 400], [290, 890], [790, 890]], [[290, 330], [790, 330], [290, 715], [790, 715], [540, 1100]]][b.length - 1], R = b.length === 5 ? 105 : 150;
    b.forEach(({key, value}, i) => {
      const [X, Y] = spots[i]; medal(x, X, Y, R, PAL[['sunset', 'garden', 'candy', 'lagoon', 'dawn'][i]], key === 'heavy' ? size(value) : num(value));
      fit(x, t(`badge.${key}`), 460, 44, 800); solidText(x, t(`badge.${key}`), X, Y + R + 62, 12, 'center'); fit(x, t(`badge.${key}.sub`), 460, 34, 600); text(x, t(`badge.${key}.sub`), X, Y + R + 106, SOFT, 'center');
    });
  }, big: t('pic.badges'), label: '', sub: ''}),
  profile: ({profile: p}) => ({pal: FACE_PAL[p.key], art: x => face(x, p.key, 540, 760, 225, T), big: t(`profile.${p.key}`), label: t(`why.${p.key}`, {p: pct(p.share)}), sub: t(`why.${p.source}`)}),
};
/** The name a picture hides, or null when it has none. */
export const secretOf = (key, d) => ({biggest: () => d.files.biggest.name, names: () => d.files.names.best, oldest: () => d.files.oldest.name, folder: () => d.files.folder.name,
  site: () => d.web.sites[0].host, crush: () => d.web.crush.host, dayNight: () => [...new Set([d.web.dayNight.morning, d.web.dayNight.night])].join(', ')}[key]?.() || null);
export const paletteOf = (key, d) => PICTURES[key](d, false).pal;

function calendar(x, d) {                // one column per month
  const max = Math.max(...d.files.days), tile = tileShape(62, 25, 7, 0); let i = 0;
  setFont(x, 32, 700);
  for (let m = 0; m < 12; m++) {
    const X = 116 + m * 77; text(x, month(m, 'narrow'), X, 218, SOFT, 'center');
    for (let dd = 0; new Date(d.year, m, dd + 1).getMonth() === m; dd++, i++) {
      const v = d.files.days[i], Y = 256 + dd * 32;
      put(tile, X, Y, v ? rampRGB(PAL.sunset, .12 + .88 * Math.sqrt(v / max)) : [.12, .118, .15], {lit: v ? .8 : 0});
    }
  }
  flush(x);
}
function shares(x, f) {                  // one bar cut in parts, with the names that fit
  let X = 80;
  f.kinds.forEach((k, i) => {
    const wide = k.count / f.total * 920; x.fillStyle = k.key === f.kinds.find(v => v.key !== 'other').key ? WHITE : ramp(PAL.garden, .9 - i * .14);
    x.beginPath(); x.roundRect(X, 1640, Math.max(3, wide - 8), 80, Math.min(12, wide / 3)); x.fill(); setFont(x, 30, 600);
    if (x.measureText(t(`kind.${k.key}`)).width < wide - 14) text(x, t(`kind.${k.key}`), X, 1762);
    X += wide;
  });
}
/** Cuts a sentence into as few lines as possible, of similar lengths. */
function lines(s, size, weight, wide = false) {
  const words = s.replace(/([«‘“„]) /g, '$1\u00a0').replace(/ ([»?!:])/g, '\u00a0$1').split(' ');
  const cut = max => words.reduce((out, w) => { const longer = out.length ? `${out[out.length - 1]} ${w}` : w; if (out.length && measure(longer, size, weight, wide) <= max) out[out.length - 1] = longer; else out.push(w); return out; }, []);
  const best = cut(920); let max = 920;
  while (max > 300 && cut(max - 20).length === best.length && cut(max - 20).every(l => measure(l, size, weight, wide) <= max - 20)) max -= 20;
  return cut(max);
}
/** The picture of one card. */
export function drawPicture(x, key, d, {show = false} = {}) {
  const {pal, art, big, label, sub, foot} = PICTURES[key](d, show), colors = PAL[pal];
  x.fillStyle = INK; x.fillRect(0, 0, 1080, 1920);
  for (const [k, X, Y, r] of [[.12, 900, 250, 1100], [.42, 120, 1750, 1000]]) {   // the same glow as on the screen
    const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, ramp(colors, k)); g.addColorStop(1, INK); x.globalAlpha = .26; x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  }
  x.globalAlpha = 1;
  const under = label ? lines(label, 58, 700) : [], last = sub ? lines(sub, 42, 600).length > 2 ? [named(x, sub, 920, 42, 30, 600)] : lines(sub, 42, 600) : [];
  const Y = foot ? 1330 : 1660 - under.length * 68 - last.length * 56;
  if (art) { x.save(); art(x); x.restore(); }
  if (big && big.includes(' ') && fit(x, big, 920, 330, 900, true) < 110) {   // a sentence rather than a number
    const both = lines(big, 88, 900, true), z = Math.min(...both.map(l => fit(x, l, 920, 130, 900, true))); setFont(x, z, 900, true);
    both.forEach((l, i) => solidText(x, l, 72, Y - (both.length - 1 - i) * z * 1.02, 16));
  } else if (big) {
    const s = named(x, big, 920, 330, 60, 900, true), z = parseFloat(x.font.match(/([\d.]+)px/)[1]), rise = Math.max(700, Y - 420);
    if (!art) trail(x, s, 72, Y, z, colors, q => [Math.sin(q * 4.4 + .5) * q * 210 + q * 60, -q * rise + Math.sin(q * 6) * q * 60, 1 - q * .55, Math.sin(q * 3) * q * .14], {n: 90, front: false});
    setFont(x, z, 900, true); solidText(x, s, 72, Y, Math.max(16, z * .09));
  }
  setFont(x, 58, 700); under.forEach((s, i) => solidText(x, s, 80, Y + 100 + i * 68, 14));
  last.forEach((s, i) => { fit(x, s, 920, 42, 600); x.lineWidth = 12; x.strokeStyle = INK; x.strokeText(s, 80, Y + 100 + under.length * 68 + i * 56); text(x, s, 80, Y + 100 + under.length * 68 + i * 56, SOFT); });
  foot?.(x);
  setFont(x, 48, 700); solidText(x, t('sum.title'), 80, 128, 14);
  signature(x, d);
}
