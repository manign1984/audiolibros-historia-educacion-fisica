import { soaresLocalCandidate } from './scripts/soares-local-candidate.mjs';
import react from '@vitejs/plugin-react';
import courseGate from './src/course/gate-plugin.mjs';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { LIBRARY_CONFIG, workRegistry } from './src/biblioteca/catalog.js';

const configuredBase = process.env.GITHUB_PAGES_BASE || '/';
const base = configuredBase.endsWith('/') ? configuredBase : `${configuredBase}/`;

function preservePublicAssetPaths() {
  return {
    name: 'preserve-public-asset-paths',
    enforce: 'pre',
    transform(code, id) {
      if (base === '/' || !/[\\/]src[\\/].+\.(?:js|jsx|css)$/.test(id)) {
        return null;
      }

      const transformed = code.replaceAll('/assets/', `${base}assets/`);
      return transformed === code ? null : { code: transformed, map: null };
    },
  };
}

// Both documents must opt in before the browser takes its navigation snapshots.
function coverTransition() {
  return {
    name: 'cover-transition',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        return [
          {
            tag: 'style',
            children: '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }',
            injectTo: 'head-prepend',
          },
          { tag: 'link', attrs: { rel: 'stylesheet', href: '/src/biblioteca/coverTransition.css' }, injectTo: 'head' },
          { tag: 'script', attrs: { type: 'module', src: '/src/biblioteca/coverTransition.js' }, injectTo: 'head' },
        ];
      },
    },
  };
}

function libraryMetadata() {
  return {
    name: 'library-metadata',
    transformIndexHtml(html, context) {
      // Let the library mount before pagereveal takes the return snapshot.
      if (context.path === '/index.html') {
        html = html.replaceAll('<script type="module" crossorigin', '<script type="module" blocking="render" crossorigin');
      }
      return {
        html: html
          .replaceAll('__LIBRARY_NAME__', LIBRARY_CONFIG.name)
          .replaceAll('__LIBRARY_DESCRIPTION__', LIBRARY_CONFIG.description),
        tags: [{
          tag: 'link',
          attrs: {
            rel: 'icon',
            type: 'image/png',
            sizes: '32x32',
            href: `${base}assets/biblioteca-favicon.png`,
          },
          injectTo: 'head',
        }],
      };
    },
  };
}

export default defineConfig({
  base,
  plugins: [courseGate(), soaresLocalCandidate(), coverTransition(), libraryMetadata(), preservePublicAssetPaths(), react()],
  build: {
    rollupOptions: {
      input: {
        biblioteca: fileURLToPath(new URL('./index.html', import.meta.url)),
        orbuchEducarAlCuerpo: fileURLToPath(new URL('./textos/orbuch-educar-al-cuerpo/index.html', import.meta.url)),
        pineauFrescoNoble: fileURLToPath(new URL('./textos/pineau-fresco-noble/index.html', import.meta.url)),
        aisensteinTablaRasa: fileURLToPath(new URL('./textos/aisenstein-tabla-rasa/index.html', import.meta.url)),
        hobsbawmHistoriaSigloXX: fileURLToPath(new URL('./textos/hobsbawm-historia-siglo-xx/index.html', import.meta.url)),
        scharagrodskyConstitucionEF: fileURLToPath(new URL('./textos/scharagrodsky-constitucion-ef/index.html', import.meta.url)),
        // Las cinco entradas históricas ya están declaradas arriba.
        // Compilar las demás rutas por identidad, no por estado: una obra
        // que pasa de revisión a disponible debe conservar su página física.
        ...Object.fromEntries(workRegistry.filter((entry) => ![
          'orbuch-educar-al-cuerpo',
          'pineau-fresco-noble',
          'aisenstein-tabla-rasa',
          'hobsbawm-historia-siglo-xx',
          'scharagrodsky-constitucion-ef',
        ].includes(entry.id)).map((entry) => [entry.id, fileURLToPath(new URL(`./${entry.path}index.html`, import.meta.url))])),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    allowedHosts: ['terminal.local'],
  },
  preview: {
    host: '0.0.0.0',
  },
});
