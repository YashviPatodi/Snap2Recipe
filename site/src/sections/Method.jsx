import {useEffect, useMemo, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {byStep, measure} from '../engine/ingredient.js';
import {timers, titled} from '../engine/timers.js';
import {TimerButton, Tray} from './Timers.jsx';

const pots = (dish, version, step, i) => timers(step).map(t => ({...t, id: `${dish.id}/${version.label}/${i}/${t.seconds}`, label: `${titled(step).title || `Step ${i + 1}`}, ${t.text}`}));

function Cook({dish, version, times, kitchen, isOpen, onClose}) {
  const {recipe} = version;
  const [at, setAt] = useState(0);
  const needs = useMemo(() => byStep(recipe.ingredients, recipe.instructions), [recipe]);
  const last = recipe.instructions.length - 1;
  useEffect(() => setAt(0), [recipe]);
  useEffect(() => {
    if (!isOpen) return undefined;
    let lock;
    let left = false;
    // Keeps the screen on while hands are covered in flour.
    navigator.wakeLock?.request('screen').then(l => { lock = l; if (left) l.release(); }, () => {});
    const keys = e => {
      if (e.key === 'ArrowRight') setAt(n => Math.min(last, n + 1));
      if (e.key === 'ArrowLeft') setAt(n => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', keys);
    return () => { left = true; lock?.release(); window.removeEventListener('keydown', keys); };
  }, [isOpen, last]);
  const step = recipe.instructions[Math.min(at, last)];
  const {title, body} = titled(step);
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => { if (!open) onClose(); }} variant="fullscreen" padding={0} aria-label={`Cook ${recipe.title}`}>
      <div className="cook">
        <header><p>{recipe.title}</p><Button label="Close" onClick={onClose} /></header>
        <div className="now" aria-live="polite">
          <p className="count">Step {at + 1} of {last + 1}</p>
          {title && <h2>{title}</h2>}
          <p className="do">{body}</p>
          {needs[at]?.length > 0 && <ul className="needs" aria-label="Have ready">{needs[at].map(n => <li key={n.text}><b>{measure(n, times)}</b> {n.name}</li>)}</ul>}
        </div>
        <div className="pots">{pots(dish, version, step, at).map(t => <TimerButton key={t.id} timer={t} kitchen={kitchen} size="lg" />)}</div>
        <footer>
          <Button size="lg" label="Back" isDisabled={at === 0} onClick={() => setAt(at - 1)} />
          <progress value={at + 1} max={last + 1} aria-label="Steps done" />
          {at < last ? <Button size="lg" variant="primary" label="Next step" onClick={() => setAt(at + 1)} /> : <Button size="lg" variant="primary" label="Done" onClick={onClose} />}
        </footer>
        {isOpen && <Tray kitchen={kitchen} />}
      </div>
    </Dialog>
  );
}

export default function Method({dish, version, times, kitchen}) {
  const [open, setOpen] = useState(false);
  const {recipe} = version;
  return (
    <section id="method" className="band white">
      <div className="wrap method">
        <div className="aside">
          <h2>Cook it</h2>
          {recipe.cookTime && <p className="lede">{recipe.cookTime}</p>}
          <Button size="lg" variant="primary" label="Start cooking" onClick={() => setOpen(true)} />
          {times !== 1 && <p className="note">Amounts inside the steps are for the original recipe. Use the tiles for yours.</p>}
        </div>
        <ol className="steps">
          {recipe.instructions.map((step, i) => {
            const {title, body} = titled(step);
            const set = pots(dish, version, step, i);
            return <li key={step}><div>{title && <h3>{title}</h3>}<p>{body}</p>{set.length > 0 && <div className="pots">{set.map(t => <TimerButton key={t.id} timer={t} kitchen={kitchen} />)}</div>}</div></li>;
          })}
        </ol>
      </div>
      <Cook dish={dish} version={version} times={times} kitchen={kitchen} isOpen={open} onClose={() => setOpen(false)} />
    </section>
  );
}
