// Every word lives in lang/<code>.json; all files hold the same keys (checked by the tests).
// `hour` and `clock` follow each language's habit; months, days and numbers come from the browser engine.
const NB = '\u00a0', two = m => String(m).padStart(2, '0'), colon = (h, m) => `${h}:${two(m)}`;
export const LANGS = {
  en: {name: 'English', locale: 'en-US', hour: h => `${h % 12 || 12}${NB}${h < 12 ? 'AM' : 'PM'}`, clock: (h, m) => `${h % 12 || 12}:${two(m)}${NB}${h < 12 ? 'AM' : 'PM'}`},
  fr: {name: 'Français', locale: 'fr-FR', hour: h => `${h}${NB}h`, clock: (h, m) => `${h}${NB}h${NB}${two(m)}`, units: ['Mo', 'Go', 'To']},
  es: {name: 'Español', locale: 'es-ES', hour: h => `${h}:00`, clock: colon},
  pt: {name: 'Português', locale: 'pt-BR', hour: h => `${h}h`, clock: (h, m) => `${h}h${two(m)}`},
  de: {name: 'Deutsch', locale: 'de-DE', hour: h => `${h}${NB}Uhr`, clock: colon},
  it: {name: 'Italiano', locale: 'it-IT', hour: h => `${h}:00`, clock: colon},
  nl: {name: 'Nederlands', locale: 'nl-NL', hour: h => `${h}${NB}uur`, clock: colon},
};
const words = {};
let lang = 'en', rules = LANGS.en, cache = new Map();

export async function loadLanguages() {
  await Promise.all(Object.keys(LANGS).map(async code => { words[code] = await (await fetch(`lang/${code}.json`)).json(); }));
}
export const setLang = code => { lang = LANGS[code] ? code : 'en'; rules = LANGS[lang]; cache = new Map(); };
export const getLang = () => lang;
export const t = (key, values = {}) => words[lang][key].replace(/\{(\w+)\}/g, (_, k) => values[k]);

// These run many times per picture: formatters are slow to create, so each is made once.
const format = (type, options) => {
  const key = type.name + JSON.stringify(options);
  if (!cache.has(key)) cache.set(key, new type(rules.locale, options));
  return cache.get(key);
};
// The display font has no narrow no-break space: use the regular one.
const clean = s => s.replace(/\u202f/g, NB);
const number = (n, options = {}) => clean(format(Intl.NumberFormat, {useGrouping: 'always', ...options}).format(n));
const date = (y, m, d, options) => {
  const s = clean(format(Intl.DateTimeFormat, options).format(new Date(y, m, d)));
  return lang === 'fr' && d === 1 && options.day ? s.replace(/^1/, '1er') : s;
};
const capital = s => s[0].toLocaleUpperCase(rules.locale) + s.slice(1);
const parts = iso => { const [y, m, d] = iso.split('-').map(Number); return [y, m - 1, d]; };

export const num = n => number(n);
export const pct = n => number(n, {style: 'percent'});
/** A month inside a sentence. */
export const monthIn = (i, style = 'long') => date(2026, i, 1, {month: style});
export const month = (i, style) => capital(monthIn(i, style));
export const weekday = (i, style = 'long') => capital(date(2026, 0, 5 + i, {weekday: style}));
export const hour = h => rules.hour(h % 24);
export const clock = (h, m) => rules.clock(h, m);
/** Decimal units, as file sizes are written in shops and on phones. */
export const size = b => {
  let i = 0, v = b / 1e6;
  while (v >= 999.5 && i < 2) { v /= 1000; i++; }
  return `${number(v, {maximumFractionDigits: v < 10 ? 1 : 0})}${NB}${(rules.units || ['MB', 'GB', 'TB'])[i]}`;
};
export const dayMonth = iso => date(...parts(iso), {day: 'numeric', month: 'long'});
export const day = iso => date(...parts(iso), {day: 'numeric', month: 'short', year: 'numeric'});
