import {Link} from '@astryxdesign/core/Link';
import {REPO} from '../links.js';

export function Footer() {
  return <footer className="foot"><div className="wrap"><p>Built by Yashvi Patodi</p><Link href={REPO}>Snap2Recipe on GitHub</Link></div></footer>;
}
