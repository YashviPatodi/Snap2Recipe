// Builds the question for Gemini, sends it with the visitor's own key, and makes sense of whatever comes back.
export const MODEL = 'gemini-3.8-flash';
export const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const text = {type: 'STRING'};
const list = {type: 'ARRAY', items: text};
const guess = {type: 'OBJECT', properties: {name: text, confidence: {type: 'NUMBER'}}, required: ['name', 'confidence']};
export const SCHEMA = {
  type: 'OBJECT',
  properties: {
    isFood: {type: 'BOOLEAN'},
    dish: text,
    confidence: {type: 'NUMBER'},
    alternatives: {type: 'ARRAY', items: guess},
    recipe: {
      type: 'OBJECT',
      properties: {title: text, summary: text, cookTime: text, servings: text, ingredients: list, instructions: list},
      required: ['title', 'summary', 'cookTime', 'servings', 'ingredients', 'instructions'],
    },
  },
  required: ['isFood', 'dish', 'confidence', 'alternatives'],
};

const SYSTEM = 'You are a world-class culinary expert. Identify the dish in the photo and write a detailed, easy-to-follow recipe for it. Answer only with JSON that fits the schema.';
const FIRST = 'What dish is this? Give your confidence from 0 to 1, up to three other dishes it could be, and a recipe. Put the amount first in every ingredient, and write one step per instruction. If the photo shows no food or drink, set isFood to false and leave the recipe out.';
const DIET = {
  vegan: 'Make it 100% vegan: no meat, poultry, fish, eggs, dairy or honey.',
  vegetarian: 'Make it 100% vegetarian: no meat, poultry, fish or gelatine.',
};

/** The question in words. `wrong` lists what the last answer got wrong. */
export function question({dish = '', diet = '', avoid = '', wrong = []} = {}) {
  const parts = [dish ? `The dish in the photo is ${dish}. Write a new version of its recipe.` : FIRST];
  if (DIET[diet]) parts.push(DIET[diet]);
  if (avoid.trim()) parts.push(`Leave these out completely, along with anything made from them: ${avoid.trim()}.`);
  if (wrong.length) parts.push(`Your last answer still had ${wrong.join('; ')}. Replace them.`);
  return parts.join(' ');
}

export function request({photo, ...wishes}) {
  return {
    systemInstruction: {parts: [{text: SYSTEM}]},
    contents: [{role: 'user', parts: [{inlineData: {mimeType: photo.type, data: photo.data}}, {text: question(wishes)}]}],
    generationConfig: {responseMimeType: 'application/json', responseSchema: SCHEMA},
  };
}

export class Trouble extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

const share = n => { const v = Number(n); return Number.isFinite(v) && v > 0 ? Math.min(1, v > 1 ? v / 100 : v) : null; };
const words = v => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const lines = v => (Array.isArray(v) ? v.map(words).filter(Boolean) : []);

/** Turns Gemini's reply into a result, or says what is wrong with it. */
export function read(reply) {
  if (reply?.promptFeedback?.blockReason) throw new Trouble('blocked', 'Gemini declined to answer about this photo. Try another one.');
  const candidate = reply?.candidates?.[0];
  const body = (candidate?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join('');
  if (candidate?.finishReason === 'MAX_TOKENS') throw new Trouble('cut', 'The answer was cut off part way. Try again.');
  let data;
  try { data = JSON.parse(body.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); } catch { throw new Trouble('garbled', 'Gemini sent back something that isn’t a recipe. Try again.'); }
  if (data?.isFood === false) throw new Trouble('notfood', 'There doesn’t seem to be any food in that photo. Try another one.');
  const recipe = data?.recipe;
  const ingredients = lines(recipe?.ingredients);
  const instructions = lines(recipe?.instructions).map(s => s.replace(/^(?:step\s*)?\d+[.):]\s*/i, ''));
  if (!ingredients.length || !instructions.length) throw new Trouble('garbled', 'The recipe came back incomplete. Try again.');
  const dish = words(data.dish) || words(recipe.title) || 'Unnamed dish';
  return {
    dish,
    confidence: share(data.confidence),
    alternatives: (Array.isArray(data.alternatives) ? data.alternatives : []).map(a => ({name: words(a?.name), confidence: share(a?.confidence)})).filter(a => a.name && a.name.toLowerCase() !== dish.toLowerCase()).slice(0, 3),
    recipe: {title: words(recipe.title) || dish, summary: words(recipe.summary), cookTime: words(recipe.cookTime), servings: words(recipe.servings), ingredients, instructions},
  };
}

export function explain(status, body) {
  const reason = body?.error?.details?.find(d => d.reason)?.reason ?? '';
  const message = body?.error?.message ?? '';
  if (/API_KEY|key not valid/i.test(`${reason} ${message}`) || status === 401) return new Trouble('key', 'Google didn’t accept that key. Copy it again from AI Studio.');
  if (status === 403) return new Trouble('key', 'That key isn’t allowed to use Gemini. Check its settings in AI Studio.');
  if (status === 429) return new Trouble('quota', 'That key has reached its limit for now. Wait a minute, then try again.');
  if (status === 413) return new Trouble('size', 'That photo is too big to send. Try a smaller one.');
  if (status >= 500) return new Trouble('busy', 'Gemini is busy. Try again in a moment.');
  return new Trouble('other', `Google answered with an error (${status}). ${message.slice(0, 160)}`.trim());
}

const WAIT = 90000;

export async function ask({key, signal, ...wishes}, send = fetch) {
  const limit = AbortSignal.timeout(WAIT);
  let response;
  let body;
  try {
    response = await send(endpoint, {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-goog-api-key': key.trim()},
      body: JSON.stringify(request(wishes)),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    body = await response.json().catch(() => null);
  } catch (error) {
    if (signal?.aborted) throw new Trouble('stopped', 'Stopped.');
    if (limit.aborted) throw new Trouble('slow', 'No answer after 90 seconds. Try again.');
    if (error instanceof TypeError && /header|ISO-8859|ByteString/i.test(error.message)) throw new Trouble('key', 'That key has characters a key can’t have. Copy it again.');
    throw new Trouble('offline', 'Couldn’t reach Google. Check your connection, then try again.');
  }
  if (!response.ok) throw explain(response.status, body);
  return read(body);
}
