import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Button} from '@astryxdesign/core/Button';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import saved from './examples.json';
import {Trouble, ask} from './engine/gemini.js';
import {version as makeVersion} from './engine/chef.js';
import {prepare} from './photo.js';
import {useTimers} from './useTimers.js';
import {REPO} from './links.js';
import Recipe from './sections/Recipe.jsx';
import Method from './sections/Method.jsx';
import Check from './sections/Check.jsx';
import Repairs, {Footer} from './sections/Repairs.jsx';
import {Tray} from './sections/Timers.jsx';

const base = import.meta.env.BASE_URL;
const examples = saved.map(d => ({...d, src: `${base}photos/${d.photo}`}));

/** Everything that asks Gemini. */
function useLive(onDish, onVersion) {
  const [state, setState] = useState('idle');
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [landed, setLanded] = useState(0);
  const [reading, setReading] = useState('');
  const stopper = useRef(null);

  const run = useCallback(async (where, work) => {
    if (stopper.current) return;
    stopper.current = new AbortController();
    setState('busy');
    setError(null);
    try {
      await work(stopper.current.signal);
      setLanded(n => n + 1);
    } catch (e) {
      if (e.kind !== 'stopped') setError({where, message: e.kind ? e.message : 'Something went wrong. Try again.'});
    } finally {
      stopper.current = null;
      setState('idle');
      setNote('');
      setReading('');
    }
  }, []);

  const read = file => run('read', async signal => {
    setNote('Opening the photo…');
    const photo = await prepare(file);
    if (signal.aborted) throw new Trouble('stopped', '');
    setReading(photo.url);
    setNote('Reading your photo…');
    const {recipe, ...found} = await ask({photo, signal});
    onDish({...found, id: `yours-${Date.now()}`, src: photo.url, sent: photo, live: true, versions: [{label: 'As in the photo', diet: '', avoid: '', recipe}]});
  });
  const change = (dish, wishes) => run('change', async signal => {
    const answer = await makeVersion({photo: dish.sent, dish: dish.dish, signal, ...wishes}, () => setNote('Something slipped through. Asking again.'));
    const label = [wishes.diet && wishes.diet[0].toUpperCase() + wishes.diet.slice(1), wishes.avoid && `no ${wishes.avoid}`].filter(Boolean).join(', ').replace(/^no/, 'No');
    onVersion(dish.id, {...wishes, label: label.length > 24 ? `${label.slice(0, 23)}…` : label, recipe: answer.recipe, caught: answer.caught});
  });
  return {state, note, error, reading, landed, read, change, stop: () => stopper.current?.abort()};
}

export default function App() {
  const [mine, setMine] = useState([]);
  const [chosen, setChosen] = useState({id: examples[0].id, version: 0, times: 1});
  const [menu, setMenu] = useState(false);
  const kitchen = useTimers();

  const live = useLive(
    dish => { setMine(all => [dish, ...all].slice(0, 6)); setChosen({id: dish.id, version: 0, times: 1}); },
    (id, version) => {
      setMine(all => all.map(d => (d.id === id ? {...d, versions: [d.versions[0], ...d.versions.slice(1).filter(v => v.label !== version.label), version].slice(0, 5)} : d)));
      setChosen(c => ({...c, id, version: -1}));
    },
  );
  const {landed} = live;
  const latest = useRef(live.read);
  latest.current = live.read;
  useEffect(() => { if (landed) document.querySelector('.title')?.scrollIntoView({block: 'start'}); }, [landed]);

  useEffect(() => { import('@astryxdesign/core/MobileNav').then(m => m.MobileNav, () => {}); }, []);
  useEffect(() => {
    const close = () => setMenu(false);
    // A photo can be dropped or pasted anywhere on the page.
    const hold = e => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (e.type === 'drop' && e.dataTransfer.files[0]) latest.current(e.dataTransfer.files[0]);
    };
    const paste = e => { const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/')); if (file) latest.current(file); };
    window.addEventListener('popstate', close);
    window.addEventListener('dragover', hold);
    window.addEventListener('drop', hold);
    window.addEventListener('paste', paste);
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
    return () => { window.removeEventListener('popstate', close); window.removeEventListener('dragover', hold); window.removeEventListener('drop', hold); window.removeEventListener('paste', paste); };
  }, []);

  const dishes = useMemo(() => [...mine, ...examples], [mine]);
  const dish = dishes.find(d => d.id === chosen.id) ?? dishes[0];
  const version = dish.versions.at(chosen.version) ?? dish.versions[0];
  const shared = {dish, version, times: chosen.times};

  const nav = (
    <TopNav label="Sections" heading={<TopNavHeading heading="Snap2Recipe" headingHref={base} />}
      endContent={<Button label="GitHub" size="sm" href={REPO} target="_blank" rel="noopener noreferrer" />}>
      <TopNavItem label="Ingredients" href="#recipe" />
      <TopNavItem label="Cook it" href="#method" />
      <TopNavItem label="The check" href="#check" />
      <TopNavItem label="What I fixed" href="#repairs" />
    </TopNav>
  );
  return (
    <>
      <AppShell topNav={nav} contentPadding={0} mobileNav={{breakpoint: 'lg', isOpen: menu, onOpenChange: setMenu}} height="auto" variant="section">
        <Recipe {...shared} dishes={dishes} live={live}
          onDish={id => setChosen({id, version: 0, times: 1})} onVersion={v => setChosen(c => ({...c, version: v}))} onTimes={times => setChosen(c => ({...c, times}))} />
        <Method {...shared} kitchen={kitchen} />
        <Check />
        <Repairs />
      </AppShell>
      <Footer />
      <Tray kitchen={kitchen} />
    </>
  );
}
