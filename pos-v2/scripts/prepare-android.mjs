import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const origin = new URL(process.env.POS2_PUBLIC_ORIGIN || 'https://8sianracha.com');
if (
  origin.protocol !== 'https:' ||
  origin.username ||
  origin.password ||
  origin.search ||
  origin.hash ||
  origin.pathname !== '/'
) {
  throw new Error('POS2_PUBLIC_ORIGIN must be an HTTPS origin without a path');
}
await build({
  root,
  configFile: path.join(root, 'vite.config.js'),
  mode: 'android',
  base: './',
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(''),
    'import.meta.env.VITE_POS2_PUBLIC_URL': JSON.stringify(origin.origin),
  },
  build: {
    outDir: path.join(root, 'android/app/src/main/assets/web'),
    emptyOutDir: true,
    target: 'chrome90',
    rollupOptions: {
      input: {
        app: path.join(root, 'index.html'),
        print: path.join(root, 'android/print/index.html'),
      },
    },
  },
});
