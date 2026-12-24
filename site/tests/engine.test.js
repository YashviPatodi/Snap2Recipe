import {expect, test} from 'vitest';
import examples from '../src/examples.json';
import {amount, byStep, compare, measure, parse, serves, wall} from '../src/engine/ingredient.js';
import {allergensIn, conflicts, contains, wanted} from '../src/engine/check.js';
import {clock, timers, titled} from '../src/engine/timers.js';
import {ask, explain, question, read, request} from '../src/engine/gemini.js';
import {version} from '../src/engine/chef.js';

const [tiramisu, spaghetti] = examples;
const list = (e, i) => e.versions[i].recipe.ingredients;
const names = items => items.map(i => i.name);

test('an ingredient line is read into its parts', () => {
  expect(parse('1 1/2 cups mascarpone cheese, softened')).toMatchObject({low: 1.5, unit: 'cups', name: 'mascarpone cheese', note: 'softened'});
  expect(parse('30-45 ladyfingers (savoiardi)')).toMatchObject({low: 30, high: 45, unit: '', name: 'ladyfingers', note: 'savoiardi'});
  expect(parse('1 (28 ounce) can crushed tomatoes (or whole peeled, pureed)')).toMatchObject({low: 1, unit: 'can', size: '(28 ounce)', name: 'crushed tomatoes'});
  expect(parse('1½ cups flour')).toMatchObject({low: 1.5, name: 'flour'});
  expect(parse('Pinch of red pepper flakes (optional)')).toMatchObject({low: null, unit: 'pinch', name: 'red pepper flakes'});
  expect(parse('Salt to taste')).toMatchObject({low: null, name: 'Salt', note: 'to taste'});
  expect(parse('2 large eggs')).toMatchObject({low: 2, unit: '', name: 'large eggs'});
  expect(parse('200g spaghetti')).toMatchObject({low: 200, unit: 'g', name: 'spaghetti'});
  expect(parse('4 garlic cloves')).toMatchObject({low: 4, unit: '', name: 'garlic cloves'});
  for (const odd of ['', '   ', '1', 'x'.repeat(5000), '((((', '1/0 cups sugar']) expect(typeof parse(odd).name).toBe('string');
});

test('amounts scale, and the size of a can does not', () => {
  const at = (line, n) => measure(parse(line), n);
  expect(at('1 3/4 cups heavy cream, cold', 2)).toBe('3½ cups');
  expect(at('3/4 cup sugar', 0.5)).toBe('⅜ cup');
  expect(at('1 cup sugar', 2)).toBe('2 cups');
  expect(at('2 cups (280g) raw cashews', 2)).toBe('4 cups (560g)');
  expect(at('1 (28 ounce) can crushed tomatoes', 2)).toBe('2 cans (28 ounce)');
  expect(at('1 can (13.5 oz / 400ml) coconut cream', 3)).toBe('3 cans (13.5 oz / 400ml)');
  expect(at('30-45 ladyfingers', 2)).toBe('60–90');
  expect(at('Salt to taste', 3)).toBe('');
  expect([amount(0.333), amount(2.99), amount(12.4), amount(0.5)]).toEqual(['⅓', '3', '12', '½']);
  expect([serves('8-10 servings', 2), serves('4', 0.5), serves('a crowd', 2)]).toEqual(['16–20', '2', 'a crowd']);
});

test('comparing two versions finds what left and what arrived', () => {
  const vegan = compare(list(tiramisu, 0), list(tiramisu, 1));
  expect(names(vegan.out)).toEqual(['large egg yolks', 'mascarpone cheese', 'heavy cream', 'coffee liqueur or dark rum', 'ladyfingers']);
  expect(names(vegan.in)).toEqual(['raw cashews', 'full-fat coconut cream', 'unsweetened plant-based milk', 'fresh lemon juice', 'vegan coffee liqueur or dark rum', 'vegan ladyfingers or vegan sponge cake/biscuits']);
  expect(names(compare(['1/2 cup yogurt', '1 onion'], ['1/2 cup plain plant-based yogurt', '1 onion']).in)).toEqual(['plain plant-based yogurt']);
  const pepper = compare(list(spaghetti, 0), list(spaghetti, 1));
  expect(names(pepper.out)).toEqual(['crushed tomatoes', 'red pepper flakes', 'sugar', 'Parmesan cheese']);
  expect(names(pepper.in)).toContain('large roasted red bell peppers');
  expect(names(pepper.in)).not.toContain('Salt');
});

