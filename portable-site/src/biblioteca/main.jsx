import React from 'react';
import { flushSync } from 'react-dom';
import ReactDOM from 'react-dom/client';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-500.css';
import '@fontsource/manrope/latin-600.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/manrope/latin-800.css';
import '@fontsource/sora/latin-500.css';
import '@fontsource/sora/latin-600.css';
import '@fontsource/sora/latin-700.css';
import LibraryHome, { WorkPage } from './LibraryHome.jsx';
import AisensteinInicioPreview from '../aisenstein/InicioPreview.jsx';
import { workRegistry } from './catalog.js';
import './library.css';

const slug = window.location.pathname.replace(/\/index\.html$/, '/').split('/').filter(Boolean).at(-1);
const entry = workRegistry.find((item) => item.id === slug && item.status === 'preparation');
const root = ReactDOM.createRoot(document.getElementById('root'));
const render = () => root.render(
  <React.StrictMode>{entry?.id === 'aisenstein-tabla-rasa' ? <AisensteinInicioPreview /> : entry ? <WorkPage entry={entry} /> : <LibraryHome />}</React.StrictMode>,
);

// A history return needs the thumbnail in the first navigation snapshot.
if (window.navigation?.activation?.navigationType === 'traverse') flushSync(render);
else render();
