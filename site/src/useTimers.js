import {useCallback, useEffect, useMemo, useState} from 'react';

let sound;
/** Browsers only allow sound after a tap, so this is called when a timer is started. */
function wake() {
  try { sound ??= new AudioContext(); sound.resume(); } catch { /* no sound here: the timer still shows */ }
}
function ring() {
  if (!sound) return;
  for (let i = 0; i < 3; i += 1) {
    const at = sound.currentTime + i * 0.35;
    const tone = sound.createOscillator();
    const level = sound.createGain();
    tone.frequency.value = 880;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    tone.connect(level).connect(sound.destination);
    tone.start(at);
    tone.stop(at + 0.3);
  }
}

/** Kitchen timers that count by the clock, so they stay right when the tab sleeps. */
export function useTimers() {
  const [timers, setTimers] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const running = timers.some(t => t.ends);

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (timers.some(t => t.ends && t.ends <= time)) {
        ring();
        setTimers(all => all.map(t => (t.ends && t.ends <= time ? {...t, ends: null, left: 0, done: true} : t)));
      }
    };
    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [running, timers]);

  const toggle = useCallback(({id, label, seconds}) => {
    wake();
    const time = Date.now();
    setNow(time);
    setTimers(all => {
      const old = all.find(t => t.id === id);
      if (!old) return [...all, {id, label, ends: time + seconds * 1000, left: seconds, done: false}];
      return all.map(t => {
        if (t.id !== id) return t;
        if (t.done) return {...t, ends: time + seconds * 1000, left: seconds, done: false};
        return t.ends ? {...t, ends: null, left: (t.ends - time) / 1000} : {...t, ends: time + t.left * 1000};
      });
    });
  }, []);
  const clear = useCallback(id => setTimers(all => all.filter(t => t.id !== id)), []);
  const shown = useMemo(() => timers.map(t => ({...t, running: Boolean(t.ends), left: t.ends ? Math.max(0, (t.ends - now) / 1000) : t.left})), [timers, now]);
  return {timers: shown, toggle, clear};
}