test('allergens are found, and lookalikes are not', () => {
  const level = (line, key) => contains(line, key)?.level ?? null;
  for (const [line, key] of [['1 cup heavy cream', 'dairy'], ['Parmesan cheese', 'dairy'], ['2 tbsp unsalted butter', 'dairy'], ['30 ladyfingers', 'eggs'], ['1 pound spaghetti', 'gluten'], ['2 cups raw cashews', 'nuts'], ['3 tbsp soy sauce', 'gluten'], ['3 tbsp soy sauce', 'soy'], ['4 anchovies', 'fish'], ['2 tbsp tahini', 'sesame'], ['plant-based milk (almond or soy)', 'nuts'], ['plant-based milk (almond or soy)', 'soy'], ['200g king prawns', 'shellfish'], ['peanut butter', 'peanuts'], ['vegan sausages with 2 eggs', 'eggs'], ['almond milk or cream', 'dairy']]) expect(level(line, key), `${line} / ${key}`).toBe('has');
  for (const [line, key] of [['1 can coconut cream', 'dairy'], ['oat milk', 'dairy'], ['peanut butter', 'dairy'], ['1/2 tsp nutmeg', 'nuts'], ['1 butternut squash', 'nuts'], ['1 butternut squash', 'dairy'], ['1 eggplant', 'eggs'], ['2 cups rice flour', 'gluten'], ['200g oyster mushrooms', 'shellfish'], ['cream of tartar', 'dairy'], ['plant-based milk (almond or soy)', 'dairy'], ['vegan ladyfingers', 'eggs'], ['gluten-free pasta', 'gluten'], ['pasta water', 'gluten'], ['peanuts', 'nuts'], ['1 can coconut milk', 'nuts'], ['egg-free mayo', 'eggs'], ['1 cup (240ml) unsweetened oat milk or soy milk (nut-free plant milk)', 'dairy'], ['dairy-free dark chocolate', 'dairy'], ['nut-free pesto', 'nuts'], ['vegan ladyfingers or vegan sponge cake', 'eggs']]) expect(level(line, key), `${line} / ${key}`).toBe(null);
  expect(level('1 cup vegetable broth', 'gluten')).toBe('may');
});

test('going vegan drops dairy and eggs but brings in nuts and soy', () => {
  expect(allergensIn(list(tiramisu, 0))).toEqual(['dairy', 'eggs', 'gluten']);
  expect(allergensIn(list(tiramisu, 1))).toEqual(['gluten', 'nuts', 'soy']);
});

test('the saved versions pass their own check, and the originals fail it', () => {
  for (const e of examples) {
    const [first, changed] = e.versions;
    expect(conflicts(changed.recipe.ingredients, changed).filter(c => c.level === 'has')).toEqual([]);
    expect(conflicts(first.recipe.ingredients, changed).length).toBeGreaterThan(0);
  }
});

test('what to avoid is read from ordinary words', () => {
  expect(wanted('No milk, peanuts & tomatoes').map(w => w.key ?? w.word)).toEqual(['dairy', 'peanuts', 'tomatoes']);
  expect(wanted('nuts').map(w => w.key)).toEqual(['nuts', 'peanuts']);
  expect(wanted(' , ;')).toEqual([]);
  const hit = avoid => conflicts(['1 can crushed tomatoes', '1 onion', 'tomato-free sauce'], {avoid}).map(c => c.index);
  expect([hit('tomato'), hit('tomatoes'), hit('onions'), hit('mushroom'), hit('a+b(')]).toEqual([[0], [0], [1], [], []]);
  const diet = d => conflicts(['200g chicken', '1 egg', '1 tbsp honey', 'vegan sausage', '3 cloves garlic, minced'], {diet: d}).map(c => c.index);
  expect([diet('vegetarian'), diet('vegan')]).toEqual([[0], [0, 1, 2]]);
});

test('times are found in steps', () => {
  expect(timers('Whisk constantly for 8-10 minutes, or until thick.')).toEqual([{text: '8-10 minutes', seconds: 480}]);
  expect(timers('refrigerate for at least 4 hours, or preferably overnight')[0].seconds).toBe(14400);
  expect(timers('cook for another minute until fragrant')[0].seconds).toBe(60);
  expect(timers('for just a second or two on each side, in a 9x13 inch dish')).toEqual([]);
  expect([clock(480), clock(14400), clock(59.2), clock(-3)]).toEqual(['8:00', '4:00:00', '1:00', '0:00']);
  expect(titled('Chill: Cover the dish.')).toEqual({title: 'Chill', body: 'Cover the dish.'});
  expect(titled('Add the garlic. Note: hot.').title).toBe('');
});

const photo = {type: 'image/png', data: 'AAAA'};
const good = {isFood: true, dish: 'Soup', confidence: 95, alternatives: [{name: 'Stew', confidence: 0.4}, {name: 'soup', confidence: 1}], recipe: {title: 'Soup', summary: 's', cookTime: '10 minutes', servings: 2, ingredients: ['1 onion', ' '], instructions: ['1. Chop.', 'Boil.']}};
const wrap = (data, extra = {}) => ({candidates: [{content: {parts: [{text: typeof data === 'string' ? data : JSON.stringify(data)}]}, finishReason: 'STOP', ...extra}]});

