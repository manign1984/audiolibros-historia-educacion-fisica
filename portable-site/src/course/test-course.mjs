import assert from 'node:assert/strict';
import test from 'node:test';
import { activeInterval, playbackInterval, recordCourseEvent, startTelemetry, courseStorage } from './telemetry.mjs';
import courseGate from './gate-plugin.mjs';

test('el tiempo visible se corta cuando hay inactividad o el navegador suspende el temporizador', () => {
  assert.equal(activeInterval({ from: 115_000, to: 130_000, lastInput: 0, visible: true }), 5000);
  assert.equal(activeInterval({ from: 0, to: 800_000, lastInput: 0, visible: true }), 15000);
  assert.equal(activeInterval({ from: 0, to: 5000, lastInput: 0, visible: false }), 0);
});

test('la escucha mide segundos reales y excluye adelantos y retrocesos', () => {
  const previous = { wall: 1000, position: 3, rate: 2 };
  assert.equal(playbackInterval(previous, { wall: 2000, position: 5, rate: 2 }), 1000);
  assert.equal(playbackInterval(previous, { wall: 2000, position: 15, rate: 2 }), 0);
  assert.equal(playbackInterval(previous, { wall: 2000, position: 1, rate: 2 }), 0);
  assert.equal(playbackInterval(previous, { wall: 2000, position: 5, rate: 1 }), 0);
});

test('Vite conserva las entradas p�blicas y protege las entradas configuradas', () => {
  const gate = courseGate();
  const html = '<script type="module" src="/src/orbuch/main.jsx"></script>';
  gate.configResolved({ env: {} });
  assert.equal(gate.transformIndexHtml.handler(html), html);
  assert.throws(() => gate.configResolved({ env: { VITE_TEC_COURSE_URL: 'https://example.test' } }));
  gate.configResolved({ env: {
    VITE_TEC_COURSE_URL: 'https://example.test',
    VITE_TEC_COURSE_KEY: 'sb_publishable_fixture',
    VITE_TEC_COURSE_PRIVACY_URL: 'https://example.test/aviso',
  } });
  const source = gate.transformIndexHtml.handler(html).match(/src="(.*?)"/)[1];
  assert.match(gate.load(gate.resolveId(source)), /startCourse\(\).then\(\(\) => import\("\/src\/orbuch\/main.jsx"\)/);
});

test('reintenta el mismo lote y mantiene cuadernos separados por cuenta', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  Object.assign(globalThis, {
    sessionStorage: storage,
    localStorage: storage,
    document: Object.assign(new EventTarget(), { visibilityState: 'hidden' }),
    window: Object.assign(new EventTarget(), { localStorage: storage }),
    location: { pathname: '/biblioteca/textos/obra/index.html' },
  });
  const batches = [];
  const stop = startTelemetry('cuenta-a', async batch => {
    batches.push(structuredClone(batch));
    if (batches.length === 1) throw Error('sin conexi�n');
  });
  courseStorage.setItem('notes', 'cuaderno A');
  recordCourseEvent('note_create');
  window.dispatchEvent(new Event('pagehide'));
  await new Promise(resolve => setImmediate(resolve));
  window.dispatchEvent(new Event('online'));
  await new Promise(resolve => setImmediate(resolve));
  await stop();
  assert.deepEqual(batches[0], batches[1]);
  assert.deepEqual(batches[0].map(event => event.kind).filter(kind => kind !== 'connected_time'), ['page_open', 'note_create']);
  assert.equal(batches[0][1].page, 'obra');
  assert.equal(batches[0][1].text, undefined);
  const stopNext = startTelemetry('cuenta-b', async () => {});
  assert.equal(courseStorage.getItem('notes'), null);
  await stopNext();
});
