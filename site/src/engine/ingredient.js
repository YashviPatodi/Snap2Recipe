import {titled} from './timers.js';

// Reads "1 1/2 cups mascarpone cheese, softened" into parts, so amounts can be rescaled and recipes compared.
const VULGAR = {'½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅙': '1/6', '⅕': '1/5'};
const NUMBER = String.raw`(?:\d+\s+\d+/\d+|\d+/\d+|\d+(?:[.,]\d+)?)`;
const UNITS = 'cups?|c|tablespoons?|tbsps?|tbs|teaspoons?|tsps?|pounds?|lbs?|ounces?|oz|fluid ounces?|fl oz|grams?|g|kilograms?|kg|millilit(?:er|re)s?|ml|lit(?:er|re)s?|l|cloves?|cans?|tins?|jars?|packages?|packets?|packs?|sticks?|slices?|pieces?|bunch(?:es)?|handfuls?|sprigs?|stalks?|heads?|pinch(?:es)?|dash(?:es)?|inch(?:es)?|quarts?|pints?';
const HEAD = new RegExp(String.raw`^(${NUMBER})(?:\s*(?:-|–|—|to)\s*(${NUMBER}))?\s*(\([^)]*\))?\s*(?:(${UNITS})\b\.?)?\s*(\([^)]*\))?\s*(?:of\s+)?`, 'i');
const PINCH = /^(?:a\s+|an\s+)?(?:(?:small|large|good|generous)\s+)?(pinch|dash|handful|splash|drizzle|sprinkle)(?:es)?\s+(?:of\s+)?/i;

const plain = text => text.replace(/(\d)?([½⅓⅔¼¾⅛⅜⅝⅞⅙⅕])/g, (_, whole, f) => `${whole ? `${whole} ` : ''}${VULGAR[f]}`).replace(/⁄/g, '/').replace(/\s+/g, ' ').trim();

export function toNumber(text) {
  return text.trim().replace(',', '.').split(/\s+/).reduce((sum, part) => {
    const [top, bottom] = part.split('/').map(Number);
    return sum + (bottom === undefined ? top : top / (bottom || 1));
  }, 0);
}

const FRACTIONS = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];

/** 1.5 becomes "1½". Above ten, whole numbers are close enough. */
export function amount(value) {
  if (value >= 10) return String(Math.round(value));
  if (value < 1 / 16) return String(Number(value.toPrecision(1)));
  const whole = Math.floor(value + 1e-9);
  const rest = value - whole;
  const [near, sign] = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
  if (near === 1) return String(whole + 1);
  return `${whole || (sign ? '' : '0')}${sign}`;
}

/** Cuts at the first comma outside brackets, so "(from a jar, drained)" stays whole. */
function splitNote(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth = Math.max(0, depth - 1);
    else if (text[i] === ',' && !depth) return [text.slice(0, i), text.slice(i + 1)];
  }
  return [text, ''];
}

export function parse(line) {
  const text = plain(String(line).replace(/^[-•*]\s*/, ''));
  const head = HEAD.exec(text);
  let low = null;
  let high = null;
  let unit = '';
  let size = '';
  let rest = text;
  if (head) {
    low = toNumber(head[1]);
    high = head[2] ? toNumber(head[2]) : null;
    unit = head[4] ?? '';
    size = head[3] ?? head[5] ?? '';
    rest = text.slice(head[0].length);
  } else {
    const pinch = PINCH.exec(text);
    if (pinch) { unit = pinch[1].toLowerCase(); rest = text.slice(pinch[0].length); }
  }
  const [main, after] = splitNote(rest);
  const brackets = [...main.matchAll(/\(([^)]*)\)/g)].map(m => m[1]);
  let name = main.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const taste = /\s+(to taste|as needed|for (?:garnish|serving|dusting|drizzling|greasing))$/i.exec(name);
  if (taste) name = name.slice(0, taste.index);
  const note = [...brackets, taste?.[1], after.trim()].filter(Boolean).join(', ');
  return {text, low, high, unit, size, name: name || text, note};
}

const METRIC = new RegExp(String.raw`(${NUMBER})(?:(\s*-\s*)(${NUMBER}))?(\s*)(g|kg|ml|l|oz|lb)\b`, 'gi');

