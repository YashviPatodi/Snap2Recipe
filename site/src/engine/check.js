// Reads the ingredients the model sent back and looks for what was meant to be left out. The model is asked; this checks.
const re = words => new RegExp(String.raw`(?<![\p{L}])(?:${words.join('|')})(?![\p{L}])`, 'giu');

const GROUPS = {
  dairy: {label: 'Dairy', ask: ['dairy', 'milk', 'lactose', 'cheese', 'casein', 'whey'],
    has: ['milk', 'buttermilk', 'butter', 'ghee', 'cream', 'creme fraiche', 'crème fraîche', 'half[- ]and[- ]half', 'cheeses?', 'mascarpone', 'parmesan', 'parmigiano(?:[- ]reggiano)?', 'pecorino', 'mozzarella', 'ricotta', 'feta', 'cheddar', 'gruy[eè]re', 'gouda', 'brie', 'paneer', 'halloumi', 'yogh?urt', 'curd', 'whey', 'casein', 'custard', 'ice cream', 'khoya', 'condensed milk'],
    not: ['(?:coconut|almond|oat|soy|soya|rice|cashew|hemp|pea|flax|nut|macadamia|hazelnut|plant|plant[- ]based|non[- ]dairy|dairy[- ]free) (?:milk|cream|butter|yogh?urt|cheese)', '(?:peanut|almond|cashew|nut|cocoa|shea|apple|sunflower|seed) butter', 'cream of tartar', 'butter (?:beans?|lettuce)', 'dairy[- ]free [\\p{L}]+(?: chocolate)?', 'bean curd', 'milk thistle'],
    may: ['chocolate', 'pesto', 'brioche', 'naan']},
  eggs: {label: 'Eggs', ask: ['eggs?'], has: ['eggs?', 'egg (?:yolks?|whites?)', 'mayonnaise', 'mayo', 'aioli', 'meringue', 'ladyfingers?', 'savoiardi', 'sponge cake', 'custard', 'hollandaise', 'brioche', 'egg noodles?'], not: ['egg[- ]free [\\p{L}]+', 'egg replacer', 'flax eggs?'], may: ['fresh pasta', 'tagliatelle', 'pappardelle', 'biscuits?', 'cake']},
  gluten: {label: 'Gluten', ask: ['gluten', 'wheat', 'flour', 'celiac', 'coeliac'],
    has: ['wheat', 'flour', 'bread', 'breadcrumbs?', 'panko', 'pasta', 'spaghetti', 'penne', 'linguine', 'fettuccine', 'tagliatelle', 'pappardelle', 'lasagn[ae]', 'macaroni', 'fusilli', 'rigatoni', 'orzo', 'noodles?', 'couscous', 'bulgur', 'semolina', 'barley', 'rye', 'seitan', 'ladyfingers?', 'savoiardi', 'sponge cake', 'cake', 'biscuits?', 'crackers?', 'croutons?', 'tortillas?', 'pita', 'naan', 'baguettes?', 'brioche', 'buns?', 'pastry', 'dough', 'pizza base', 'soy sauce', 'malt', 'beer', 'rav[ai]', 'maida', 'atta'],
    not: ['gluten[- ]free [\\p{L} ]+', '(?:rice|almond|coconut|corn|chickpea|gram|tapioca|buckwheat|potato|oat) flour', '(?:rice|glass) noodles?', 'corn tortillas?', 'rice pasta', 'pasta water'], may: ['oats?', '(?:vegetable|chicken|beef) (?:broth|stock)', 'stock cubes?', 'bouillon', 'worcestershire(?: sauce)?', 'sausages?']},
  nuts: {label: 'Tree nuts', ask: ['nuts?', 'tree nuts?'], has: ['nuts', 'cashews?', 'almonds?', 'walnuts?', 'pecans?', 'pistachios?', 'hazelnuts?', 'macadamias?', 'brazil nuts?', 'pine nuts?', 'praline', 'marzipan', 'nutella', 'pesto', 'amaretto', 'frangipane'], not: ['nut[- ]free [\\p{L}]+'], may: ['granola', 'muesli']},
  peanuts: {label: 'Peanuts', ask: ['peanuts?', 'groundnuts?', 'nuts?'], has: ['peanuts?', 'groundnuts?', 'peanut butter', 'peanut oil', 'satay'], not: [], may: []},
  soy: {label: 'Soy', ask: ['soya?', 'soybeans?'], has: ['soya?', 'soy sauce', 'soybeans?', 'tofu', 'tempeh', 'edamame', 'miso', 'tamari'], not: ['soya?[- ]free'], may: ['teriyaki(?: sauce)?', 'hoisin(?: sauce)?', 'margarine']},
  fish: {label: 'Fish', ask: ['fish'], has: ['fish', 'fish sauce', 'salmon', 'tuna', 'cod', 'haddock', 'halibut', 'tilapia', 'trout', 'mackerel', 'sardines?', 'anchov(?:y|ies)', 'sea bass', 'snapper', 'worcestershire(?: sauce)?', 'dashi', 'bonito'], not: [], may: ['caesar dressing']},
  shellfish: {label: 'Shellfish', ask: ['shellfish', 'seafood', 'crustaceans?', 'mollus[ck]s?'], has: ['shellfish', 'shrimps?', 'prawns?', 'crabs?', 'crabmeat', 'lobsters?', 'mussels?', 'clams?', 'oysters?', 'scallops?', 'squid', 'calamari', 'octopus', 'crayfish', 'oyster sauce'], not: ['oyster mushrooms?'], may: []},
  sesame: {label: 'Sesame', ask: ['sesame'], has: ['sesame', 'tahini', 'hummus', 'halva', 'za.?atar'], not: [], may: ['burger buns?']},
};
const MEAT = ['meat', 'beef', 'veal', 'pork', 'lamb', 'mutton', 'goat', 'venison', 'chicken', 'turkey', 'duck', 'bacon', 'pancetta', 'guanciale', 'prosciutto', 'ham', 'salami', 'pepperoni', 'chorizo', 'sausages?', 'mince', 'lard', 'suet', 'gelatine?', '(?:chicken|beef|bone) (?:broth|stock)'];
const MEATLESS = ['(?:goat|goat.s) cheese', '(?:vegan|vegetarian|veggie|plant[- ]based|meat[- ]free|mock) [\\p{L}]+', 'mince(?:d)? (?:garlic|onions?|ginger)', 'duck eggs?', 'hamburger buns?'];

