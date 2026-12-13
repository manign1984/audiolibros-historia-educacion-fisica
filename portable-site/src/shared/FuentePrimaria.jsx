import { ArrowUpRight } from 'lucide-react';
import { JOURNEY_SECTIONS } from './JourneyHeader.jsx';
import JourneyBlockLabel from './JourneyBlockLabel.jsx';
import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-900.css';
import './fuente-primaria.css';

export default function FuentePrimaria({ author, videoId, caption }) {
  return <section id="fuente-primaria" className="source-interview" aria-labelledby="source-interview-title">
    <div className="source-interview__inner">
      <div>
        <JourneyBlockLabel sectionId="fuente-primaria" />
        <h2 id="source-interview-title">Entrevista a {author}</h2>
        <p>¿Cómo se escribe la historia de la Educación Física? En <em>Fuente Primaria</em>, quienes escribieron los textos de la biblioteca cuentan qué preguntas guiaron sus investigaciones y cómo interpretaron las fuentes.</p>
        <p>La serie, producida en el marco de +TEC junto con CEPREA UNAHUR, acompaña la lectura y la escucha de la bibliografía de la materia.</p>
      </div>
      <figure>
        <iframe
          title={`Fuente Primaria · ${author} · ${caption}`}
          src={`https://www.youtube-nocookie.com/embed/${videoId}`}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
        <figcaption>
          <span>{caption}</span>
          <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer">Ver en YouTube <ArrowUpRight size={17} aria-hidden="true" /></a>
        </figcaption>
      </figure>
    </div>
  </section>;
}

export const interviewSections = JOURNEY_SECTIONS.flatMap(section =>
  section[0] === 'contexto' ? [section, ['fuente-primaria', 'Fuente Primaria']] : [section]
);
