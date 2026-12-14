import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import {
  alphabeticGroup,
  catalog as allCatalog,
  workRegistry,
  programGroups,
  citationAsPlainText,
  filterCatalog,
  canReadAndListen,
  matchesAvailability,
  matchesCatalogEntry,
  normalizeForSearch,
  resolveSitePath,
  sortCatalog,
} from '../src/biblioteca/catalog.js';
import { orbuchReaderConfig, pineauReaderConfig } from '../src/readerConfigs.js';
import { buildOrbuchReadingDocument } from '../src/orbuch/buildReadingDocument.js';

// Freeze the four legacy fixtures for their existing search/citation regressions.
const legacyIds = ['aisenstein-tabla-rasa', 'hobsbawm-historia-siglo-xx', 'orbuch-educar-al-cuerpo', 'pineau-fresco-noble'];
const catalog = allCatalog.filter((entry) => entry.status === 'available' && legacyIds.includes(entry.id));
const orbuch = catalog.find((entry) => entry.id === 'orbuch-educar-al-cuerpo');
const pineau = catalog.find((entry) => entry.id === 'pineau-fresco-noble');
const orbuchAccessibleText = await readFile(new URL('../src/orbuch/orbuch-texto-accesible.txt', import.meta.url), 'utf8');
const orbuchReadingDocument = buildOrbuchReadingDocument(orbuchAccessibleText);
const expectedOrbuchCitation = 'Orbuch, I. P. (2020). Educar al cuerpo dentro y fuera del aula. Análisis de dos experiencias en la Nueva Argentina de Perón. History of Education in Latin America, 3, e21435.';
const expectedPineauCitation = 'Pineau, P. (1999). Renovación, represión, cooptación: Las estrategias de la Reforma Fresco–Noble (Provincia de Buenos Aires, década del 30). En A. Ascolani (Comp.), La educación en Argentina: Estudios de historia (pp. 223–239). Ediciones del Arca.';

assert.equal(catalog.length, 4, 'La biblioteca debe contener las cuatro obras integradas.');

const aisenstein = catalog.find((entry) => entry.id === 'aisenstein-tabla-rasa');
const hobsbawm = catalog.find((entry) => entry.id === 'hobsbawm-historia-siglo-xx');
assert.equal(aisenstein?.shortTitle, '¿Hacemos tabla rasa del pasado?', 'El título de Aisenstein debe ser propio y coincidir con su recorrido.');
assert.equal(hobsbawm?.shortTitle, 'Historia del siglo XX', 'El título de Hobsbawm debe quedar asociado exclusivamente a su obra.');
const libraryHome = await readFile(new URL('../src/biblioteca/LibraryHome.jsx', import.meta.url), 'utf8');
const cardSection = libraryHome.slice(libraryHome.indexOf('function WorkCard('), libraryHome.indexOf('function Shelf('));
assert.match(cardSection, /<span className="status-badge status-badge--ready">\s*<span className="cover-action" aria-hidden="true">\s*<Headphones[^>]*\/>\s*<ArrowRight[^>]*\/>\s*<\/span>\s*Leer \+ escuchar\s*<\/span>/,
  'El cartel conserva el texto y alterna entre auriculares y flecha sin tapar la portada.');
assert.doesNotMatch(cardSection, /En preparación|Edición en revisión|Solo lectura|Sincronización pendiente|Sin audio/,
  'Las tarjetas no muestran estados internos de producción.');

assert.match(cardSection, /entry\.cardContinuation/, 'Las tarjetas toman su continuación editorial del catálogo.');
assert.match(cardSection, /className="card-continuation"/, 'La continuación se presenta en el lugar del antiguo título duplicado.');
assert.doesNotMatch(cardSection, /className="card-author"/, 'La autoría no debe repetirse debajo de la miniatura.');
assert.doesNotMatch(cardSection, /\{entry\.shortTitle\}<\/a>/, 'El título de portada no debe repetirse debajo.');
assert.match(cardSection, /className="sr-only".*entry\.title/, 'Con título completo en portada se conserva un encabezado accesible.');
assert.match(cardSection, /entry\.author.*entry\.title/, 'El enlace de la miniatura identifica autoría y título íntegro.');
const expectedCardContinuations = {
  'aisenstein-tabla-rasa': 'El saber histórico en la formación docente en Educación Física',
  'almada-privilegiados': 'La cultura física y el deporte en la política del peronismo',
  'arata-marino-auroras-tempestades': 'La educación entre golpes (1955–1976)',
  'feiguin-aisenstein-sujetos': 'Formación de profesores de Educación Física. Argentina, 1938–1967',
  'torre-pastoriza-bienestar': '',
  'marcaida-scaltritti-estado-nacional': 'Argentino (1852–1880)',
  'levoratti-gimnasia-1958-1968': 'En la educación primaria y el nivel medio. Un estudio sobre las perspectivas teóricas en circulación (Argentina, 1958–1968)',
};
assert.equal(allCatalog.length, 18, 'Las dieciocho obras de apertura siguen disponibles.');
for (const entry of allCatalog) {
  assert.ok(entry.description?.trim(), `${entry.id}: la portada del carrusel debe incluir una sinopsis.`);
}
assert.equal(allCatalog.filter((entry) => entry.cardContinuation !== undefined).length, 18,
  'La selección editorial define explícitamente la continuación de cada miniatura.');
