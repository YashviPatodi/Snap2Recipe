import {createRoot} from 'react-dom/client';
import {Theme} from '@astryxdesign/core/theme';
import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource/bagel-fat-one/latin-400.css';
import {tileTheme} from './theme/tile.js';
import './theme/tile.css';
import './styles.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <InternationalizationProvider locale="en-GB">
    <Theme theme={tileTheme} mode="light"><App /></Theme>
  </InternationalizationProvider>,
);
