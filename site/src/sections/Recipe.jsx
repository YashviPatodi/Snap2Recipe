import {useEffect, useMemo, useRef, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ALLERGENS, allergensIn, conflicts, contains} from '../engine/check.js';
import {compare, measure, serves, wall} from '../engine/ingredient.js';

const TIMES = [0.5, 1, 2, 3];
const percent = n => `${Math.round(n * 100)}%`;
const same = (a, b) => (a && b ? a.item.text === b.item.text && a.isNew === b.isNew : a === b);

function Amount({item, times}) {
  const [, big, size] = /^([^(]*)(?:\((.*)\))?$/.exec(measure(item, times)) ?? [];
  return <>{big && <b>{big}</b>}{size && <span className="size">{size}</span>}</>;
}

/** A tile with two sides. A new ingredient goes on the hidden side, then the tile turns over. */
function Tile({tile, times, marked, order}) {
  const [side, setSide] = useState({faces: [tile, null], turns: 0});
  let now = side;
  if (!same(side.faces[side.turns % 2], tile)) {
    const turns = side.turns + 1;
    const faces = [...side.faces];
    faces[turns % 2] = tile;
    now = {faces, turns};
    setSide(now);
  }
  const front = now.turns % 2;
  return (
    <li className="tile" style={{'--order': order}}>
      <div className="turner" style={{transform: `rotateY(${now.turns * 180}deg)`}}>
        {now.faces.map((face, i) => (
          <div key={i} aria-hidden={i !== front} className={['face', i ? 'back' : '', face ? '' : 'bare', face?.isNew ? 'new' : '', i === front && marked ? 'marked' : ''].join(' ')}>
            {face && <><Amount item={face.item} times={times} /><span className="name">{face.item.name}</span>{face.item.note && <span className="more">{face.item.note}</span>}{i === front && marked && <span className="why">{marked}</span>}</>}
          </div>
        ))}
      </div>
    </li>
  );
}

/** Asks for another version of a dish the visitor photographed. */
function Change({dish, live}) {
  const [diet, setDiet] = useState('');
  const [avoid, setAvoid] = useState('');
  const [nudge, setNudge] = useState(false);
  const go = () => {
    if (!diet && !avoid.trim()) { setNudge(true); return; }
    setNudge(false);
    live.change(dish, {diet, avoid: avoid.trim()});
  };
  return (
    <form className="change" onSubmit={e => { e.preventDefault(); go(); }} aria-label="Change this recipe">
      <h3>Change it</h3>
      <SegmentedControl label="Diet" value={diet || 'any'} onChange={v => setDiet(v === 'any' ? '' : v)}>
        <SegmentedControlItem value="any" label="Anything" /><SegmentedControlItem value="vegetarian" label="Vegetarian" /><SegmentedControlItem value="vegan" label="Vegan" />
      </SegmentedControl>
      <TextInput label="Leave out" value={avoid} onChange={setAvoid} placeholder="nuts, tomato" status={nudge ? {type: 'error', message: 'Pick a diet or name something to leave out.'} : undefined} />
      <Button type="submit" variant="primary" label="Make this version" isLoading={live.state === 'busy'} />
    </form>
  );
}

function Verdict({version, recipe}) {
  const found = useMemo(() => conflicts(recipe.ingredients, version), [recipe, version]);
  if (!version.diet && !version.avoid) return null;
  const asked = [version.diet, version.avoid && `no ${version.avoid}`].filter(Boolean).join(', ');
  const has = found.filter(f => f.level === 'has');
  const may = found.filter(f => f.level === 'may');
  const caught = [...new Set((version.caught ?? []).map(c => c.word))];
  return (
    <div className={`verdict ${has.length ? 'bad' : ''}`} role="status">
      <p><b>{has.length ? `Still in here: ${[...new Set(has.map(h => h.word))].join(', ')}.` : `Checked for ${asked}: all clear.`}</b>
        {caught.length > 0 && !has.length && ` The first answer had ${caught.join(', ')}, so it was sent back and rewritten.`}
        {may.length > 0 && ` Check the label on the ${[...new Set(may.map(m => m.word))].join(', ')}.`}</p>
    </div>
  );
}

export default function Recipe({dishes, dish, version, times, onDish, onVersion, onTimes, live}) {
  const [allergen, setAllergen] = useState('');
  const [copied, setCopied] = useState('');
  const {recipe} = version;
  const original = dish.versions[0].recipe;
  const tiles = useMemo(() => {
    const list = wall(original.ingredients, recipe.ingredients);
    const most = Math.max(...dish.versions.map(v => v.recipe.ingredients.length));
    return [...list, ...Array(Math.max(0, most - list.length)).fill(null)];
  }, [dish, original, recipe]);
  const gone = useMemo(() => (recipe === original ? [] : compare(original.ingredients, recipe.ingredients).out), [original, recipe]);
  const has = useMemo(() => allergensIn(recipe.ingredients), [recipe]);
  const shown = has.includes(allergen) ? allergen : '';
  const heading = useRef(null);
  const file = useRef(null);
  const mural = useRef(null);
  const busy = live.state === 'busy';
  const {reading} = live;
  // On a phone the photo sits below the button, so bring it into view while it is read.
  useEffect(() => { if (reading) mural.current?.scrollIntoView({block: 'nearest'}); }, [reading]);
  useEffect(() => { if (live.landed) heading.current?.focus({preventScroll: true}); }, [live.landed]);
  useEffect(() => setCopied(''), [recipe, times]);

  const copy = async () => {
    const lines = tiles.filter(Boolean).map(({item}) => `- ${[measure(item, times), item.name].filter(Boolean).join(' ')}${item.note ? ` (${item.note})` : ''}`);
    try { await navigator.clipboard.writeText([`${recipe.title}, serves ${serves(recipe.servings, times)}`, ...lines].join('\n')); setCopied('Copied'); } catch { setCopied('Copying is blocked in this browser'); }
  };

  return (
    <section id="recipe" className="top">
      <div className="wrap">
        <div className="hero">
          <div className="say">
            <h1>What’s in that dish?</h1>
            <p className="lede">Add a photo. Get its name and a recipe, then swap out whatever you don’t eat.</p>
            <div className="add">
              <input ref={file} className="sr" type="file" accept="image/*" tabIndex={-1} aria-hidden="true" onChange={e => { const [f] = e.target.files; e.target.value = ''; if (f) live.read(f); }} />
              <Button size="lg" variant="primary" label="Choose a photo" isLoading={busy} onClick={() => file.current.click()} />
              {busy ? <Button size="lg" label="Stop" onClick={live.stop} /> : <span>or drop one anywhere</span>}
            </div>
            {live.error?.where === 'read' && <p className="trouble" role="alert">{live.error.message}</p>}
            <p className="cap" id="picks">Or open one of these</p>
            <div className="picks" role="group" aria-labelledby="picks">
              {dishes.map(d => (
                <button type="button" key={d.id} aria-pressed={d.id === dish.id} onClick={() => onDish(d.id)}><img src={d.src} alt="" width="76" height="76" /><span>{d.dish}</span></button>
              ))}
            </div>
          </div>
          <figure className={`mural ${reading ? 'reading' : ''}`} ref={mural}>
            <img src={reading || dish.src} alt={reading ? 'Your photo' : `Photo of ${dish.dish}`} width="652" height="652" />
            {reading && <span className="glint" aria-hidden="true">{Array.from({length: 16}, (_, i) => <i key={i} style={{animationDelay: `${((i % 4) + Math.floor(i / 4)) * 0.14}s`}} />)}</span>}
            <figcaption>
              {reading ? <b>Reading your photo…</b> : <><b>{dish.dish}</b>
              {dish.confidence !== null && <span>{percent(dish.confidence)} sure</span>}
              {dish.alternatives.length > 0 && <span className="or">or {dish.alternatives.map(a => `${a.name}${a.confidence === null ? '' : ` ${percent(a.confidence)}`}`).join(', ')}</span>}</>}
            </figcaption>
          </figure>
          <p className="sr" role="status">{busy ? live.note : ''}</p>
        </div>

        <div className="title">
          <div>
            <h2 ref={heading} tabIndex={-1}>{recipe.title}</h2>
            <p>{recipe.summary}</p>
          </div>
          <div className="dials">
            {dish.versions.length > 1 && (
              <div><span className="cap">Version</span>
                <SegmentedControl size="lg" label="Version" value={String(dish.versions.indexOf(version))} onChange={v => onVersion(Number(v))}>
                  {dish.versions.map((v, i) => <SegmentedControlItem key={v.label + i} value={String(i)} label={v.label} />)}
                </SegmentedControl>
              </div>
            )}
            <div><span className="cap">Serves</span>
              <SegmentedControl size="lg" label="Serves" value={String(times)} onChange={v => onTimes(Number(v))}>
                {TIMES.map(t => <SegmentedControlItem key={t} value={String(t)} label={/\d/.test(recipe.servings) ? serves(recipe.servings, t) : `${t === 0.5 ? '½' : t}×`} />)}
              </SegmentedControl>
            </div>
          </div>
        </div>
        <Verdict version={version} recipe={recipe} />
        {live.error && live.error.where === 'change' && <p className="trouble" role="alert">{live.error.message}</p>}

        <ul className="wall" aria-label="Ingredients">
          {tiles.map((tile, i) => {
            const hit = shown && tile && contains(tile.item.text, shown);
            return <Tile key={i} order={i} tile={tile} times={times} marked={hit?.level === 'has' ? ALLERGENS.find(a => a.key === shown).label : ''} />;
          })}
        </ul>

        <div className="under">
          <div className="holds">
            <p id="holds">Contains</p>
            <div role="group" aria-labelledby="holds">
              {has.map(key => <button type="button" key={key} aria-pressed={shown === key} onClick={() => setAllergen(shown === key ? '' : key)}>{ALLERGENS.find(a => a.key === key).label}</button>)}
              {!has.length && <span>none of the nine allergens it looks for</span>}
            </div>
          </div>
          {gone.length > 0 && <p className="gone">Left out: {gone.map((g, i) => <span key={g.text}>{i > 0 && ', '}<s>{g.name}</s></span>)}</p>}
          <div className="copy"><Button variant="primary" label="Copy the shopping list" onClick={copy} /><span role="status">{copied}</span></div>
        </div>
        {dish.live ? <Change key={dish.id} dish={dish} live={live} /> : <p className="by">Gemini’s own answer, saved from the demo. Allergens are read from the ingredient names, so check the packet too.</p>}
      </div>
    </section>
  );
}
