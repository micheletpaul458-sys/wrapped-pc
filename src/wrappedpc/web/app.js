import {t, num, setLang, getLang, loadLanguages, LANGS} from './i18n.js';
import {useGraphicsCard, setResolution, setStamping} from './stamp.js';
import {backdrop, bloom, dust} from './air.js';
import {INK, WHITE, PAL, FACE_PAL, SOFT, ease, clamp, ramp, sheen, fit, setFont, text, trail, setDetail, getDetail} from './art.js';
import {burst} from './motion.js';
import {buildCards} from './cards.js';
import {drawSummary, drawPicture, paletteOf, secretOf} from './picture.js';
import {sound} from './sound.js';

const $ = id => document.getElementById(id);
const token = location.hash.slice(1);
history.replaceState(null, '', '/');
const api = async (action, body = {}, headers = {}) => {
  const r = await fetch(`/api/${action}`, {method: 'POST', headers: {'X-Token': token, ...headers}, body: body instanceof Blob ? body : JSON.stringify(body)});
  if (!r.ok) throw new Error(action);
  return r.json();
};

const ENTER = 1.7;          // seconds for the other screens to unfold
const SWAP = .75;           // seconds for the previous card to leave
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = $('stage'), x = stage.getContext('2d', {alpha: false});
let screen = 'wait', boot = null, data = null, cards = [], index = 0, notice = null;
let started = performance.now(), clock = 0, last = performance.now(), paused = false, dirty = true;
let answered = null, snapshot = null, swapStart = 0, direction = 1, scanCount = 0, scanShown = 0, scanPhase = 'files', scanId = 0, quality = 1;
let single = null, held = 0, heard = 0;  // card being shared, where it was, and the last sound played


const memory = document.createElement('canvas'), memoryX = memory.getContext('2d', {alpha: false});

