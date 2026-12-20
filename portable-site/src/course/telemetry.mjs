const REPORT_MS = 15_000;
const IDLE_MS = 120_000;
const BATCH_SIZE = 40;
const QUEUE_LIMIT = 1500;
const DAY_MS = 86_400_000;
const SECTIONS = new Set(['inicio', 'autor', 'contexto', 'fuente-primaria', 'lectura', 'creditos']);

export function activeInterval({ from, to, lastInput, visible }) {
  return visible ? Math.max(0, Math.round(Math.min(to, lastInput + IDLE_MS, from + REPORT_MS) - from)) : 0;
}

export function playbackInterval(previous, next) {
  if (!previous || next.wall <= previous.wall || next.rate !== previous.rate || next.rate <= 0) return 0;
  const advanced = (next.position - previous.position) / next.rate;
  const elapsed = (next.wall - previous.wall) / 1000;
  // Los saltos del reproductor no son tiempo de escucha.
  return advanced > 0 && advanced <= elapsed + 0.35
    ? Math.round(Math.min(advanced, elapsed, REPORT_MS / 1000) * 1000) : 0;
}

let writeEvent;
let account;
export const courseAccount = () => account;
export const recordCourseEvent = (kind, details = {}) => writeEvent?.(kind, details);

export const courseStorage = {
  getItem(key) { return window.localStorage.getItem(account ? `tec:course:${account}:${key}` : key); },
  setItem(key, value) { window.localStorage.setItem(account ? `tec:course:${account}:${key}` : key, value); },
};

function tabStorage(key, value) {
  try {
    if (value === undefined) return JSON.parse(sessionStorage.getItem(key));
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch { /* La cola en memoria sigue operando durante la visita. */ }
}

function controlFor(target) {
  if (target.closest('a[href]')) {
    const link = target.closest('a[href]');
    const url = new URL(link.href, location.href);
    if (link.closest('#fuente-primaria') && url.origin !== location.origin) return 'interview_link';
    if (url.origin !== location.origin) return 'external_link';
    if (SECTIONS.has(url.hash.slice(1))) return `section_${url.hash.slice(1)}`;
    return /\/textos\/[a-z0-9-]+\//.test(url.pathname) ? 'work_link' : 'internal_link';
  }
  if (target.closest('.save-button')) return 'list_button';
  if (target.closest('.integrated-reader, .text-only-dialog')) return 'reader_button';
  return 'button';
}

export function startTelemetry(userId, send) {
  account = userId;
  const path = location.pathname.replace(/\/index\.html$/, '/');
  const page = path.match(/\/textos\/([a-z0-9-]+)\/?$/)?.[1] ?? 'catalogo';
  const storeKey = `tec:events:${userId}`;
  const tabKey = `tec:tab:${userId}`;
  const visit = tabStorage(tabKey) ?? crypto.randomUUID();
  tabStorage(tabKey, visit);
  const view = crypto.randomUUID();
  let events = (tabStorage(storeKey) ?? []).filter(event => Date.parse(event.at) > Date.now() - DAY_MS);
  let inFlight;
  let stopped = false;
  const signals = new AbortController();
  const listen = (node, event, callback, capture = false) =>
    node.addEventListener(event, callback, { capture, signal: signals.signal });
  const persist = () => tabStorage(storeKey, events);
  const add = (kind, details = {}) => {
    if (stopped) return;
    events.push({ id: crypto.randomUUID(), visit, view, page, at: new Date().toISOString(), kind, ...details });
    if (events.length > QUEUE_LIMIT) events.splice(0, events.length - QUEUE_LIMIT);
    persist();
  };
  const flush = () => {
    if (inFlight || !events.length) return inFlight;
    const batch = events.slice(0, BATCH_SIZE);
    const sent = new Set(batch.map(event => event.id));
    let delivered = false;
    inFlight = Promise.resolve().then(() => send(batch)).then(() => {
      delivered = true;
      events = events.filter(event => !sent.has(event.id));
      persist();
    }).catch(() => { /* Reintentar con los mismos IDs en el pr�ximo env�o. */ })
      .finally(() => { inFlight = undefined; })
      .then(() => delivered && events.length ? flush() : undefined);
    return inFlight;
  };
  writeEvent = add;
  add('page_open');

  let visible = document.visibilityState === 'visible';
  let lastSample = performance.now();
  let lastConnectionSample = lastSample;
  let lastInput = lastSample;
  function presence() {
    const to = performance.now();
    const ms = activeInterval({ from: lastSample, to, lastInput, visible });
    if (ms > 0) add('active_time', { ms });
    lastSample = to;
  }
  const input = () => {
    const now = performance.now();
    if (now > lastInput + IDLE_MS) presence();
    lastInput = now;
  };
  for (const name of ['pointerdown', 'keydown', 'scroll']) listen(document, name, input, true);
  listen(document, 'visibilitychange', () => {
    presence();
    visible = document.visibilityState === 'visible';
    if (visible) input();
    else { reportAudio(); flush(); }
  });
  listen(document, 'click', event => {
    const target = event.target.closest?.('button, a[href], [role="button"]');
    if (event.isTrusted && target?.closest('#root')) add('click', { action: controlFor(target) });
  }, true);

  let media;
  let previous;
  let audioMs = 0;
  const position = audio => Math.round(audio.currentTime * 1000);
  function reportAudio() {
    if (audioMs > 0) add('audio_time', { ms: audioMs, position_ms: position(media) });
    audioMs = 0;
  }
  function sampleAudio() {
    if (!media || media.seeking || !media.playbackRate) return;
    const next = { position: media.currentTime, rate: media.playbackRate, wall: performance.now() };
    audioMs += playbackInterval(previous, next);
    previous = next;
    if (audioMs >= REPORT_MS) reportAudio();
  }
  for (const name of ['playing', 'timeupdate', 'seeking', 'seeked', 'ratechange', 'waiting', 'pause', 'ended']) {
    listen(document, name, event => {
      const audio = event.target;
      if (!audio.matches?.('#root audio')) return;
      if (name === 'playing') {
        if (audio !== media) { reportAudio(); previous = undefined; }
        media = audio;
        sampleAudio();
      } else if (audio !== media) return;
      if (name === 'timeupdate' && !audio.paused) sampleAudio();
      if (name === 'seeking' || name === 'ratechange' || name === 'waiting') {
        reportAudio();
        previous = undefined;
      }
      if (['playing', 'seeked', 'pause', 'ended'].includes(name)) {
        if (name === 'ended' || name === 'pause') {
          sampleAudio();
          reportAudio();
          previous = undefined;
        }
        add(`audio_${name}`, { position_ms: position(audio) });
      }
    }, true);
  }

  const checkpoint = () => {
    const now = performance.now();
    const ms = Math.round(Math.min(now - lastConnectionSample, 60_000));
    if (ms > 0) add('connected_time', { ms });
    lastConnectionSample = now;
    presence();
    reportAudio();
    return flush();
  };
  const timer = setInterval(checkpoint, REPORT_MS);
  listen(window, 'pagehide', checkpoint);
  listen(window, 'pageshow', event => {
    if (!event.persisted) return;
    lastConnectionSample = lastSample = lastInput = performance.now();
    visible = document.visibilityState === 'visible';
    previous = undefined;
    add('page_restore');
  });
  listen(window, 'online', flush);
  return async () => {
    clearInterval(timer);
    signals.abort();
    await checkpoint();
    stopped = true;
    writeEvent = undefined;
  };
}
