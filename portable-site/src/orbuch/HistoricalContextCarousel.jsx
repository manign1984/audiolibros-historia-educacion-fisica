import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { events } from './historyEvents.js';

const years = [...new Set(events.map(item => item.year))];
const asset = url => url.startsWith('/assets/') ? import.meta.env.BASE_URL + url.slice(1) : url;
const filePage = file => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replaceAll(' ', '_'));

function ArchiveImage({ item }) {
  const [attempt, setAttempt] = useState(0);
  const sources = [...new Set([item.preview, asset(item.image),
    item.file && 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(item.file) + '?width=960'
  ].filter(Boolean))];
  return <figure>
    <div className="oh-frame">
      {sources[attempt] ? <img src={sources[attempt]} alt={item.imageAlt} referrerPolicy="no-referrer"
        onError={() => setAttempt(value => value + 1)} /> :
        <a href={item.file ? filePage(item.file) : asset(item.sourceUrl)} target="_blank" rel="noreferrer">Abrir imagen en el archivo ↗</a>}
    </div>
    <figcaption>{item.imageCaption}
      <small>{item.file ? <a href={filePage(item.file)} target="_blank" rel="noreferrer">{item.imageCredit} ↗</a> : item.imageCredit}</small>
    </figcaption>
  </figure>;
}

export default function HistoricalContextCarousel() {
  const [index, setIndex] = useState(0);
  const item = events[index];
  const start = useRef(null);
  const lastWheel = useRef(0);
  const move = delta => setIndex(i => Math.min(events.length - 1, Math.max(0, i + delta)));
  function onKeyDown(event) {
    const targets = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: events.length - 1 };
    if (!Object.hasOwn(targets, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    setIndex(Math.min(events.length - 1, Math.max(0, targets[event.key])));
  }

  return <div className="oh-carousel" role="region" aria-roledescription="carrusel"
    aria-labelledby="orbuch-history-title" tabIndex={0} onKeyDown={onKeyDown}
    onWheel={event => {
      const delta = event.shiftKey ? event.deltaY : event.deltaX;
      if ((!event.shiftKey && Math.abs(event.deltaY) > Math.abs(delta)) || Math.abs(delta) < 12 || event.timeStamp - lastWheel.current < 400) return;
      lastWheel.current = event.timeStamp;
      move(Math.sign(delta));
    }}>
    <div className="oh-heading">
      <h2 id="orbuch-history-title">Argentina y el mundo <span>1943–1950</span></h2>
      <div className="oh-controls">
        <button type="button" aria-label="Ir al hito anterior" disabled={!index} onClick={() => move(-1)}><ChevronLeft /></button>
        <span>{String(index + 1).padStart(2, '0')} / {events.length}</span>
        <button type="button" aria-label="Ir al hito siguiente" disabled={index === events.length - 1} onClick={() => move(1)}><ChevronRight /></button>
      </div>
    </div>
    <div className="oh-years" role="group" aria-label="Elegir un año o un hito">
      {years.map(year => <div key={year} className={item.year === year ? 'oh-active' : ''}>
        <button className="oh-year" type="button" aria-label={'Primer hito de ' + year} onClick={() => setIndex(events.findIndex(event => event.year === year))}>{year}</button>
        <div>{events.map((entry, i) => entry.year === year && <button type="button" key={entry.id}
          aria-label={year + ' · ' + entry.title} title={entry.title} aria-current={i === index ? 'step' : undefined}
          onClick={() => setIndex(i)} />)}</div>
      </div>)}
    </div>
    <article className="oh-slide"
      onTouchStart={e => { start.current = e.touches.length === 1 ? e.touches[0] : null; }}
      onTouchEnd={e => {
        if (!start.current) return;
        const dx = start.current.clientX - e.changedTouches[0].clientX;
        const dy = start.current.clientY - e.changedTouches[0].clientY;
        if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) move(Math.sign(dx));
        start.current = null;
      }}>
      <ArchiveImage key={item.id} item={item} />
      <div className="oh-copy" aria-live="polite" aria-atomic="true">
        <div className="oh-meta"><time>{item.year}</time><span>{item.scope} · {item.dimension}</span></div>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
        {item.evidence && <p className="oh-note">{item.evidence}</p>}
        {item.sourceUrl && <a href={asset(item.sourceUrl)} target="_blank" rel="noreferrer">{item.sourceLabel} <ExternalLink size={14} aria-hidden="true" /></a>}
      </div>
    </article>
  </div>;
}
