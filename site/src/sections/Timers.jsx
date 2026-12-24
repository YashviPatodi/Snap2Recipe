import {Button} from '@astryxdesign/core/Button';
import {clock} from '../engine/timers.js';

export function TimerButton({timer, kitchen, size = 'sm'}) {
  const live = kitchen.timers.find(t => t.id === timer.id);
  const words = !live ? `Start ${clock(timer.seconds)}` : live.done ? 'Time’s up. Start again' : live.running ? `${clock(live.left)} left. Pause` : `${clock(live.left)} left. Resume`;
  return <Button size={size} label={`${words}, ${timer.label}`} onClick={() => kitchen.toggle(timer)}>{words}</Button>;
}

/** Whatever is on the hob, always in sight. */
export function Tray({kitchen}) {
  if (!kitchen.timers.length) return null;
  return (
    <section className="tray" aria-label="Kitchen timers">
      <ul>
        {kitchen.timers.map(t => (
          <li key={t.id} className={t.done ? 'rung' : ''}>
            <button type="button" className="time" onClick={() => kitchen.toggle(t)} disabled={t.done} aria-label={`${t.running ? 'Pause' : 'Resume'} timer: ${t.label}, ${clock(t.left)} left`}>{t.done ? 'Ready' : clock(t.left)}</button>
            <span>{t.label}{!t.running && !t.done ? ' (paused)' : ''}</span>
            <button type="button" className="drop" onClick={() => kitchen.clear(t.id)} aria-label={`Remove timer: ${t.label}`}>×</button>
          </li>
        ))}
      </ul>
      <p className="sr" role="status">{kitchen.timers.filter(t => t.done).map(t => `Time’s up: ${t.label}.`).join(' ')}</p>
    </section>
  );
}
