const PREFIX = '/@tec-course/';
const ENTRY = /(<script\b[^>]*\bsrc=")(\/src\/[a-z0-9_./-]+\.(?:jsx?|tsx?))(")/gi;

export default function courseGate() {
  let enabled;
  return {
    name: 'tec-course-access',
    configResolved({ env }) {
      const { VITE_TEC_COURSE_URL: url, VITE_TEC_COURSE_KEY: key, VITE_TEC_COURSE_PRIVACY_URL: privacy } = env;
      enabled = Boolean(url || key || privacy);
      if (enabled && (!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(url) ||
        !/^sb_publishable_[a-z0-9_-]+$/i.test(key) || !/^https:\/\/[^\s]+$/i.test(privacy))) {
        throw new Error('Configur� la URL HTTPS de Supabase, la clave p�blica sb_publishable_ y el aviso de datos HTTPS.');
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
          message.textContent = 'No se pudo abrir la biblioteca. Volv� a cargar la p�gina para reintentar.';
          document.body.prepend(message);
        });`;
    },
  };
}