// ---------- drawing
function place() {                       // a 1920x1080 scene centred in the window, whatever its shape
  const k = Math.min(stage.width / 1920, stage.height / 1080);
  x.setTransform(k, 0, 0, k, (stage.width - 1920 * k) / 2, (stage.height - 1080 * k) / 2);
}
function resize() {
  const d = Math.min(2, devicePixelRatio || 1) * quality, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; dirty = true; }
}
const SCENES = {
  wait() {},
  setup(T, p) {
    place(); const g = ease(p);
    setFont(x, 330, 900, true);
    trail(x, '20', 1210, 560, 330, PAL.sunset, q => [(q * 300 + Math.sin(q * 4.2 + T * .6) * q * 150) * g, (-q * 420 + Math.sin(q * 6 + T * .5) * q * 80) * g, 1 - q * .6 * g, Math.sin(q * 3 + T * .4) * q * .16 * g]);
    trail(x, '26', 1210, 850, 330, PAL.lagoon, q => [(-q * 40 + Math.sin(q * 4 + T * .5 + 1) * q * 260) * g, (q * 330 + Math.sin(q * 6 + T * .5) * q * 60) * g, 1 - q * .6 * g]);
  },
  scan(T, p, still) {
    place();
    scanShown = still ? scanCount : scanShown + (scanCount - scanShown) * .12;
    const browser = scanPhase !== 'files', title = browser ? t('scan.browser', {name: t(`browser.${scanPhase}`)}) : t('scan.files');
    const s = num(Math.round(scanShown)), size = fit(x, s, 1300, 380, 900, true), g = ease(p);
    trail(x, s, 100, 660, size, browser ? PAL.lagoon : PAL.sunset, q => [(Math.sin(q * 5 + T * 1.6) * 300 * q + q * 420) * g, (-q * 440 + Math.cos(q * 5 + T * 1.6) * q * 130) * g, 1 - q * .65]);
    fit(x, title, 1600, 60, 700); text(x, title, 106, 785); setFont(x, 40, 600); text(x, t('scan.filesNote'), 106, 850, SOFT);
  },
  notice() {},
  cards(T, p, still) {
    place(); cards[index].draw(x, T, still ? 99 : p * ENTER);
    if (answered && !still) burst(x, 520, 560, (performance.now() - answered.at) / 1000, answered.right ? PAL.rainbow : PAL.ember, answered.right ? 70 : 16, answered.right ? 1.4 : .6);
  },
  share(T, p) {                          // the picture itself is a window leaving a trail
    const r = $('preview').getBoundingClientRect(), d = stage.width / innerWidth, g = ease(p), pal = PAL[single ? paletteOf(single.key, data) : data.profile ? FACE_PAL[data.profile.key] : 'sunset'];
    x.setTransform(d, 0, 0, d, 0, 0);
    for (let i = 22; i > 0; i--) {
      const q = i / 22 * g;
      x.beginPath(); x.roundRect(r.left + q * 120 + Math.sin(q * 4 + T * .6) * q * 40, r.top - q * 130 + Math.sin(q * 5 + T * .5) * q * 22, r.width, r.height, 16);
      x.fillStyle = sheen(x, pal, 1 - i / 23, r.top, r.bottom); x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke();
    }
  },
};
function leaving(now) {                  // the previous card slides off as a window trail
  const v = Math.max(0, now - swapStart) / 1000 / SWAP;
  if (!snapshot || v >= 1) { snapshot = null; return; }
  const W = stage.width, H = stage.height, n = 12;
  x.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = n; i >= 0; i--) {
    const u = clamp(v * 1.35 - i * .028), e = u * u * (3 - 2 * u), X = -direction * W * 1.12 * e, Y = -H * .10 * Math.sin(e * Math.PI), k = 1 - .16 * Math.sin(Math.min(1, e * 2) * Math.PI / 2);
    if (i && e <= 0) continue;
    x.save(); x.translate(X + W * (1 - k) / 2, Y + H * (1 - k) / 2); x.scale(k, k);
    x.beginPath(); x.roundRect(0, 0, W, H, 26 * Math.min(1, e * 8));
    if (i) { x.fillStyle = ramp(PAL.sunset, i / n); x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke(); }
    else { x.clip(); x.drawImage(snapshot, 0, 0); }
    x.restore();
  }
}
// Slower computers get a lighter picture rather than a jerky one.
const LEVELS = [
  {card: true, sharp: 1, bloom: true, dust: true, detail: 1, quality: 1},
  {card: true, sharp: .7, bloom: false, dust: true, detail: 1, quality: 1},
  {card: false, sharp: 1, bloom: false, dust: false, detail: .8, quality: 1},
  {card: false, sharp: 1, bloom: false, dust: false, detail: .6, quality: .8},
  {card: false, sharp: 1, bloom: false, dust: false, detail: .45, quality: .65},
];
const TOO_SLOW = .0205;                  // seconds per picture, a little under 50 a second
let level, spent = 0, drawn = 0, tries = [], settled = false;
function setLevel(n) { level = n; const l = LEVELS[n]; setStamping(l.card); setResolution(l.sharp); setDetail(l.detail); quality = l.quality; spent = drawn = 0; }
setLevel(useGraphicsCard(stage) ? 0 : 2);
function pace(dt) {
  if (settled) return;
  spent += dt; drawn++;
  if (spent < 1.2) return;
  const mean = spent / drawn; spent = drawn = 0;
  if (mean < TOO_SLOW) return;
  tries.push([mean, level]);
  // Three levels without any gain: the screen itself is slow (battery saver), so give the quality back.
  if (tries.length === 3 && mean > tries[0][0] * .9) { setLevel(tries[0][1]); settled = true; return; }
  if (level < LEVELS.length - 1) setLevel(level + 1); else settled = true;
}
let shown = [];
function frame(now) {
  requestAnimationFrame(frame);          // asked for first: an error in one picture must never freeze the program
  const dt = Math.min(.1, Math.max(0, now - last) / 1000); last = now;
  const still = reduced.matches;
  if (screen === 'cards' && !paused && !still && !document.hidden) {
    clock += dt;
    if (clock >= cards[index].time) step(1);
  }
  resize();
  if (!still || dirty) {
    // `now` is the start of the picture: a card opened since then has not begun, not less than begun.
    const since = Math.max(0, now - started) / 1000;
    x.reset?.(); x.lineJoin = 'round'; x.setTransform(1, 0, 0, 1, 0, 0); backdrop(x, still ? 1.2 : now / 1000, still);
    SCENES[screen](still ? 1.2 : now / 1000, still ? 9 : since / ENTER, still);
    if (LEVELS[level].bloom) bloom(x);
    if (LEVELS[level].dust) dust(x, still);
    if (!still) leaving(now);
    dirty = false;
    if (!still && since > .3) pace(dt);
    if (screen === 'cards' && !still) { for (const [when, name, ...more] of cards[index].cues) if (when > heard && when <= since) sound.cue(name, ...more); heard = since; }
  }
  // One bar per chapter, plus one for the picture.
  const here = screen === 'cards' || single ? cards[index].chapter : Infinity, mates = cards.filter(c => c.chapter === here), first = cards.indexOf(mates[0]);
  const part = mates.length ? (index - first + (still ? 1 : Math.min(1, clock / cards[index].time))) / mates.length : 0;
  document.querySelectorAll('#bars b').forEach((b, i) => { const v = Math.round((i < here ? 1 : i > here ? 0 : part) * 1000) / 1000; if (shown[i] !== v) { shown[i] = v; b.style.transform = `scaleX(${v})`; } });
}

