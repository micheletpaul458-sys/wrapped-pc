// Music and sounds, all computed on the spot: there is no audio file. The sounds follow the chords of the music.
const BEAT = 60 / 100, BAR = BEAT * 4;
const hz = note => 440 * 2 ** ((note - 69) / 12);
// [bass, four notes]: A minor 9, F major 7, C add 9, G 6/9, D minor 9, E minor 7.
const AM = [45, [57, 60, 64, 71]], F = [41, [57, 60, 64, 65]], C = [48, [55, 60, 64, 74]], G = [43, [55, 59, 64, 69]], DM = [38, [57, 60, 64, 65]], EM = [40, [55, 59, 62, 64]];
// One mood per chapter: its chords, and how loud each part is.
const MOODS = [
  {chords: [AM, F, C, G], kick: 0, hat: 0, bass: .5, pluck: .6},
  {chords: [AM, F, C, G], kick: .8, hat: .7, bass: 1, pluck: .8},
  {chords: [F, G, AM, C], kick: .8, hat: .5, bass: 1, pluck: 1},
  {chords: [DM, AM, F, EM], kick: .55, hat: .9, bass: .8, pluck: 1},
  {chords: [F, G, AM, G], kick: 1, hat: 1, bass: 1, pluck: 1},
];

/** Everything that makes a sound, on any audio context. */
export function instruments(ctx) {
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), music = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain(), end = ctx.createGain();
  limit.threshold.value = -12; limit.ratio.value = 6; limit.attack.value = .004; limit.release.value = .2;
  master.gain.value = .8; music.gain.value = .5; wet.gain.value = .35; end.gain.value = .72;
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), tail = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
  for (const b of [noise, tail]) for (let c = 0; c < b.numberOfChannels; c++) { const v = b.getChannelData(c); for (let i = 0; i < v.length; i++) v[i] = (Math.random() * 2 - 1) * (b === tail ? (1 - i / v.length) ** 3 : 1); }
  room.buffer = tail; room.connect(wet).connect(master); music.connect(master); master.connect(limit).connect(end).connect(ctx.destination);
  let effects = null, chord = AM;
  const fresh = () => {                  // the sounds of the previous card fade when another one opens
    if (effects) { const old = effects; old.gain.setTargetAtTime(0, ctx.currentTime, .06); setTimeout(() => old.disconnect(), 800); }
    effects = ctx.createGain(); effects.connect(master);
  };
  fresh();

  const shape = (to, at, attack, hold, release, level, echo = 0) => {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + attack); g.gain.setValueAtTime(level, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(.0001, at + attack + hold + release); g.connect(to);
    if (echo) { const e = ctx.createGain(); e.gain.value = echo; g.connect(e).connect(room); }
    return g;
  };
  const tone = (to, type, from, at, length, bend) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); if (bend) o.frequency.exponentialRampToValueAtTime(bend[0], at + bend[1]); o.connect(to); o.start(at); o.stop(at + length); return o; };
  const hiss = (to, type, from, at, length, until, q = .8) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, at); if (until) f.frequency.exponentialRampToValueAtTime(until, at + length); s.connect(f).connect(to); s.start(at, Math.random() * .8); s.stop(at + length);
  };
  const pluck = (to, note, at, level, length = .5, echo = .5) => { const g = shape(to, at, .004, 0, length, level, echo); tone(g, 'triangle', hz(note), at, length + .05); tone(shape(g, at, .002, 0, length * .3, .5), 'sine', hz(note + 12), at, length + .05); };

  /** One bar of music starting at `at`. */
  const bar = (n, at, mood) => {
    const m = MOODS[mood], [root, notes] = chord = m.chords[n % 4];
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.setValueAtTime(500, at); soft.frequency.linearRampToValueAtTime(1100, at + BAR / 2); soft.frequency.linearRampToValueAtTime(500, at + BAR);
    soft.connect(shape(music, at, .5, BAR - .5, .9, .07, .6));
    for (const note of notes) for (const drift of [-5, 5]) tone(soft, 'sawtooth', hz(note), at, BAR + .9).detune.value = drift;
    for (const [when, up] of [[0, 0], [1.5, 0], [2.5, 12], [3, 0]]) { const g = shape(music, at + when * BEAT, .012, .16, .22, .34 * m.bass); tone(g, 'triangle', hz(root + up), at + when * BEAT, .5); }
    for (let i = 0; i < 8; i++) if ((i * 5 + n * 3) % 8 < 5) pluck(music, notes[(i * 3 + n) % 4] + (i % 3 ? 12 : 0), at + i * BEAT / 2, .1 * m.pluck * (i % 2 ? .7 : 1));
    for (let i = 0; i < 4; i++) {
      if (m.kick) tone(shape(music, at + i * BEAT, .003, .03, .2, .5 * m.kick), 'sine', 115, at + i * BEAT, .3, [44, .12]);
      if (m.hat) hiss(shape(music, at + (i + .5) * BEAT, .002, 0, .06, .09 * m.hat), 'highpass', 7500, at + (i + .5) * BEAT, .08);
    }
  };

  const stab = (at, level, up = 0) => chord[1].forEach((note, i) => pluck(effects, note + 12 + up, at + i * .012, level, 1.1, .7));
  const CUES = {
    /** Something heavy lands. */
    hit(at, power = 1) {
      tone(shape(effects, at, .003, .05, .5, .8 * power), 'sine', 150, at, .7, [38, .25]);
      hiss(shape(effects, at, .002, .01, .22, .28 * power, .8), 'lowpass', 3200, at, .3, 300); stab(at, .1 * power);
    },
    reveal(at, power = 1) { chord[1].forEach((note, i) => pluck(effects, note + 12, at + i * .06, .15 * power, 1.2, .8)); },
    /** A number running up: ticks that climb, closer and closer. */
    count(at, length = 2, down = false) {
      const n = Math.round(length * 13);
      for (let i = 0; i < n; i++) { const u = i / n, k = down ? n - 1 - i : i; pluck(effects, chord[1][k % 4] + 12 + 12 * Math.floor(k / n * 2), at + length * u ** .85, .04 + .05 * u, .09, .15); }
    },
    whoosh(at, power = 1) { hiss(shape(effects, at, .16, 0, .34, .13 * power, .3), 'bandpass', 380, at, .5, 2600, 1.1); },
    sparkle(at) { for (let i = 0; i < 9; i++) pluck(effects, chord[1][(i * 3) % 4] + 24 + (i % 2) * 12, at + i * .055, .05, .5, .9); },
    medal(at, i = 0) { for (const up of [0, 7]) pluck(effects, 72 + [0, 2, 4, 7, 9][i % 5] + up, at, .13, .9, .8); tone(shape(effects, at, .003, .02, .16, .35), 'sine', 130, at, .25, [55, .1]); },
    shutter(at) { for (const d of [0, .09]) hiss(shape(effects, at + d, .001, .008, .03, .35, .3), 'bandpass', 2600, at + d, .06, 1500, .7); },
    lull(at) { [16, 12, 7, 4, 0].forEach((up, i) => pluck(effects, 57 + up, at + i * .32, .13, 1.4, 1)); },
    heart(at) { for (let i = 0; i < 4; i++) for (const d of [0, .17]) tone(shape(effects, at + i * 1.257 + d, .008, .03, .15, d ? .4 : .6), 'sine', 85, at + i * 1.257 + d, .25, [45, .12]); },
    roll(at, length = 2.7) { for (let t = 0; t < length; t += .075) hiss(shape(effects, at + t, .002, .01, .07, .05 + .16 * (t / length) ** 2, .3), 'bandpass', 900, at + t, .1, 500, .6); hiss(shape(effects, at, length, 0, .05, .1), 'bandpass', 300, at, length + .05, 3500, 1.5); },
    right(at) { [0, 4, 7, 12, 16].forEach((up, i) => pluck(effects, 72 + up, at + i * .075, .17, .8, .7)); },
    wrong(at) { [7, 3].forEach((up, i) => pluck(effects, 57 + up, at + i * .17, .2, .4, .3)); },
  };
  return {master, bar, fresh, cue: (name, at, ...more) => CUES[name](at, ...more)};
}

