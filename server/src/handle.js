import {endpoint, request} from '../../site/src/engine/gemini.js';

const BIGGEST = 4_000_000;
const DIETS = ['', 'vegetarian', 'vegan'];
const say = (status, reason, headers) => Response.json({error: {message: reason, details: [{reason}]}}, {status, headers});
const line = (value, most) => (value === undefined ? '' : typeof value === 'string' && value.length <= most ? value.replace(/\s+/g, ' ').trim() : null);

/** Accepts a photo and the visitor's wishes, never a free-form prompt. Returns null if anything is off. */
export function clean(body) {
  const {photo, wrong = []} = body ?? {};
  if (photo?.type !== 'image/jpeg' || typeof photo.data !== 'string' || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo.data)) return null;
  const dish = line(body.dish, 120);
  const avoid = line(body.avoid, 200);
  const diet = body.diet ?? '';
  if (dish === null || avoid === null || !DIETS.includes(diet)) return null;
  if (!Array.isArray(wrong) || wrong.length > 20) return null;
  const lines = wrong.map(w => line(w, 200));
  return lines.some(w => !w) ? null : {photo: {type: photo.type, data: photo.data}, dish, diet, avoid, wrong: lines};
}

export async function handle(req, env, send = fetch) {
  const origin = req.headers.get('origin') ?? '';
  if (!env.SITES.split(',').includes(origin)) return say(403, 'WRONG_SITE');
  const cors = {'access-control-allow-origin': origin, vary: 'origin'};
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400'}});
  if (req.method !== 'POST') return say(405, 'POST_ONLY', cors);
  if (Number(req.headers.get('content-length')) > BIGGEST) return say(413, 'TOO_BIG', cors);
  const text = await req.text();
  if (text.length > BIGGEST) return say(413, 'TOO_BIG', cors);
  let body;
  try { body = JSON.parse(text); } catch { return say(400, 'BAD_REQUEST', cors); }
  const wishes = clean(body);
  if (!wishes) return say(400, 'BAD_REQUEST', cors);
  const {success} = await env.VISITOR.limit({key: req.headers.get('cf-connecting-ip') ?? 'unknown'});
  if (!success) return say(429, 'SLOW_DOWN', cors);
  if (!(await env.TODAY.get(env.TODAY.idFromName('site')).take(Number(env.PER_DAY)))) return say(429, 'DAY_FULL', cors);

  let answer;
  try {
    answer = await send(endpoint, {method: 'POST', headers: {'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY}, body: JSON.stringify(request(wishes))});
  } catch {
    return say(502, 'NO_ANSWER', cors);
  }
  if (!answer.ok) {
    // The reason stays in the server's log: a visitor can do nothing about the key.
    console.error('Gemini answered', answer.status, (await answer.text()).slice(0, 300));
    return say(502, 'NO_ANSWER', cors);
  }
  return new Response(answer.body, {headers: {...cors, 'content-type': 'application/json', 'cache-control': 'no-store'}});
}