// ---------- screens
function show(name, focus = true) {
  screen = name; document.body.dataset.screen = name; dirty = true;
  heard = -1; sound.fresh(); sound.mood(name === 'cards' || single ? cards[index].chapter : name === 'share' ? 4 : 0);
  for (const s of ['setup', 'scan', 'notice', 'share']) $(s).hidden = s !== name;
  $('nav').hidden = name !== 'cards' && name !== 'share';
  $('pause').hidden = name !== 'cards' || reduced.matches; $('next').hidden = name !== 'cards';
  $('skip').hidden = name !== 'cards' || !cards[index].chapter;
  $('pick').hidden = name !== 'cards' || !cards[index].key; $('back').hidden = !single; $('quiet').hidden = !!single;
  $('quiz').hidden = name !== 'cards' || !cards[index].quiz; answered = null;
  $('bars').hidden = $('nav').hidden; $('badge').hidden = $('nav').hidden || !data?.demo;
  $('bars').replaceChildren(...($('bars').hidden ? [] : Array.from({length: cards.at(-1).chapter + 2}, () => { const i = document.createElement('i'); i.append(document.createElement('b')); return i; })));
  started = performance.now(); shown = [];
  words();
  if (focus) $(name)?.querySelector('h1')?.focus();
}
function words() {                       // everything that depends on the language
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  $('lang').value = getLang(); $('lang').setAttribute('aria-label', t('nav.lang'));
  for (const [id, key] of [['prev', 'nav.prev'], ['next', 'nav.next'], ['sound', sound.on ? 'nav.mute' : 'nav.sound'], ['pause', paused ? 'nav.play' : 'nav.pause']]) { $(id).setAttribute('aria-label', t(key)); $(id).title = t(key); }
  document.querySelectorAll('#folders span, #browsers span').forEach(s => { if (s.dataset.key) s.textContent = t(s.dataset.key) + (s.dataset.absent ? ` (${t('setup.absent')})` : ''); });
  $('setupError').textContent = ''; $('saveState').textContent = '';
  let said = '';
  if (screen === 'cards') said = `${t('nav.position', {n: index + 1, total: cards.length + 1})}. ${data.demo ? `${t('demo.badge')}. ` : ''}${cards[index].say()}`;
  if (getLang() === 'fr') said = said.replace(/(\S): /g, '$1 : ');
  stage.setAttribute('aria-label', said); $('live').textContent = said;
  stage.toggleAttribute('aria-hidden', !said);
  if (screen === 'cards' && cards[index].quiz) quizWords();
  if (screen === 'notice') noticeWords();
  if (screen === 'share') {
    const secret = single ? secretOf(single.key, data) : data.web?.sites[0].host;
    $('shareTitle').textContent = t(single ? 'pic.title' : 'share.title'); $('shareLead').textContent = t(single ? 'pic.lead' : 'share.lead');
    if (secret) $('siteLabel').textContent = t(single ? 'share.name' : 'share.site', {name: secret});
    $('siteRow').hidden = !secret; $('preview').setAttribute('aria-label', t('share.alt')); preview();
  }
  dirty = true;
}
function preview() {                      // the picture is always drawn in full detail
  const detail = getDetail(); setDetail(1);
  const px = $('preview').getContext('2d', {willReadFrequently: true}), show = $('showSite').checked;
  if (single) drawPicture(px, single.key, data, {show}); else drawSummary(px, data, {showSite: show});
  setDetail(detail);
}
function quizWords() {
  const {key, best, options, label} = cards[index].quiz;
  $('quizTitle').textContent = t(`quiz.${key}`);
  $('quizSaid').textContent = answered ? t(answered.right ? 'quiz.right' : 'quiz.wrong') : t('quiz.hint');
  const box = $('choices');              // the buttons stay in place when the language changes
  if (box.dataset.card !== String(index) || !box.children.length) {
    box.dataset.card = index;
    box.replaceChildren(...options.map(o => {
      const b = document.createElement('button'), card = index; b.type = 'button';
      b.onclick = () => {                // the card that follows gives the answer
        answered = {choice: o, right: o === best, at: performance.now()}; sound.cue(answered.right ? 'right' : 'wrong'); quizWords(); $('live').textContent = $('quizSaid').textContent; dirty = true;
        setTimeout(() => { if (screen === 'cards' && index === card) step(1); }, 1500);
      };
      return b;
    }));
  }
  options.forEach((o, i) => {
    const b = box.children[i], picked = answered?.choice === o;
    b.textContent = label(o); b.disabled = !!answered; b.className = picked ? answered.right ? 'right' : 'wrong' : '';
  });
}
function chip(box, value, key, label, {checked = true, disabled = false, title = ''} = {}) {
  const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
  i.type = 'checkbox'; i.value = value; i.checked = checked; i.disabled = disabled; l.title = title;
  if (key) s.dataset.key = key; else s.textContent = label;
  if (disabled) s.dataset.absent = '1';
  l.append(i, s); box.append(l);
}
function fillSetup() {
  $('folders').replaceChildren(); $('browsers').replaceChildren();
  for (const f of boot.folders) chip($('folders'), f.path, `folder.${f.key}`, '', {title: f.path});
  const add = document.createElement('button'); add.type = 'button'; add.dataset.t = 'setup.add'; add.id = 'add'; $('folders').append(add);
  add.onclick = async () => {
    if (!boot.native) { $('typed').hidden = false; $('path').focus(); return; }
    addFolder(await call('folder'));
  };
  for (const b of boot.browsers) chip($('browsers'), b.key, `browser.${b.key}`, '', {checked: b.found, disabled: !b.found});
}
function addFolder(answer) {
  if (!answer) return;
  $('setupError').textContent = answer.invalid ? t('setup.invalid') : '';
  if (!answer.path) return;
  const known = [...document.querySelectorAll('#folders input')].find(i => i.value === answer.path);
  if (known) known.checked = true;
  else { chip($('folders'), answer.path, '', answer.path.split(/[\\/]/).filter(Boolean).pop() || answer.path, {title: answer.path}); $('folders').append($('add')); }
  $('path').value = '';
}
const chosen = id => [...document.querySelectorAll(`#${id} input:checked`)].map(i => i.value);