assert.equal(allCatalog.filter((entry) => entry.cardContinuation).length, 17,
  'Solo Torre–Pastoriza tiene título completo dentro de la miniatura.');
for (const [id, continuation] of Object.entries(expectedCardContinuations)) {
  assert.equal(allCatalog.find((entry) => entry.id === id)?.cardContinuation, continuation,
    `Mantener la continuación bibliográfica editorial aprobada de ${id}.`);
}

const heroSection = libraryHome.slice(libraryHome.indexOf('function Hero({ saved, toggle })'), libraryHome.indexOf('export function ProjectFooter()'));
const heroTitleSource = libraryHome.slice(libraryHome.indexOf('const heroTitleLead'), libraryHome.indexOf('function Hero({'));
assert.match(heroTitleSource, /const title = entry\.title;/, 'El carrusel usa el título bibliográfico completo.');
assert.match(heroTitleSource, /title\.slice\(0, split\)/);
assert.match(heroTitleSource, /title\.slice\(split\)/);
assert.match(heroSection, /<HeroTitle entry=\{entry\} \/>/);
const almadaCover = allCatalog.find(({ id }) => id === 'almada-privilegiados');
assert.equal(almadaCover.heroArtwork, 'https://upload.wikimedia.org/wikipedia/commons/6/6f/Argentina_-_Eva_Per%C3%B3n_en_Campeonato_de_f%C3%BAtbol_infantil.jpg');
assert.equal(almadaCover.artwork, almadaCover.heroArtwork, 'Almada: misma foto original en carrusel y miniatura.');

assert.equal(new Set(catalog.map((entry) => entry.id)).size, catalog.length, 'Los identificadores deben ser únicos.');
assert.ok(orbuch && pineau, 'Las dos obras deben estar identificadas en el catálogo.');
assert.equal(citationAsPlainText(orbuch), expectedOrbuchCitation, 'La referencia APA de Orbuch no debe alterarse.');
assert.equal(citationAsPlainText(pineau), expectedPineauCitation, 'La referencia APA de Pineau no debe alterarse.');
assert.equal(alphabeticGroup(orbuch), 'O');
assert.equal(alphabeticGroup(pineau), 'P');
assert.equal(normalizeForSearch('Renovación – COOPTACIÓN'), 'renovacion cooptacion');
assert.deepEqual(sortCatalog(catalog).map((entry) => entry.id), ['aisenstein-tabla-rasa', 'hobsbawm-historia-siglo-xx', 'orbuch-educar-al-cuerpo', 'pineau-fresco-noble']);

for (const query of [
  'Pineau',
  'reforma',
  'Pineau reforma',
  'renovacion',
  'COOPTACIÓN',
  'Pine refor',
  'provincia buenos aires',
]) {
  assert.equal(matchesCatalogEntry(pineau, query), true, `La búsqueda debe encontrar la obra con “${query}”.`);
  assert.deepEqual(filterCatalog(catalog, query).map((entry) => entry.id), ['pineau-fresco-noble']);
}

assert.deepEqual(
  filterCatalog(catalog, 'pablo').map((entry) => entry.id),
  ['orbuch-educar-al-cuerpo', 'pineau-fresco-noble'],
  'La búsqueda por un nombre compartido debe devolver ambas obras en orden bibliográfico.',
);

for (const query of [
  'Orbuch',
  'ivan',
  'educar cuerpo',
  'nueva argentina peron',
  'Orbu aula',
]) {
  assert.equal(matchesCatalogEntry(orbuch, query), true, `La búsqueda debe encontrar Orbuch con “${query}”.`);
  assert.deepEqual(filterCatalog(catalog, query).map((entry) => entry.id), ['orbuch-educar-al-cuerpo']);
}

