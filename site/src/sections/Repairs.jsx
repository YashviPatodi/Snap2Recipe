import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {REPO} from '../links.js';

const FIXED = [
  ['It answers again', 'The Gemini model it called was switched off in November 2025. It now uses a current one, with a second standing by when the first is busy.'],
  ['The key left the page', 'It sat in the code where anyone could copy it. Now a small server holds it and asks Gemini for you.'],
  ['Diets are checked', 'The recipe used to be trusted as it came. Now the ingredients are read and wrong answers are sent back.'],
  ['Dropping a photo works', 'The page invited it, but the browser opened the file and lost your place.'],
];

export default function Repairs() {
  return (
    <section id="repairs" className="band ink">
      <div className="wrap">
        <h2>What I fixed in the first version</h2>
        <dl>{FIXED.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl>
        <Button size="lg" label="Read the code" href={REPO} target="_blank" rel="noopener noreferrer" />
      </div>
    </section>
  );
}

export function Footer() {
  return <footer className="foot"><div className="wrap"><p>Built by Yashvi Patodi</p><Link href={REPO}>Snap2Recipe on GitHub</Link></div></footer>;
}
