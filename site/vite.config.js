import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {SERVER} from './src/links.js';

// The published page may only talk to itself and to the recipe server.
const policy = `default-src 'self'; connect-src 'self' ${new URL(SERVER).origin}; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'`;

export default defineConfig({
  base: '/Snap2Recipe/',
  plugins: [react(), {
    name: 'policy',
    apply: 'build',
    transformIndexHtml: () => [{tag: 'meta', attrs: {'http-equiv': 'Content-Security-Policy', content: policy}, injectTo: 'head-prepend'}],
  }],
  test: {environment: 'node'},
});
