import {DurableObject} from 'cloudflare:workers';
import {handle} from './handle.js';

export class Today extends DurableObject {
  /** Counts one question. False once the day's allowance is gone. */
  async take(most) {
    const day = new Date().toISOString().slice(0, 10);
    const kept = await this.ctx.storage.get('count');
    const used = kept?.day === day ? kept.used : 0;
    if (used >= most) return false;
    await this.ctx.storage.put('count', {day, used: used + 1});
    return true;
  }
}

export default {fetch: (req, env) => handle(req, env)};
