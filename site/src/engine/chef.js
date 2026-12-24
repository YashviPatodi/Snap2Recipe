import {ask} from './gemini.js';
import {conflicts} from './check.js';

/** Asks for a version of the dish, checks the answer, and asks once more if something slipped through. */
export async function version(wishes, onRetry = () => {}, send = undefined) {
  const sure = answer => conflicts(answer.recipe.ingredients, wishes).filter(c => c.level === 'has');
  const first = await ask(wishes, send);
  const wrong = sure(first);
  if (!wrong.length) return {...first, caught: []};
  onRetry(wrong);
  const second = await ask({...wishes, wrong: [...new Set(wrong.map(w => w.ingredient))]}, send);
  return {...second, caught: wrong};
}