/** The amount of an ingredient for `times` the recipe. "(28 ounce)" is the size of one can, so it stays; "(280g)" is a total, so it grows. */
export function measure({low, high, unit, size}, times = 1) {
  if (low === null) return unit ? `a ${unit}` : '';
  const perItem = /^(can|tin|jar|package|packet|pack|stick)/i.test(unit) || !unit;
  const inside = size && !perItem ? size.replace(METRIC, (_, a, dash, b, gap, u) => `${amount(toNumber(a) * times)}${b ? `${dash}${amount(toNumber(b) * times)}` : ''}${gap}${u}`) : size;
  const most = (high ?? low) * times;
  let word = unit;
  if (/^(cup|tablespoon|teaspoon|pound|ounce|clove|can|tin|jar|package|packet|pack|stick|slice|piece|sprig|stalk|head|quart|pint|handful)s?$/i.test(unit)) word = unit.replace(/s$/i, '') + (most > 1 ? 's' : '');
  return [amount(low * times) + (high ? `–${amount(high * times)}` : ''), word, inside].filter(Boolean).join(' ');
}

/** "8-10 servings" for twice the recipe is "16–20". */
export function serves(text, times = 1) {
  const found = new RegExp(String.raw`(${NUMBER})(?:\s*(?:-|–|to)\s*(${NUMBER}))?`).exec(plain(String(text ?? '')));
  if (!found) return String(text ?? '');
  return amount(toNumber(found[1]) * times) + (found[2] ? `–${amount(toNumber(found[2]) * times)}` : '');
}

const DESCRIBING = new Set('fresh freshly ground large small medium raw strong brewed unsweetened granulated extra virgin full fat reduced low ripe dried chopped minced sliced diced grated cooked cold warm hot your preferred favourite favorite crushed whole peeled of the a an vegan vegetarian gluten dairy free plant based good quality finely roughly thinly'.split(' '));
const single = w => (w.length > 3 && /(?:tomato|potato|mango|dish|bunch|radish)es$/.test(w) ? w.slice(0, -2) : /ies$/.test(w) && w.length > 4 ? `${w.slice(0, -3)}y` : /[^s]s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w);

/** What an ingredient is once the describing words are gone: one set of words for each "or". */
export function cores(name) {
  return name.toLowerCase().split(/\s+or\s+|\//).map(part => new Set((part.match(/[\p{L}]+/gu) ?? []).filter(w => !DESCRIBING.has(w)).map(single))).filter(set => set.size);
}

const inside = (a, b) => [...a].every(w => b.has(w));
const alike = (a, b) => cores(a).some(x => cores(b).some(y => (x.size === y.size ? inside(x, y) : inside(x, y) || inside(y, x)) && Math.abs(x.size - y.size) <= 1));

// Plant-based yogurt instead of yogurt is a swap, not the same thing twice.
const SWAP = /(?<!\p{L})(?:vegan|vegetarian|plant[- ]based|(?:dairy|egg|gluten)[- ]free)(?!\p{L})/iu;
const sameKind = (a, b) => SWAP.test(a) === SWAP.test(b);

/** Which ingredients left, which arrived, and which stayed. */
export function compare(before, after) {
  const old = before.map(parse);
  const now = after.map(parse);
  const used = new Set();
  const kept = now.map(item => {
    const exact = old.findIndex((o, i) => !used.has(i) && sameKind(o.name, item.name) && cores(o.name).some(x => cores(item.name).some(y => x.size === y.size && inside(x, y))));
    const at = exact >= 0 ? exact : old.findIndex((o, i) => !used.has(i) && sameKind(o.name, item.name) && alike(o.name, item.name));
    if (at >= 0) used.add(at);
    return at;
  });
  return {
    out: old.filter((_, i) => !used.has(i)),
    in: now.filter((_, i) => kept[i] < 0),
    from: kept,
  };
}

/**
 * Places a version's ingredients on the wall. What stays keeps its tile from the original; what is new takes the tile of something that left.
 * Each tile is {item, isNew} or null.
 */
export function wall(before, after) {
  if (before === after) return before.map(line => ({item: parse(line), isNew: false}));
  const items = after.map(parse);
  const {from} = compare(before, after);
  const tiles = before.map(() => null);
  items.forEach((item, i) => { if (from[i] >= 0) tiles[from[i]] = {item, isNew: false}; });
  items.forEach((item, i) => {
    if (from[i] >= 0) return;
    const free = tiles.indexOf(null);
    if (free < 0) tiles.push({item, isNew: true}); else tiles[free] = {item, isNew: true};
  });
  return tiles;
}

/** For each step, the ingredients it is the first to mention: what to have out before starting it. */
export function byStep(ingredients, steps) {
  const items = ingredients.map(parse);
  const texts = steps.map(s => new Set((titled(s).body.toLowerCase().match(/[\p{L}]+/gu) ?? []).map(single)));
  const at = items.map(item => {
    const wants = cores(item.name).map(set => { const w = [...set].filter(x => x !== 'cheese'); return w.length ? w : [...set]; });
    return texts.findIndex(words => wants.some(w => w.every(x => words.has(x))));
  });
  return steps.map((_, i) => items.filter((_, j) => at[j] === i));
}
