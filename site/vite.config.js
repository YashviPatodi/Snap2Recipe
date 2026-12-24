import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// The published page may only talk to itself and to Gemini, so a pasted key has nowhere else to go.
const policy = "default-src 'self'; connect-src 'self' https://generativelanguage.googleapis.com; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'";

export default defineConfig({
  base: '/Snap2Recipe/',
  plugins: [react(), {
    name: 'policy',
    apply: 'build',
    transformIndexHtml: () => [{tag: 'meta', attrs: {'http-equiv': 'Content-Security-Policy', content: policy}, injectTo: 'head-prepend'}],
  }],
  test: {environment: 'node'},
});
