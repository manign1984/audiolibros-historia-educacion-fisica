import { recordCourseEvent, startTelemetry } from './telemetry.mjs';
import './access.css';

const SESSION_KEY = 'tec:course-session';
const endpoint = import.meta.env.VITE_TEC_COURSE_URL?.replace(/\/$/, '');
const apiKey = import.meta.env.VITE_TEC_COURSE_KEY;
let session;
let expiration;
let refreshing;

async function request(path, { body, token, keepalive = false } = {}) {
  const response = await fetch(`${endpoint}/${path}`, {
    method: 'POST',
    headers: { apikey: apiKey, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body ?? {}),
    keepalive,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw Object.assign(new Error('No se pudo completar la solicitud.'), { status: response.status });
  return response.status === 204 ? null : response.json();
}

function saveSession(tokens) {
  session = { access: tokens.access_token, refresh: tokens.refresh_token, expires: Date.now() + tokens.expires_in * 1000 };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

async function authorize() {
  if (!session || Date.now() >= expiration) throw Object.assign(new Error('Sesión vencida'), { status: 401 });
  if (session.expires - Date.now() > 30_000) return session.access;
  refreshing ??= request('auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh } })
    .then(saveSession).finally(() => { refreshing = undefined; });
  await refreshing;
  return session.access;
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(`${SESSION_KEY}:until`);
  session = undefined;
}

function accessPanel() {
  const panel = document.createElement('main');
  panel.className = 'course-access';
  panel.innerHTML = `
    <section class="course-access__card" aria-labelledby="course-welcome-title">
      <p class="course-access__brand">Biblioteca Digital +TEC UNAHUR</p>
      <h1 id="course-welcome-title">Te damos la bienvenida</h1>
      <p>Esta biblioteca forma parte de un proyecto de investigación de la Universidad Nacional de Hurlingham. Estudiamos cómo se usan la lectura, los audiolibros y las anotaciones para aprender Historia de la Educación Física.</p>
      <p>Tu experiencia al usar la biblioteca con tu cuenta puede ayudar a mejorar los materiales de estudio y aportar a la investigación en la universidad pública argentina.</p>
      <details>
        <summary>Cómo se usan mis datos</summary>
        <p>El registro de uso incluye el tiempo con la biblioteca abierta, el tiempo activo en pantalla, los clics, el uso de los audiolibros y las acciones del cuaderno. El texto de tus anotaciones queda en este navegador.</p>
        <p>La planilla de análisis identifica la actividad con un código de participante, sin incluir tu nombre ni tu correo.</p>
        <a data-privacy target="_blank" rel="noopener noreferrer">Leer el aviso sobre el uso de los datos</a>
      </details>
      <button type="button" data-enter aria-controls="course-access-form" aria-expanded="false">Ingresar a la biblioteca</button>
      <form id="course-access-form" class="course-access__form" hidden>
        <label for="course-email">Correo registrado en la cursada</label>
        <input id="course-email" type="email" autocomplete="email" required>
        <label id="course-code-label" for="course-code" hidden>Código de acceso</label>
        <input id="course-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" hidden>
        <button type="submit">Enviar código</button>
        <button type="button" class="course-access__reset" hidden>Usar otro correo o pedir otro código</button>
        <p role="status" aria-live="polite"></p>
      </form>
    </section>`;
  panel.querySelector('[data-privacy]').href = import.meta.env.VITE_TEC_COURSE_PRIVACY_URL;
  document.body.prepend(panel);
  return panel;
}

export async function startCourse() {
  const panel = accessPanel();
  const form = panel.querySelector('form');
  const enter = panel.querySelector('[data-enter]');
  const email = form.querySelector('#course-email');
  const code = form.querySelector('#course-code');
  const label = form.querySelector('#course-code-label');
  const status = form.querySelector('[role="status"]');
  const submit = form.querySelector('[type="submit"]');
  const reset = form.querySelector('[type="button"]');
  const root = document.getElementById('root');
  const checkRoster = async () => request('rest/v1/rpc/tec_course_identity', { token: await authorize() });

  enter.addEventListener('click', () => {
    const show = form.hidden;
    form.hidden = !show;
    enter.setAttribute('aria-expanded', String(show));
    if (show) (code.hidden ? email : code).focus();
  });

  let identity;
  let signedIn = false;
  submit.disabled = true;
  try {
    session = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    expiration = Number(sessionStorage.getItem(`${SESSION_KEY}:until`));
    if (session) identity = await checkRoster();
  } catch (error) {
    if ([401, 403].includes(error.status)) clearSession();
    status.textContent = 'No se pudo verificar la sesión. Podés volver a ingresar.';
  } finally {
    submit.disabled = false;
  }
  if (!identity) {
    await new Promise(resolve => {
      reset.addEventListener('click', () => {
        code.hidden = label.hidden = reset.hidden = true;
        code.required = email.readOnly = false;
        code.value = status.textContent = '';
        submit.textContent = 'Enviar código';
        email.focus();
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        submit.disabled = reset.disabled = true;
        const address = email.value.trim();
        try {
          if (code.hidden) {
            await request('auth/v1/otp', { body: { email: address, create_user: false } });
            code.hidden = label.hidden = reset.hidden = false;
            code.required = email.readOnly = true;
            submit.textContent = 'Ingresar';
            status.textContent = 'Ingresá el código que recibiste por correo.';
            code.focus();
          } else {
            const tokens = await request('auth/v1/verify', { body: { email: address, token: code.value.trim(), type: 'email' } });
            expiration = Date.now() + 12 * 60 * 60 * 1000;
            sessionStorage.setItem(`${SESSION_KEY}:until`, String(expiration));
            saveSession(tokens);
            identity = await checkRoster();
            signedIn = true;
            resolve();
          }
        } catch {
          if (!code.hidden) clearSession();
          status.textContent = code.hidden
            ? 'No se pudo enviar el código. Revisá el correo de la cursada e intentá de nuevo.'
            : 'No se pudo ingresar. Revisá el código y que tu cuenta esté habilitada para la cursada.';
        } finally {
          submit.disabled = reset.disabled = false;
        }
      });
    });
  }

  panel.remove();
  const accountBar = document.createElement('div');
  accountBar.className = 'course-account';
  accountBar.innerHTML = '<button type="button">Cerrar sesión</button>';
  root.before(accountBar);
  const close = accountBar.firstElementChild;
  window.addEventListener('pageshow', event => {
    if (!event.persisted || Number(sessionStorage.getItem(`${SESSION_KEY}:until`)) === expiration) return;
    root.hidden = true;
    root.inert = true;
    location.reload();
  });
  const stop = startTelemetry(identity, async events => {
    try {
      await request('rest/v1/rpc/tec_course_events', { token: await authorize(), body: { batch: events }, keepalive: true });
    } catch (error) {
      if ([401, 403].includes(error.status)) {
        clearSession();
        location.reload();
      }
      throw error;
    }
  });
  if (signedIn) recordCourseEvent('sign_in');
  close.addEventListener('click', async () => {
    close.disabled = true;
    root.inert = true;
    for (const audio of root.querySelectorAll('audio')) audio.pause();
    recordCourseEvent('sign_out');
    await stop();
    try { await request('auth/v1/logout?scope=local', { token: session?.access }); }
    catch { /* El cierre local también se completa sin conexión. */ }
    clearSession();
    location.reload();
  });
}
