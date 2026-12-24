const TIME = /(?<!\p{L})(?:(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*)?(\d+(?:\.\d+)?|another|a|an|one)\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)(?!\p{L})/giu;
const LENGTH = {h: 3600, m: 60, s: 1};

/** The times named in a step. A range gives its shorter end, which is when to start looking. */
export function timers(step) {
  return [...step.matchAll(TIME)].map(([text, from, to, unit]) => {
    const n = Number(from ?? to) || 1;
    return {text: text.trim(), seconds: Math.round(n * LENGTH[unit[0].toLowerCase()])};
  }).filter((t, i, all) => t.seconds >= 10 && all.findIndex(o => o.seconds === t.seconds) === i);
}

export function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const two = n => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** "Chill: Cover the dish" has a title of its own. */
export function titled(step) {
  const found = /^([\p{Lu}][^:.!?]{1,48}):\s+(?=\S)/u.exec(step);
  return found ? {title: found[1], body: step.slice(found[0].length)} : {title: '', body: step};
}