const SETS = Object.fromEntries(Object.entries(GROUPS).map(([key, g]) => [key, {has: re(g.has), not: g.not.length ? re(g.not) : null, may: g.may.length ? re(g.may) : null}]));
const MEAT_SET = {has: re(MEAT), not: re(MEATLESS), may: null};
const HONEY = {has: re(['honey']), not: null, may: null};

export const ALLERGENS = Object.entries(GROUPS).map(([key, g]) => ({key, label: g.label}));

// Something sold as vegan has no dairy, egg, meat, fish or honey in it, whatever it is named after.
const VEGAN = /(?<![\p{L}])(?:vegan|plant[- ]based)\s+(?:(?!(?:or|and|with|plus|vegan)(?![\p{L}]))[\p{L}]+[ -]?){1,3}/giu;
const FROM_ANIMALS = new Set(['dairy', 'eggs', 'fish', 'shellfish', 'meat', 'honey']);

function look(text, key, set) {
  let left = FROM_ANIMALS.has(key) ? text.replace(VEGAN, ' · ') : text;
  if (set.not) left = left.replace(set.not, ' · ');
  const has = left.match(set.has);
  if (has) return {level: 'has', word: has.sort((a, b) => b.length - a.length)[0].toLowerCase()};
  const may = set.may && left.match(set.may);
  return may ? {level: 'may', word: may[0].toLowerCase()} : null;
}

/** Does this ingredient contain the allergen? {level: 'has' | 'may', word} or null. */
export const contains = (ingredient, key) => look(ingredient, key, SETS[key]);

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Turns "milk, peanuts and tomato" into allergens this knows, plus words to look for as they are. */
export function wanted(text = '') {
  const found = new Map();
  for (const raw of text.toLowerCase().split(/[,;\n]|\s+and\s+|\s*&\s*/)) {
    const word = raw.replace(/^\s*(?:no|without|any|all)\s+/, '').replace(/[\s-]*(?:free|allergy)\s*$/, '').trim();
    if (!word) continue;
    const keys = Object.keys(GROUPS).filter(k => k === word || new RegExp(`^(?:${GROUPS[k].ask.join('|')})$`, 'iu').test(word));
    if (keys.length) keys.forEach(k => found.set(k, {key: k, label: GROUPS[k].label}));
    else found.set(word, {word, label: word});
  }
  return [...found.values()];
}

function plainWord(ingredient, word) {
  const stem = escape(word.replace(/(?:oes|es|s)$/, m => (m === 'oes' ? 'o' : m === 'es' && !/(?:sh|ch|x|ss)es$/.test(word) ? 'e' : '')));
  const hit = new RegExp(String.raw`(?<![\p{L}])${stem}(?:s|es)?(?![\p{L}])`, 'iu').exec(ingredient.replace(new RegExp(String.raw`(?<![\p{L}])${stem}(?:s|es)?[- ]free`, 'giu'), ' '));
  return hit && {level: 'has', word: hit[0].toLowerCase()};
}

/** Everything in a recipe that goes against the diet or the list to avoid. */
export function conflicts(ingredients, {diet = '', avoid = ''} = {}) {
  const tests = wanted(avoid).map(w => ({label: w.label, test: i => (w.key ? contains(i, w.key) : plainWord(i, w.word))}));
  const add = (label, key, set) => tests.push({label, test: i => look(i, key, set)});
  if (diet) {
    add(diet === 'vegan' ? 'Vegan' : 'Vegetarian', 'meat', MEAT_SET);
    for (const key of ['fish', 'shellfish', ...(diet === 'vegan' ? ['dairy', 'eggs'] : [])]) add(diet === 'vegan' ? 'Vegan' : 'Vegetarian', key, SETS[key]);
    if (diet === 'vegan') add('Vegan', 'honey', HONEY);
  }
  const found = [];
  ingredients.forEach((ingredient, index) => {
    const seen = new Set();
    for (const {label, test} of tests) {
      const hit = test(ingredient);
      if (hit && !seen.has(label)) { seen.add(label); found.push({index, ingredient, label, ...hit}); }
    }
  });
  return found;
}

/** The allergens a whole recipe contains, in a fixed order. */
export const allergensIn = ingredients => ALLERGENS.filter(({key}) => ingredients.some(i => contains(i, key)?.level === 'has')).map(a => a.key);