// ---------- in the program
let ctx = null, play = null, next = 0, bars = 0, mood = 0, on = true;
const LEVEL = .8;
function schedule() {                    // always a little ahead, so that a busy moment never cuts the music
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + .05;
  while (next < ctx.currentTime + .6) { play.bar(bars++, next, mood); next += BAR; }
}
const awake = () => { if (ctx) (on && !document.hidden ? ctx.resume() : ctx.suspend()).catch(() => {}); };
/** Browsers only allow sound after a first click or key. */
function begin() {
  if (ctx || !on) return;
  try { ctx = new AudioContext({latencyHint: 'interactive'}); play = instruments(ctx); } catch { ctx = null; on = false; return; }
  play.master.gain.setValueAtTime(0, 0); play.master.gain.linearRampToValueAtTime(LEVEL, .8);
  ctx.onstatechange = schedule; awake(); setInterval(schedule, 150); schedule();
}
for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, begin);
document.addEventListener('visibilitychange', awake);

export const sound = {
  get on() { return on; },
  toggle() { on = !on; begin(); awake(); return on; },
  mood(n) { mood = Math.min(n, MOODS.length - 1); },
  fresh() { if (ctx) play.fresh(); },
  cue(name, ...more) { if (ctx?.state === 'running') play.cue(name, ctx.currentTime + .01, ...more); },
};
export {BAR};