assert.equal(filterCatalog(catalog, 'Sarmiento civilización').length, 0, 'Una búsqueda ajena no debe devolver resultados.');
assert.deepEqual(filterCatalog(catalog, '').map((entry) => entry.id), ['aisenstein-tabla-rasa', 'hobsbawm-historia-siglo-xx', 'orbuch-educar-al-cuerpo', 'pineau-fresco-noble'], 'Sin consulta se conserva el catálogo ordenado.');

const mockEntries = [
  { ...pineau, id: 'z', sortAuthor: 'Zeta, Ana', title: 'B' },
  { ...pineau, id: 'a2', sortAuthor: 'Álvarez, Ana', title: 'Z' },
  { ...pineau, id: 'a1', sortAuthor: 'Alvarez, Ana', title: 'A' },
];
assert.deepEqual(sortCatalog(mockEntries).map((entry) => entry.id), ['a1', 'a2', 'z']);

assert.equal(resolveSitePath(pineau.path, '/'), '/textos/pineau-fresco-noble/');
assert.equal(resolveSitePath(orbuch.path, '/'), '/textos/orbuch-educar-al-cuerpo/');
assert.equal(
  resolveSitePath(pineau.path, '/audiolibros-historia-educacion-fisica/'),
  '/audiolibros-historia-educacion-fisica/textos/pineau-fresco-noble/',
);
assert.equal(
  resolveSitePath(pineau.thumbnail.src, '/audiolibros-historia-educacion-fisica'),
  '/audiolibros-historia-educacion-fisica/assets/pablo-pineau.webp',
);
assert.equal(
  resolveSitePath(orbuch.path, '/audiolibros-historia-educacion-fisica/'),
  '/audiolibros-historia-educacion-fisica/textos/orbuch-educar-al-cuerpo/',
);

assert.notEqual(orbuchReaderConfig.storage.notesKey, pineauReaderConfig.storage.notesKey, 'Las notas deben tener espacios locales independientes.');
assert.notEqual(orbuchReaderConfig.storage.stateKey, pineauReaderConfig.storage.stateKey, 'El progreso debe tener espacios locales independientes.');
assert.equal(orbuchReaderConfig.sync.status, 'ready');
assert.equal(pineauReaderConfig.sync.status, 'ready');
assert.equal(orbuchReadingDocument.duration, 1673.900408);
assert.equal(orbuchReadingDocument.sections.length, 4);
const orbuchSentences = orbuchReadingDocument.sections.flatMap((section) => section.paragraphs.flatMap((paragraph) => paragraph.sentences));
assert.ok(orbuchSentences.length > 100, 'El texto accesible de Orbuch debe conservar segmentación suficiente para anotar.');
assert.ok(orbuchSentences.every((sentence) => Number.isFinite(sentence.start) && Number.isFinite(sentence.end)), 'Todas las oraciones de Orbuch deben usar tiempos del SRT validado.');
assert.ok(orbuchReadingDocument.frontMatter.every((sentence) => Number.isFinite(sentence.start) && Number.isFinite(sentence.end)));
assert.ok(orbuchReadingDocument.sections.every((section) => Number.isFinite(section.headingSentence?.start) && Number.isFinite(section.headingSentence?.end)));
assert.equal(orbuchReadingDocument.syncMetadata.status, 'source-srt-validated');
assert.equal(orbuchReadingDocument.syncMetadata.units, 154);

await Promise.all([
  access(new URL('../textos/orbuch-educar-al-cuerpo/index.html', import.meta.url)),
  access(new URL('../textos/pineau-fresco-noble/index.html', import.meta.url)),
]);

