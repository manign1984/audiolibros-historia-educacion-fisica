const PREFIX = '/@tec-course/';
const ENTRY = /(<script\b[^>]*\bsrc=")(\/src\/[a-z0-9_./-]+\.(?:jsx?|tsx?))(")/gi;

export default function courseGate() {
  let enabled;
  return {
    name: 'tec-course-access',
    configResolved({ env }) {
      const url = env.VITE_TEC_COURSE_URL;
      enabled = Boolean(url);
      if (enabled && !/^https:\/\/script\.google\.com\/macros\/s\/[a-z0-9_-]+\/exec$/i.test(url)) {
        throw new Error('Configurá la URL de la aplicación web de Apps Script, terminada en /exec.');
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!enabled) return html;
        return html.replace(ENTRY, (_, start, entry, end) => `${start}${PREFIX}${entry.slice(1)}${end}`);
      },
    },
    resolveId(id) {
      if (id.startsWith(PREFIX)) return `\0${id}`;
    },
    load(id) {
      if (!id.startsWith(`\0${PREFIX}`)) return;
      const entry = `/${id.slice(PREFIX.length + 1)}`;
      if (!/^\/src\/[a-z0-9_./-]+\.(?:jsx?|tsx?)$/i.test(entry) || entry.split('/').includes('..')) return;
      return `import { startCourse } from '/src/course/access.mjs';
        startCourse().then(() => import(${JSON.stringify(entry)})).catch(() => {
          const message = document.createElement('p');
          message.setAttribute('role', 'alert');
          message.textContent = 'No se pudo abrir la biblioteca. Volvé a cargar la página para reintentar.';
          document.body.prepend(message);
        });`;
    },
  };
}
