import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { workRegistry } from '../biblioteca/catalog.js';

const base = process.env.GITHUB_PAGES_BASE || '/';
for (const route of ['', ...workRegistry.map(work => work.path)]) {
  const html = await readFile(resolve('dist', route, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)];
  assert.ok(scripts.length, `Falta la entrada de ${route || 'biblioteca'}`);
  const sources = await Promise.all(scripts.map(async ([, path]) => {
    assert.ok(path.startsWith(`${base}assets/`), `Entrada fuera de BASE_URL: ${path}`);
    return readFile(resolve('dist', path.slice(base.length)), 'utf8');
  }));
  assert.equal(sources.filter(js => js.includes('No se pudo abrir la biblioteca. Volvé a cargar la página')).length, 1,
    `Falta el acceso de cursada en ${route || 'biblioteca'}`);
}