async function call(action, body) {      // the program may have been closed while this page stayed open
  try { return await api(action, body); } catch { notice = {kind: 'lost'}; show('notice'); return null; }
}
async function scan() {
  const folders = chosen('folders'), browsers = chosen('browsers');
  if (!folders.length && !browsers.length) { $('setupError').textContent = t('setup.none'); return; }
  const id = ++scanId, began = performance.now();
  scanCount = scanShown = 0; scanPhase = folders.length ? 'files' : browsers[0]; data = null;
  if (!await call('analyze', {folders, browsers})) return;
  show('scan'); $('live').textContent = t('scan.files');
  for (;;) {
    await new Promise(r => setTimeout(r, 150));
    if (id !== scanId) return;
    const s = await call('status');
    if (!s || id !== scanId) return;
    if (s.error) { notice = {kind: 'error'}; return show('notice'); }
    scanCount = s.count; scanPhase = s.phase;
    if (s.result && (reduced.matches || performance.now() - began > 2200)) return receive(s.result);  // long enough to see the count
  }
}
function receive(result) {
  data = result; cards = buildCards(data); $('choices').replaceChildren(); $('showSite').checked = false;   // consent is asked again every time
  if (!data.files && !data.web) { notice = {kind: 'empty'}; return show('notice'); }
  if (data.problems.length) { notice = {kind: 'partial'}; return show('notice'); }
  play();
}
function noticeWords() {
  const k = notice.kind, li = (k === 'partial' || k === 'empty' ? data.problems : []).map(p => {
    const e = document.createElement('li'); e.textContent = t(`problem.${p.code}`, {name: p.code.startsWith('browser') ? t(`browser.${p.name}`) : p.name}); return e;
  });
  $('problems').replaceChildren(...li);
  $('noticeTitle').textContent = k === 'partial' ? t('notice.title') : k === 'empty' ? t('notice.emptyTitle') : k === 'lost' ? t('notice.lostTitle') : t('notice.errorTitle');
  $('noticeText').textContent = k === 'partial' ? '' : k === 'empty' ? t('notice.empty') : k === 'lost' ? t('notice.lost') : t('notice.error');
  $('noticeGo').hidden = k !== 'partial'; $('noticeBack').hidden = k === 'lost';
}
function play() { single = null; index = 0; clock = 0; setPaused(false); snapshot = null; show('cards'); }
function setPaused(v) { paused = v; $('nav').classList.toggle('paused', v); $('pause').setAttribute('aria-label', t(v ? 'nav.play' : 'nav.pause')); $('pause').title = t(v ? 'nav.play' : 'nav.pause'); }
/** Opens the picture of the card on screen. Consent to show a name is asked again for each picture. */
function pick() {
  held = performance.now() - started; single = cards[index]; $('showSite').checked = false; snapshot = null;
  show('share'); sound.cue('shutter');
}
function back() {                         // the card is found again as it was left
  const time = clock; single = null; $('showSite').checked = false; show('cards', false);
  started = performance.now() - held; clock = time; heard = held / 1000;
}
function step(by) {
  if (single) return back();
  if (screen !== 'cards' && !(screen === 'share' && by < 0)) return;
  const from = screen === 'share' ? cards.length : index, to = clamp(from + by, 0, cards.length);
  if (to === from) return;
  if (!reduced.matches) {
    if (memory.width !== stage.width || memory.height !== stage.height) { memory.width = stage.width; memory.height = stage.height; }
    memoryX.drawImage(stage, 0, 0); snapshot = memory; swapStart = performance.now(); direction = Math.sign(by);
  }
  clock = 0; index = to;
  if (to === cards.length) { show('share'); sound.cue('reveal'); } else show('cards');
  if (reduced.matches && to < cards.length) sound.cue('reveal', .6);
}
function skip() {                         // straight to the next chapter, or to the picture
  const next = cards.findIndex(c => c.chapter > cards[index].chapter);
  step((next < 0 ? cards.length : next) - index);
}
async function save() {
  const b = $('save'); b.disabled = true; $('saveState').textContent = t('share.saving');
  let state = '';
  try {
    preview();
    const blob = await new Promise(r => $('preview').toBlob(r, 'image/png')), a = await api('save', blob, {'X-Card': single?.key || ''});
    if (a.download) {
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = a.download; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000); state = t('share.downloaded');
    } else state = a.saved ? t('share.saved', {name: a.name}) : a.error ? t('share.failed') : '';
  } catch { state = t('share.failed'); }
  $('saveState').textContent = state; b.disabled = false;
}