test('the request carries the photo’s real type, the wishes and the schema, but never the key', () => {
  const body = request({photo, dish: 'Soup', diet: 'vegan', avoid: 'nuts', key: 'secret'});
  expect(body.contents[0].parts[0].inlineData).toEqual({mimeType: 'image/png', data: 'AAAA'});
  expect(body.contents[0].parts[1].text).toMatch(/Soup.*100% vegan.*nuts/);
  expect(body.generationConfig.responseSchema.required).toContain('dish');
  expect(JSON.stringify(body)).not.toContain('secret');
  expect(question()).not.toMatch(/vegan/i);
});

test('replies are cleaned up, and bad ones are named', () => {
  const r = read(wrap(good));
  expect(r).toMatchObject({dish: 'Soup', confidence: 0.95, alternatives: [{name: 'Stew', confidence: 0.4}]});
  expect(r.recipe).toMatchObject({servings: '2', ingredients: ['1 onion'], instructions: ['Chop.', 'Boil.']});
  expect(read(wrap('```json\n' + JSON.stringify(good) + '\n```')).dish).toBe('Soup');
  const kind = reply => { try { read(reply); return 'fine'; } catch (e) { return e.kind; } };
  expect([wrap({isFood: false, dish: '', confidence: 0, alternatives: []}), wrap('{"dish":'), wrap('null'), {}, null, wrap({...good, recipe: null}), wrap(good, {finishReason: 'MAX_TOKENS'}), {promptFeedback: {blockReason: 'SAFETY'}}].map(kind)).toEqual(['notfood', 'garbled', 'garbled', 'garbled', 'garbled', 'garbled', 'cut', 'blocked']);
  expect([[429, {error: {details: [{reason: 'SLOW_DOWN'}]}}], [429, null], [413, null], [503, null], [400, null]].map(a => explain(...a).kind)).toEqual(['slow', 'quota', 'size', 'busy', 'other']);
});

test('the page sends the photo and the wishes to the server, and holds no key', async () => {
  let seen;
  await ask({photo, diet: 'vegan'}, async (url, init) => { seen = {url, init}; return Response.json(wrap(good)); }, 'https://s.test/');
  expect(seen.url).toBe('https://s.test/');
  expect(JSON.parse(seen.init.body)).toEqual({photo, diet: 'vegan'});
  expect(Object.keys(seen.init.headers)).toEqual(['content-type']);
  await expect(ask({photo}, async () => { throw new TypeError('Failed to fetch'); })).rejects.toMatchObject({kind: 'offline'});
  const stop = new AbortController();
  stop.abort();
  await expect(ask({photo, signal: stop.signal}, async () => { throw new DOMException('x', 'AbortError'); })).rejects.toMatchObject({kind: 'stopped'});
});

test('an answer that breaks the rules is sent back once', async () => {
  const bad = {...good, recipe: {...good.recipe, ingredients: ['1 onion', '2 tbsp butter']}};
  const asked = [];
  const reply = answers => async (_, init) => { asked.push(JSON.parse(init.body).wrong); return Response.json(wrap(answers.shift())); };
  const wishes = {photo, dish: 'Soup', diet: 'vegan'};
  const fixed = await version(wishes, undefined, reply([bad, good]));
  expect([fixed.recipe.ingredients, fixed.caught.map(c => c.word), asked.length]).toEqual([['1 onion'], ['butter'], 2]);
  expect(asked[1]).toEqual(['2 tbsp butter']);
  asked.length = 0;
  expect((await version(wishes, undefined, reply([good]))).caught).toEqual([]);
  expect(asked.length).toBe(1);
  expect((await version(wishes, undefined, reply([bad, bad]))).recipe.ingredients).toContain('2 tbsp butter');
});

test('the wall keeps what stays in place and gives new ingredients the empty tiles', () => {
  const [a, b] = [list(tiramisu, 0), list(tiramisu, 1)];
  const [first, vegan] = [wall(a, a), wall(a, b)];
  expect(vegan).toHaveLength(10);
  expect(vegan.every(Boolean)).toBe(true);
  expect(vegan.filter(t => t.isNew)).toHaveLength(6);
  vegan.forEach((t, i) => { if (!t.isNew) expect(first[i].item.name.split(' ').at(-1)).toBeTruthy(); });
  expect(new Set(vegan.map(t => t.item.text)).size).toBe(10);
  expect(wall(b, a).filter(Boolean)).toHaveLength(9);
});

test('each ingredient is called for at the step that first uses it', () => {
  const steps = byStep(list(tiramisu, 0), tiramisu.versions[0].recipe.instructions).map(names);
  expect(steps[0]).toEqual(['large egg yolks', 'granulated sugar']);
  expect(steps[2]).toEqual(['mascarpone cheese', 'heavy cream', 'vanilla extract']);
  expect(steps[5]).toEqual(['ladyfingers']);
  for (const e of examples) for (const v of e.versions) expect(byStep(v.recipe.ingredients, v.recipe.instructions).flat().length / v.recipe.ingredients.length).toBeGreaterThan(0.75);
});
