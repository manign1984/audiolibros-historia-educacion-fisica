import HistoricalContextCarousel from './HistoricalContextCarousel.jsx';
import FuentePrimaria, { interviewSections } from '../shared/FuentePrimaria.jsx';
import IntegratedReader from '../IntegratedReader.jsx';
import CanonicalReadingEntry from '../shared/CanonicalReadingEntry.jsx';
import { AuthorBiography, PineauLayoutReference } from '../shared/CanonicalLayout.jsx';
import JourneyHeader, { JourneySections, useJourneyNavigation } from '../shared/JourneyHeader.jsx';
import JourneyBlockLabel from '../shared/JourneyBlockLabel.jsx';
import JourneyCredits from '../shared/JourneyCredits.jsx';
import { orbuchReaderConfig } from '../readerConfigs.js';
import { orbuchReadingDocument } from './orbuchReadingDocument.js';

function Hero() {
  return (
    <section id="inicio" aria-label="Inicio del recorrido" className="orbuch-hero">
      <picture className="orbuch-hero__mural">
        <source media="(max-width: 700px)" srcSet="/assets/orbuch-hero-mural-mobile.webp" />
        <img
          src="/assets/orbuch-hero-mural-desktop.webp"
          alt="Mural alegórico con una escuela, una oficina, trabajadores y un cuadernillo de ejercicios bajo un amanecer"
        />
      </picture>
      <div className="orbuch-hero__veil" aria-hidden="true" />
      <div className="orbuch-hero__copy">
        <JourneyBlockLabel sectionId="inicio" />
        <p className="orbuch-hero-period">Argentina · 1946–1950</p>
        <h1>
          <span>Educar el cuerpo</span>
          <span>dentro y fuera</span>
          <span>del aula</span>
        </h1>
        <p className="orbuch-subtitle">Análisis de dos experiencias en la Nueva Argentina de Perón</p>
        <p className="orbuch-hero-question">
          ¿Cómo intentó el Estado extender la educación corporal desde la escuela hacia otros espacios cotidianos?
        </p>
        <p className="orbuch-hero-intro">
          Un recorrido para reconstruir cómo una política estatal de educación corporal atravesó el aula y la oficina, y qué tensiones aparecieron al intentar llevarla a la práctica.
        </p>
        <a className="orbuch-primary-action" href="#autor">
          Comenzar el recorrido
          <svg aria-hidden="true" viewBox="0 0 42 20"><path d="M1 10h38M31 2l8 8-8 8" /></svg>
        </a>
        <p className="orbuch-use-note">
          <span>Audio 27:53</span>
          <span>Lectura individual o grupal</span>
          <span>Sin registro</span>
        </p>
      </div>

      <div className="orbuch-archive-stage" aria-label="Dos expedientes históricos">
        <article className="orbuch-folder orbuch-folder--aula">
          <div className="orbuch-folder__sheet">
            <img src="/assets/orbuch-gimnasia-compensatoria-portada.png" alt="Portada de Gimnasia compensatoria en el aula, Consejo Nacional de Educación Física, 1949" />
          </div>
          <div className="orbuch-folder__tab">Aula · 1949</div>
        </article>
        <article className="orbuch-folder orbuch-folder--oficina">
          <div className="orbuch-folder__sheet">
            <img src="/assets/orbuch-gimnasia-oficinas-portada.png" alt="Portada de Gimnasia de oficinas, Consejo Nacional de Educación Física, 1950" />
          </div>
          <div className="orbuch-folder__tab">Oficina · 1950</div>
        </article>
      </div>
    </section>
  );
}

function AuthorSection() {
  return <section id="autor" className="orbuch-author orbuch-section">
    <AuthorBiography name="Iván Pablo Orbuch" initial="I" role="Historiador de la educación · Doctor en Educación"
      summary="Iván Pablo Orbuch es profesor de Historia, magíster en Ciencias Sociales y doctor en Educación. Docente e investigador de la Universidad Nacional de Hurlingham, estudia los vínculos entre educación, cultura física, ciudadanía y Estado. Sus trabajos reconstruyen políticas del primer peronismo y atienden especialmente a sus organismos, lenguajes, destinatarios, mediaciones y dificultades de implementación, tanto en espacios escolares como extraescolares."
      image="/assets/orbuch-ivan-orbuch.webp" imageAlt="Retrato de Iván Pablo Orbuch"
      credit="Fotografía: Universidad Nacional de Hurlingham (UNAHUR), 2020."
      biographyUrl="https://aulaabierta.unahur.edu.ar/index.php/2020/01/08/investigacion-sub-40-ivan-orbuch/" />
  </section>;
}

function ReadingSection() {
  return (
    <section id="lectura" className="journey-reading hb-material-reading" aria-labelledby="journey-reading-title">
      <IntegratedReader readingDocument={orbuchReadingDocument} config={orbuchReaderConfig} Launcher={CanonicalReadingEntry} />
    </section>
  );
}

export default function OrbuchApp() {
  return <JourneySections.Provider value={interviewSections}><OrbuchJourney /></JourneySections.Provider>;
}

function OrbuchJourney() {
  const { active, progress } = useJourneyNavigation();

  return (
    <div className="orbuch-page canonical-page">
      <PineauLayoutReference />
      <JourneyHeader author="Orbuch" title="Educar al cuerpo" active={active} progress={progress} />
      <main>
        <Hero />
        <AuthorSection />
        <section id="contexto" className="orbuch-chronology" aria-labelledby="orbuch-history-title">
          <JourneyBlockLabel sectionId="contexto" />
          <HistoricalContextCarousel />
        </section>
        <FuentePrimaria
          author="Iván Orbuch"
          videoId="JS3K7wDm0mg"
          caption="La educación del cuerpo en el aula y en la oficina durante el primer peronismo"
        />
        <ReadingSection />
      </main>
      <JourneyCredits workId="orbuch" />
    </div>
  );
}