async function copy() {                  // ready to paste in a message
  const b = $('copy'); b.disabled = true; let state = '';
  try {
    preview();
    await navigator.clipboard.write([new ClipboardItem({'image/png': new Promise(r => $('preview').toBlob(r, 'image/png'))})]); state = t('share.copied');
  } catch { state = t('share.copyFailed'); }
  $('saveState').textContent = state; b.disabled = false;
}

// ---------- controls
$('lang').append(...Object.entries(LANGS).map(([code, {name}]) => { const o = new Option(name, code); o.lang = code; return o; }));
// The keyboard goes back to the cards: space must pause, not open the list again.
$('lang').onchange = e => { setLang(e.target.value); e.target.blur(); words(); };
$('setup').querySelector('form').onsubmit = e => { e.preventDefault(); scan(); };
$('path').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('typedOk').click(); } };
$('typedOk').onclick = async () => addFolder(await call('folder', {path: $('path').value}));
$('demo').onclick = async () => { const d = await call('demo'); if (d) receive(d); };
$('cancel').onclick = () => { scanId++; call('cancel'); show('setup'); };
$('noticeGo').onclick = play;
$('noticeBack').onclick = () => show('setup');
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('skip').onclick = skip;
$('pause').onclick = () => setPaused(!paused);
$('showSite').onchange = preview; $('save').onclick = save; $('copy').onclick = copy;
$('pick').onclick = pick; $('back').onclick = back;
$('sound').onclick = () => { document.body.classList.toggle('mute', !sound.toggle()); const s = t(sound.on ? 'nav.mute' : 'nav.sound'); $('sound').setAttribute('aria-label', s); $('sound').title = s; $('sound').blur(); };
$('again').onclick = () => { data = null; single = null; show('setup'); };
$('quit').onclick = async () => { await call('leave'); notice = {kind: 'lost'}; show('notice'); };
stage.onclick = e => { if (screen === 'cards') step(e.clientX < innerWidth * .3 ? -1 : 1); };
addEventListener('keydown', e => {
  if (e.target instanceof HTMLSelectElement || (screen !== 'cards' && screen !== 'share')) return;
  if (e.key === 'Escape' && single) back();
  else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === ' ' && screen === 'cards' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setPaused(!paused); }
});
addEventListener('resize', () => { dirty = true; });
reduced.onchange = () => { if (screen !== 'wait') show(screen, false); };
setInterval(() => { if (screen !== 'notice' || notice.kind !== 'lost') api('ping').catch(() => { notice = {kind: 'lost'}; show('notice'); }); }, 20000);

// ---------- start
await Promise.all(['600 40px Anybody', '900 40px Anybody', '900 extra-expanded 40px Anybody'].map(f => document.fonts.load(f, 'Aé1')).concat(loadLanguages()));
boot = await call('boot');
if (boot) { setLang(boot.lang); fillSetup(); show('setup', false); }
requestAnimationFrame(frame);
