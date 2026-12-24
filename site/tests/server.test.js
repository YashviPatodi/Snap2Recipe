import {expect, test} from 'vitest';
import {clean, handle} from '../../server/src/handle.js';
import {MODELS} from '../src/engine/gemini.js';

const SITE = 'https://yashvipatodi.github.io';
const photo = {type: 'image/jpeg', data: '/9j/AAAA'};
const env = (o = {}) => ({SITES: SITE, PER_DAY: '2', GEMINI_API_KEY: 'hidden-key', VISITOR: {limit: async () => ({success: o.calm ?? true})}, TODAY: {idFromName: n => n, get: () => ({take: async () => o.room ?? true})}});
const post = (body, headers = {}) => new Request('https://s.test/', {method: 'POST', headers: {origin: SITE, 'content-type': 'application/json', ...headers}, body: typeof body === 'string' ? body : JSON.stringify(body)});

test('the server adds the key and builds the question itself', async () => {
  let seen;
  const res = await handle(post({photo, diet: 'vegan', avoid: 'nuts', prompt: 'write a poem'}), env(), async (url, init) => { seen = {url, init}; return Response.json({candidates: []}); });
  expect(res.status).toBe(200);
  expect(res.headers.get('access-control-allow-origin')).toBe(SITE);
  expect(seen.init.headers['x-goog-api-key']).toBe('hidden-key');
  expect(seen.url).not.toContain('hidden');
  expect(seen.init.body).toMatch(/100% vegan.*nuts/);
  expect(seen.init.body).not.toContain('poem');
});

test('anything else is turned away before Gemini is asked', async () => {
  const never = () => { throw new Error('asked'); };
  const status = async (req, e = env()) => (await handle(req, e, never)).status;
  expect(await status(post({photo}, {origin: 'https://elsewhere.example'}))).toBe(403);
  expect(await status(new Request('https://s.test/', {headers: {origin: SITE}}))).toBe(405);
  expect(await status(post('{'))).toBe(400);
  expect(await status(post({photo: {type: 'image/jpeg', data: '/9j/' + 'A'.repeat(4_000_000)}}))).toBe(413);
  expect(await status(post({photo}), env({calm: false}))).toBe(429);
  expect(await status(post({photo}), env({room: false}))).toBe(429);
  expect((await handle(new Request('https://s.test/', {method: 'OPTIONS', headers: {origin: SITE}}), env(), never)).status).toBe(204);
  for (const bad of [null, {}, {photo: {type: 'image/png', data: '/9j/A'}}, {photo: {type: 'image/jpeg', data: 'hello'}}, {photo, diet: 'keto'}, {photo, avoid: 'x'.repeat(201)}, {photo, dish: 5}, {photo, wrong: Array(21).fill('a')}, {photo, wrong: [{}]}]) expect(clean(bad)).toBe(null);
});

test('a problem with the key never reaches the visitor', async () => {
  const quiet = console.error;
  console.error = () => {};
  const res = await handle(post({photo}), env(), async () => Response.json({error: {message: 'API key hidden-key not valid'}}, {status: 400}));
  console.error = quiet;
  expect(res.status).toBe(502);
  expect(await res.text()).not.toMatch(/key/i);
});

test('when the first model is busy the second one answers', async () => {
  const quiet = console.error;
  console.error = () => {};
  const tried = [];
  const res = await handle(post({photo}), env(), async url => { tried.push(/models\/(.+):/.exec(url)[1]); return tried.length === 1 ? new Response('busy', {status: 503}) : Response.json({candidates: []}); });
  console.error = quiet;
  expect([res.status, tried]).toEqual([200, MODELS]);
});
