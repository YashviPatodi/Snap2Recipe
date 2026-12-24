import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';

export const colorModes = ['light'];

/** A tiled kitchen wall: mint grout, white tiles, aubergine lettering, tomato red for whatever is new. */
export const tileTheme = defineTheme({
  name: 'tile',
  palette: themePalette({
    accent: '#43123a', neutral: '#6d5a69', danger: '#b3200f', warning: '#8a5200', success: '#1c6b4a',
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    scale: {base: 17, ratio: 1.22},
    body: {family: 'Instrument Sans Variable', fallbacks: 'system-ui, sans-serif'},
    heading: {family: 'Bagel Fat One', fallbacks: 'system-ui, sans-serif', weight: '400'},
    code: {family: 'ui-monospace', fallbacks: 'monospace'},
  },
  radius: {base: 8, multiplier: 1},
  tokens: {
    '--color-background-body': ['#b9e2cf', '#b9e2cf'],
    '--color-background-surface': ['#ffffff', '#ffffff'],
    '--color-text-primary': ['#36102f', '#36102f'],
    '--color-text-secondary': ['#5e4358', '#5e4358'],
  },
});