// New catalog entries have stable physical routes; their availability is explicit.
assert.deepEqual(new Set(allCatalog.map(({ id }) => id)), new Set([
  'hobsbawm-historia-siglo-xx', 'aisenstein-tabla-rasa',
  'marcaida-scaltritti-estado-nacional', 'soares-corrientes-gimnasticas',
  'lionetti-escuela-republicana', 'scharagrodsky-constitucion-ef',
  'pineau-fresco-noble', 'feiguin-aisenstein-sujetos',
  'torre-pastoriza-bienestar', 'almada-privilegiados',
  'orbuch-educar-al-cuerpo', 'arata-marino-auroras-tempestades',
  'levoratti-gimnasia-1958-1968', 'pineau-reprimir-discriminar',
  'melano-militares-juramentados', 'thwaites-rey-democracia-argentina',
  'levoratti-debates-ef', 'galak-del-dicho-al-hecho',
]));
assert.equal(allCatalog.find(({ id }) => id === 'lionetti-escuela-republicana').programGroup, 'unidad-2');
assert.deepEqual(filterCatalog(allCatalog, 'Levoratti').map(({ id }) => id), [
  'levoratti-gimnasia-1958-1968', 'levoratti-debates-ef',
]);
const [melano] = filterCatalog(allCatalog, 'militares al gobierno');
assert.equal(melano.path, 'textos/melano-militares-juramentados/');
assert.equal(melano.heroArtwork, 'assets/melano/resolucion-543-carrusel.webp');
assert.equal(melano.artwork, 'assets/melano/inef-general-belgrano-portada.jpg');
await access(new URL('../public/' + melano.heroArtwork, import.meta.url));
await access(new URL('../public/' + melano.artwork, import.meta.url));
const melanoAisenstein = workRegistry.find(({ id }) => id === 'melano-aisenstein-ultima-dictadura');
assert.ok(!allCatalog.includes(melanoAisenstein));
assert.match(melanoAisenstein.publicationUrl, /^https:\/\/www\.fahrenhouse\.com\//);
assert.equal(melanoAisenstein.relatedWorkId, melano.id);
await access(new URL('../' + melanoAisenstein.path + 'index.html', import.meta.url));

assert.equal(new Set(allCatalog.map((entry) => entry.id)).size, allCatalog.length);
for (const entry of allCatalog) {
  assert.ok(programGroups.some((group) => group.id === entry.programGroup));
  assert.ok(citationAsPlainText(entry).length > 30);
  assert.ok(['available', 'review', 'text', 'preparation'].includes(entry.status));
  await access(new URL(`../${entry.path}index.html`, import.meta.url));
  if (entry.status === 'preparation') {
    assert.equal(entry.duration, undefined, 'No inventar duración para audios pendientes.');
    assert.equal(entry.stateKey, undefined, 'Una ficha sin audio no puede mostrar progreso.');
  }
}

const arataMarino = allCatalog.find((entry) => entry.id === 'arata-marino-auroras-tempestades');
assert.ok(arataMarino, 'Arata y Mariño deben figurar en el catálogo.');
assert.equal(arataMarino.editorialLanding, undefined);
assert.equal(arataMarino.status, 'available', 'Arata y Mariño debe ofrecer lector canónico con audio.');
assert.equal(arataMarino.duration, 3612.447347, 'Usar la duración del MP3 original.');
assert.equal(arataMarino.stateKey, 'arata-marino-audio-state-v1');
assert.equal(canReadAndListen(arataMarino), true);
assert.match(arataMarino.reference, /Novedades Educativas/);
const marcaida = allCatalog.find((entry) => entry.id === 'marcaida-scaltritti-estado-nacional');
assert.ok(marcaida);
assert.equal(marcaida.heroArtwork, 'https://upload.wikimedia.org/wikipedia/commons/9/9f/Aduana_Taylor_y_muelle_de_cargas_visto_desde_el_r%C3%ADo.jpg');
assert.equal(marcaida.heroCaption, 'Aduana de Taylor (inaugurada en 1857). El poder porteño en la disputa por el Estado.');

const agreedCaptions = {
  'pineau-reprimir-discriminar': 'Quema de libros en Sarandí. El oscurantismo a plena luz del día.',
  'scharagrodsky-constitucion-ef': 'Clase abierta del Sistema Argentino de Educación Física (SAEF) en el Instituto Nacional Superior de Educación Física (circa 1920).',
  'aisenstein-tabla-rasa': 'Higia, diosa griega de la salud y la higiene. Un símbolo persistente del imaginario corporal moderno.',
  'orbuch-educar-al-cuerpo': 'Composición editorial. Aula y oficina: dos escenarios de educación del cuerpo.',
  'pineau-fresco-noble': 'El expresionismo pampeano de Salamone. Estética del Estado bonaerense durante el gobierno de Manuel Fresco.',
  'hobsbawm-historia-siglo-xx': 'Memorias del SXX. Composición editorial.',
  'lionetti-escuela-republicana': 'Escuela de niñas (1889). Educar para la República, en una ciudadanía todavía desigual.',
  'marcaida-scaltritti-estado-nacional': 'Aduana de Taylor (inaugurada en 1857). El poder porteño en la disputa por el Estado.',
  'soares-corrientes-gimnasticas': 'Gimnasia sueca en Estocolmo. La ciencia del siglo XIX se hace gimnasia.',
  'galak-del-dicho-al-hecho': 'Enrique Romero Brest. La voz autorizada del campo de la Educación Física en sus inicios.',
  'feiguin-aisenstein-sujetos': 'Izado de bandera en el INEF General Belgrano. Formar líderes y salvar a los jóvenes.',
  'torre-pastoriza-bienestar': 'Niños en Chapadmalal, hacia 1950. Representación gráfica de la democratización del bienestar.',
  'almada-privilegiados': 'Eva Perón da el puntapié inicial en un campeonato infantil de fútbol, 1948. El acceso al deporte como ampliación de ciudadanía.',
  'arata-marino-auroras-tempestades': 'Movilización en defensa de la enseñanza laica. «Planes de estudio democráticos, laicos, racionales y científicos».',
  'levoratti-gimnasia-1958-1968': 'Práctica gimnástica de alumnas de la UNT. Otras maneras de experimentar y enseñar el movimiento.',
  'levoratti-debates-ef': '«Vóley sábana» en los años noventa. Juegos modificados y nuevas formas de enseñar Educación Física.',
  'melano-militares-juramentados': 'Reapertura del INEF Gral. Belgrano. Volver al hogar, volver al espíritu.',
  'thwaites-rey-democracia-argentina': 'Buenos Aires, 2001: Estallido del modelo neoliberal.',
};
assert.equal(Object.keys(agreedCaptions).length, 18, 'Las dieciocho portadas tienen epígrafe.');
assert.equal(allCatalog.filter((entry) => entry.heroCaption).length, 18, 'Las dieciocho obras de apertura reciben epígrafe.');
for (const [id, caption] of Object.entries(agreedCaptions)) {
  assert.equal(allCatalog.find((entry) => entry.id === id)?.heroCaption, caption,
    `Mantener el epígrafe editorial aprobado de ${id}.`);
}
const coverSourceById = {
  'feiguin-aisenstein-sujetos': 'assets/feiguin-aisenstein/formacion-inef-carrusel.webp',
  'marcaida-scaltritti-estado-nacional': 'https://upload.wikimedia.org/wikipedia/commons/9/9f/Aduana_Taylor_y_muelle_de_cargas_visto_desde_el_r%C3%ADo.jpg',
  'scharagrodsky-constitucion-ef': 'assets/scharagrodsky-ronda-carrusel.webp',
  'soares-corrientes-gimnasticas': 'assets/soares/gimnasia-sueca-carrusel.webp',
  'arata-marino-auroras-tempestades': 'https://upload.wikimedia.org/wikipedia/commons/c/ce/Laica_o_Libre_1959.jpg',
  'levoratti-gimnasia-1958-1968': 'https://www.facdef.unt.edu.ar/images/img020.jpg',
  'levoratti-debates-ef': 'assets/levoratti-debates-ef/volley-sabana-mubahdef.jpg',
  'almada-privilegiados': 'https://upload.wikimedia.org/wikipedia/commons/6/6f/Argentina_-_Eva_Per%C3%B3n_en_Campeonato_de_f%C3%BAtbol_infantil.jpg',
};
for (const [id, photo] of Object.entries(coverSourceById)) {
  const entry = allCatalog.find((work) => work.id === id);
  assert.equal(entry?.artwork, photo, `${id}: conservar fotografía de archivo en la tarjeta.`);
  assert.equal(entry?.heroArtwork, photo, `${id}: conservar la misma fotografía en el carrusel.`);
}
await access(new URL('../public/assets/levoratti-debates-ef/volley-sabana-mubahdef.jpg', import.meta.url));
assert.match(libraryHome, /cover--\$\{entry\.id\}/, 'El componente Cover ofrece encuadre específico por obra.');

assert.match(heroSection, /entry\.heroCaption.*hero-image-caption/, 'El epígrafe se muestra solo en la diapositiva que lo define.');
assert.match(heroSection, /hero-image-caption--photo/, 'El epígrafe se ubica al pie de la fotografía en escritorio.');
assert.match(heroSection, /hero-image-caption--inline/, 'Mantener alternativa legible en celular y ventanas estrechas.');
assert.match(heroSection, /https\?:/, 'El carrusel acepta fotografías remotas sin anteponer BASE_URL.');
assert.equal(marcaida.status, 'review');
assert.equal(marcaida.duration, 1878.909388);
assert.equal(marcaida.historicalPeriod, '1852–1880');
assert.equal(marcaida.stateKey, 'marcaida-scaltritti-reader-state-v2');
assert.deepEqual(programGroups.map(({ id }) => id), [
  'unidad-1', 'unidad-2', 'unidad-3', 'unidad-4', 'unidad-5', 'complementaria',
]);
assert.deepEqual(programGroups.map(({ id }) => allCatalog.filter((entry) => entry.programGroup === id).length), [1, 3, 2, 2, 2, 8]);
assert.equal(marcaida.programGroup, 'unidad-2');
assert.equal(pineau.programGroup, 'unidad-4');
assert.equal(orbuch.programGroup, 'complementaria');
assert.equal(aisenstein.programGroup, 'complementaria');
assert.ok(sortCatalog(allCatalog).findIndex((entry) => entry.id === 'thwaites-rey-democracia-argentina') >
  sortCatalog(allCatalog).findIndex((entry) => entry.id === 'tedesco-educacion-sociedad'));
assert.equal(canReadAndListen(marcaida), true, 'La edición en revisión tiene texto, audio y anotaciones.');
assert.equal(matchesAvailability(marcaida, 'available'), true, 'Aparecer en filtro Leer y escuchar.');
assert.equal(matchesAvailability(marcaida, 'review'), true, 'Aparecer en filtro Edición en revisión.');
assert.equal(matchesAvailability(marcaida, 'preparation'), false, 'Nunca aparecer como ficha sin materiales.');
assert.equal(matchesAvailability(orbuch, 'review'), false);
assert.equal(matchesAvailability(orbuch, 'available'), true);
assert.equal(filterCatalog(allCatalog, 'Braudel').length, 0);
assert.equal(matchesAvailability(workRegistry.find((entry) => entry.id === 'braudel-historia-duraciones'), 'preparation'), true);
const soares = allCatalog.find((entry) => entry.id === 'soares-corrientes-gimnasticas');
assert.ok(soares);
assert.equal(soares.status, 'available', 'Soares figura como Leer + escuchar, con el lector publicado.');
assert.equal(soares.readingDetail, 'Seguimiento aproximado por párrafos', 'El catálogo informa el grado real de sincronización.');
assert.equal(matchesAvailability(soares, 'review'), false, 'Soares ya no aparece bajo Edición en revisión.');
assert.equal(canReadAndListen(soares), true, 'Soares figura entre los lectores con texto y audiolibro.');
const torrePastoriza = allCatalog.find((entry) => entry.id === 'torre-pastoriza-bienestar');
assert.ok(torrePastoriza);
assert.equal(canReadAndListen(torrePastoriza), true);
assert.equal(allCatalog.filter(canReadAndListen).length, 13, 'Trece recorridos del catálogo tienen estado audiovisual validado.');
assert.match(libraryHome, /const readable = catalog\.filter/, 'La biblioteca obtiene el progreso de los recorridos existentes.');
assert.match(libraryHome, /matchesAvailability\(entry, status\)/, 'Los filtros distinguen capacidades de estado editorial.');
assert.match(heroSection, /const entry = catalog\[index\]/, 'El carrusel recorre toda la selección de apertura.');
assert.match(heroSection, /catalog\.map\(\(item, i\) => <button/, 'Cada ficha tiene un selector de portada.');
assert.match(heroSection, /item\.heroArtwork \?\? item\.artwork/, 'El carrusel admite una imagen distinta de la tarjeta.');
const thwaites = allCatalog.find(({ id }) => id === 'thwaites-rey-democracia-argentina');
assert.equal(thwaites.heroArtwork, 'assets/thwaites-rey/buenos-aires-2001.jpg');
assert.equal(thwaites.artwork, thwaites.heroArtwork, 'Thwaites Rey: misma fotografía en carrusel y miniatura.');
await access(new URL('../public/' + thwaites.heroArtwork, import.meta.url));
const feiguinResults = filterCatalog(allCatalog, 'FEIGUÍN');
assert.deepEqual(feiguinResults.map(({ id }) => id), ['feiguin-aisenstein-sujetos']);
assert.equal(canReadAndListen(feiguinResults[0]), true);
assert.equal(filterCatalog(allCatalog, 'galak dicho')[0].id, 'galak-del-dicho-al-hecho');
assert.equal(filterCatalog(allCatalog, 'zzzinexistente').length, 0);

const { LIST_KEY, readList, saveList, readProgress } = await import('../src/biblioteca/libraryState.js');
const values = new Map();
const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
const ids = allCatalog.map((entry) => entry.id);
assert.deepEqual(readList(storage, ids), []);
assert.ok(saveList(storage, [pineau.id, orbuch.id]));
assert.deepEqual(readList(storage, ids), [pineau.id, orbuch.id]);
values.set(LIST_KEY, JSON.stringify([pineau.id, pineau.id, 'unknown']));
assert.deepEqual(readList(storage, ids), [pineau.id]);
values.set(LIST_KEY, 'broken-json');
assert.deepEqual(readList(storage, ids), []);
assert.equal(readProgress(storage, pineau), 0);
values.set(pineau.stateKey, JSON.stringify({ currentTime: 60 }));
assert.equal(readProgress(storage, pineau), 60);
values.set(pineau.stateKey, JSON.stringify({ currentTime: -20 }));
assert.equal(readProgress(storage, pineau), 0);
values.set(pineau.stateKey, JSON.stringify({ currentTime: 999999 }));
assert.equal(readProgress(storage, pineau), pineau.duration);
values.set(pineau.stateKey, JSON.stringify({ currentTime: '60' }));
assert.equal(readProgress(storage, pineau), 0);
const blocked = { getItem() { throw new Error('Blocked'); }, setItem() { throw new Error('Blocked'); } };
assert.deepEqual(readList(blocked, ids), []);
assert.equal(saveList(blocked, ids), false);
assert.equal(readProgress(blocked, pineau), 0);
console.log('Biblioteca: 18 fichas de apertura, 13 recorridos con estado audiovisual validado, búsqueda, APA, rutas, lista y progreso verificados.');


// Portada de la biblioteca = una pantalla útil bajo el encabezado real.
// Inicio muestra el catálogo completo debajo de las lecturas en curso.
const librarySource = await readFile(new URL('../src/biblioteca/LibraryHome.jsx', import.meta.url), 'utf8');
const libraryCss = await readFile(new URL('../src/biblioteca/library.css', import.meta.url), 'utf8');
assert.match(libraryCss, /\.library-page \.hero-image-caption/, 'El epígrafe tiene un estilo propio y legible.');
assert.match(libraryCss, /\.hero-image-caption--photo\s*\{\s*position:absolute;/, 'El epígrafe de escritorio es independiente del bloque del título.');
assert.match(libraryCss, /bottom:clamp\(70px,10cqh,100px\)/, 'El epígrafe deja espacio para la paginación inferior.');
assert.match(libraryCss, /@media\(max-width:1100px\), \(max-height:620px\)/, 'La variante adaptable evita superposiciones en pantallas estrechas o bajas.');
assert.match(librarySource, /const headerRef = useRef\(null\)/, 'Medir el encabezado de la biblioteca sin presumir una altura fija.');
assert.match(librarySource, /observer\.observe\(header\)/, 'Responder a cambios de altura del encabezado en tablet y móvil.');
assert.match(librarySource, /--library-header-height/, 'Compartir la altura efectiva con la portada.');
assert.match(libraryCss, /\.library-page \.hero\s*\{\s*height:calc\(100svh - var\(--library-header-height, 88px\)\);/, 'La altura de la portada es independiente de la diapositiva.');
assert.match(libraryCss, /grid-template-rows:minmax\(0,1fr\) auto/, 'Reservar una fila para los controles aunque el título sea largo.');
assert.match(libraryCss, /\.library-page \.hero-content\s*\{\s*overflow:auto;/, 'Mantener legible el contenido con ventanas bajas o texto ampliado.');
assert.doesNotMatch(librarySource, /<section className="collections"/, 'Eliminar la fila de seis tarjetas temáticas del inicio.');
assert.doesNotMatch(librarySource, /id="colecciones"/, 'No conservar un ancla a la fila eliminada.');
assert.match(librarySource, /href="#catalogo">Descubrí la biblioteca/, 'El CTA de descubrimiento debe dirigirse al catálogo.');
assert.match(librarySource, /className="library-shell catalog-area" id="catalogo"/, 'El catálogo continúa disponible tras Inicio.');
assert.match(librarySource, /<select value=\{order\}/, 'Permitir alternar entre apellido y unidad.');
assert.match(librarySource, /title="Seguí donde dejaste"[\s\S]*?id="results-title"[\s\S]*?'Todo el catálogo'/, 'El catálogo completo sigue a las lecturas en curso.');
assert.doesNotMatch(librarySource, /Lecturas disponibles|Todos los períodos|collections\.map/, 'Retirar las estanterías temáticas del catálogo.');



// Destacados: rotación continua con pausa explícita y movimiento reducido.
assert.match(librarySource, /const HERO_ROTATION_MS = 10_000;/, 'Cada portada debe permanecer visible 10 segundos.');
assert.match(librarySource, /const HERO_CROSSFADE_MS = 700;/, 'El fundido de contenido debe durar 0,7 segundos.');
assert.match(librarySource, /window\.setTimeout\([\s\S]*?HERO_ROTATION_MS/, 'El avance temporizado debe ser cancelable y reiniciarse al cambiar de portada.');
assert.match(librarySource, /window\.clearTimeout\(timer\)/, 'La temporización debe limpiarse en desmontaje, pausa y cambio.');
assert.doesNotMatch(heroSection, /onMouseEnter|onMouseLeave|onFocusCapture|visibilitychange|IntersectionObserver/, 'El puntero, el foco y la visibilidad no deben pausar la rotación.');
assert.match(heroSection, /const rotating = catalog\.length > 1 && !pausedByUser && !reducedMotion;/, 'La rotación depende de la pausa explícita y de la preferencia de movimiento reducido.');
assert.match(heroSection, /onClick=\{\(\) => setPausedByUser\(\(value\) => !value\)\}/, 'El botón de reproducción alterna la pausa explícita.');
assert.match(heroSection, /className="hero-author">\{entry\.author\.toLocaleUpperCase\('es'\)\}<\/p>/, 'La autoría se muestra solo con el nombre del catálogo.');
assert.doesNotMatch(heroSection, /HISTORIA DE LA EDUCACIÓN FÍSICA|UNA LECTURA CON/, 'La portada omite los rótulos redundantes.');
assert.match(librarySource, /prefers-reduced-motion: reduce/, 'No activar rotación si el navegador pide movimiento reducido.');
assert.match(librarySource, /disabled=\{reducedMotion\}/, 'No forzar autoplay con movimiento reducido.');
assert.match(librarySource, /aria-roledescription="carrusel"/, 'Identificar el componente para tecnologías de asistencia.');
assert.match(librarySource, /aria-live=\{rotating \? 'off' : 'polite'\}/, 'Evitar anuncios espontáneos durante autoplay.');
assert.match(librarySource, /aria-label=\{reducedMotion \? [\s\S]*?'Reanudar rotación automática' : 'Pausar rotación automática'\}/, 'La pausa debe ser un control accesible y reversible.');
assert.match(heroSection, /onClick=\{\(\) => setIndex\(i\)\}/, 'La selección manual cambia de portada sin modificar la pausa.');
assert.match(heroSection, /className="hero-images"[^>]*>[\s\S]*?catalog\.map/, 'Las portadas comparten una capa independiente.');
assert.match(libraryCss, /\.hero-images\s*\{[^}]*isolation:isolate/, 'El fundido se aísla del fondo y del texto.');
assert.match(libraryCss, /\.hero-images \.hero-art\s*\{[^}]*mix-blend-mode:plus-lighter;[^}]*transition:opacity 1200ms ease-in-out;/, 'Las fotos se funden en 1,2 s sin oscurecerse a mitad del cambio.');
assert.match(libraryCss, /animation:hero-content-fade var\(--hero-fade-duration,700ms\)/, 'Los textos deben acompañar el fundido.');
assert.match(libraryCss, /@media\(prefers-reduced-motion:reduce\)/, 'Debe existir variante sin animaciones.');
assert.match(libraryCss, /\.library-page \.hero-pagination \.hero-rotation-toggle\s*\{[\s\S]*?width:44px;/, 'La pausa debe tener un objetivo táctil visible.');

// Nueva modalidad legítima de lectura sin audiolibro: no se confunde con «Leer + escuchar».
const lionetti = allCatalog.find(entry => entry.id === 'lionetti-escuela-republicana');
assert.equal(lionetti.artwork, 'https://pbs.twimg.com/media/F0hQOq4X0AALbUU.jpg');
assert.equal(lionetti.heroArtwork, lionetti.artwork, 'La misma fotografía histórica se muestra en carrusel y tarjeta.');
assert.match(lionetti.heroCaption, /Escuela de niñas \(1889\).*República/, 'Conservar la identificación e interpretación histórica.');
assert.match(libraryHome, /const artworkSrc = \/\^https\?:/, 'La miniatura reconoce imágenes remotas sin anteponer BASE_URL.');
assert.equal(lionetti.status, 'text');
assert.equal(canReadAndListen(lionetti), false);
assert.equal(matchesAvailability(lionetti, 'text'), true);
assert.equal(matchesAvailability(lionetti, 'available'), false);
await access(new URL('../src/shared/TextOnlyReader.jsx', import.meta.url));
await access(new URL('../public/assets/lionetti/texto-academico.txt', import.meta.url));
