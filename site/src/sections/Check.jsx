import {useMemo, useState} from 'react';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {conflicts} from '../engine/check.js';

const START = ['1 can coconut cream', '2 tbsp butter', '1/4 cup peanut butter', '1 large eggplant', '200g oyster mushrooms', '1 cup vegetable broth', '3 tbsp soy sauce', '1 egg, beaten'].join('\n');

export default function Check() {
  const [text, setText] = useState(START);
  const [diet, setDiet] = useState('vegan');
  const [avoid, setAvoid] = useState('gluten');
  const lines = useMemo(() => text.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 80), [text]);
  const found = useMemo(() => conflicts(lines, {diet, avoid}), [lines, diet, avoid]);
  const asked = diet || avoid.trim();
  const bad = new Set(found.filter(f => f.level === 'has').map(f => f.index)).size;
  return (
    <section id="check" className="band white">
      <div className="wrap">
        <h2>Every answer gets checked</h2>
        <p className="lede">Asking a model for “vegan” doesn’t make the answer vegan. This reads each ingredient that comes back, and anything that slipped through goes back to be rewritten. Try it on a list of your own.</p>
        <div className="checker">
          <div className="give">
            <SegmentedControl label="Diet" value={diet || 'any'} onChange={v => setDiet(v === 'any' ? '' : v)}>
              <SegmentedControlItem value="any" label="Anything" /><SegmentedControlItem value="vegetarian" label="Vegetarian" /><SegmentedControlItem value="vegan" label="Vegan" />
            </SegmentedControl>
            <TextInput label="Leave out" value={avoid} onChange={setAvoid} placeholder="nuts, tomato" />
            <TextArea label="Ingredients, one per line" value={text} onChange={setText} rows={9} />
          </div>
          <div className="get">
            <p className="sum" role="status">{!asked ? 'Pick a diet or something to leave out.' : !lines.length ? 'Add an ingredient.' : bad ? `${bad} of ${lines.length} can’t stay` : `All ${lines.length} are fine`}</p>
            <ul>
              {lines.map((line, i) => {
                const hits = found.filter(f => f.index === i);
                const level = hits.some(h => h.level === 'has') ? 'has' : hits.length ? 'may' : 'ok';
                const why = level === 'ok' ? '' : hits.filter(h => h.level === level).map(h => (level === 'may' ? `may contain ${h.label.toLowerCase()}` : h.label === 'Vegan' || h.label === 'Vegetarian' ? `not ${h.label.toLowerCase()}` : h.label.toLowerCase() === h.word ? `on your list` : `contains ${h.label.toLowerCase()}`)).join(', ');
                return <li key={`${i}${line}`} className={level}><span>{line}</span>{why && <b>{why}</b>}</li>;
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
