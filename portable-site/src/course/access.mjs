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

function accessPanel(external, enrolled, publicUrl) {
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
      <form class="course-access__form">
        ${external ? externalProfileFields : ''}
        <label for="course-email">${enrolled ? 'Correo registrado en la cursada' : 'Tu correo electrónico'}</label>
        <input id="course-email" type="email" autocomplete="email" required>
        ${external ? '<label class="course-access__consent"><input name="consent" type="checkbox" required> Autorizo el uso de los datos de mi perfil y de mis registros de actividad para evaluar el proyecto.</label>' : ''}
        <label id="course-code-label" for="course-code" hidden>Código de acceso</label>
        <input id="course-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" hidden>
        <button type="submit">Enviar código</button>
        <button type="button" class="course-access__reset" hidden>Usar otro correo o pedir otro código</button>
        <p role="status" aria-live="polite"></p>
      </form>
      <a data-public>Explorar sin cuenta</a>
    </section>`;
  panel.querySelector('[data-privacy]').href = import.meta.env.VITE_TEC_COURSE_PRIVACY_URL;
  panel.querySelector('[data-public]').href = publicUrl.href;
  document.body.prepend(panel);
  return panel;
}

const externalProfileFields = `
  <fieldset class="course-access__profile">
    <legend>Datos para colaborar</legend>
    <p>El nombre, el apellido y el correo se usan para crear tu cuenta. Los demás datos son opcionales y ayudan a conocer quiénes usan la biblioteca.</p>
    <label>Nombre <input name="first_name" autocomplete="given-name" maxlength="100" required></label>
    <label>Apellido <input name="last_name" autocomplete="family-name" maxlength="100" required></label>
    <label>Edad en años <input name="age" type="number" inputmode="numeric" min="0" max="125" step="1"></label>
    <label>Sexo
      <select name="sex">
        <option value="">Elegir (opcional)</option>
        <option value="female">Femenino</option>
        <option value="male">Masculino</option>
        <option value="intersex">Intersexual</option>
        <option value="other">Otra respuesta</option>
        <option value="prefer_not">Prefiero no responder</option>
      </select>
    </label>
    <label>Identidad de género
      <select name="gender">
        <option value="">Elegir (opcional)</option>
        <option value="woman">Mujer</option>
        <option value="man">Varón</option>
        <option value="nonbinary">No binaria</option>
        <option value="other">Otra identidad</option>
        <option value="prefer_not">Prefiero no responder</option>
      </select>
    </label>
    <label>¿Dónde estudiás? <input name="study_institution" maxlength="160"></label>
    <label>¿Qué estudiás? <input name="study_program" maxlength="160"></label>
    <label>¿Cuál es el motivo principal de tu visita?
      <select name="visit_purpose">
        <option value="">Elegir (opcional)</option>
        <option value="study">Estudio</option>
        <option value="teaching">Docencia</option>
        <option value="research">Investigación</option>
        <option value="personal">Interés personal</option>
        <option value="other">Otro motivo</option>
        <option value="prefer_not">Prefiero no responder</option>
      </select>
    </label>
  </fieldset>`;

function registrationProfile(form) {
  const fields = new FormData(form);
  const profile = {};
  for (const name of ['first_name', 'last_name', 'age', 'sex', 'gender', 'study_institution', 'study_program', 'visit_purpose']) {
    const value = fields.get(name)?.trim();
    if (value) profile[name] = name === 'age' ? Number(value) : value;
  }
  return { profile, consent: fields.has('consent') };
}

export async function startCourse() {
  const publicUrl = new URL(location.href);
  const mode = publicUrl.searchParams.get('acceso');
  const external = mode === 'colaborar';
  const enrolled = mode === 'cursada';
  const requested = external || enrolled || mode === 'ingresar';
  const audience = external ? 'external' : enrolled ? 'course' : undefined;
  publicUrl.searchParams.delete('acceso');
  const checkRoster = async () => request('rest/v1/rpc/tec_course_identity', { token: await authorize() });
  let identity;
  try {
    session = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    expiration = Number(sessionStorage.getItem(`${SESSION_KEY}:until`));
    if (session) identity = await checkRoster();
    if (audience && identity?.audience !== audience) {
      identity = undefined;
      clearSession();
    }
  } catch {
    try { clearSession(); } catch { /* La visita pública sigue disponible. */ }
  }
  if (!identity && !requested) return;

  const root = document.getElementById('root');
  let panel;
  let signedIn = false;
  if (!identity) {
    panel = accessPanel(external, enrolled, publicUrl);
    const form = panel.querySelector('form');
    const email = form.querySelector('#course-email');
    const code = form.querySelector('#course-code');
    const label = form.querySelector('#course-code-label');
    const status = form.querySelector('[role="status"]');
    const submit = form.querySelector('[type="submit"]');
    const reset = form.querySelector('[type="button"]');
    let verified = false;
    await new Promise(resolve => {
      reset.addEventListener('click', () => {
        if (verified) clearSession();
        verified = false;
        code.hidden = label.hidden = reset.hidden = true;
        code.required = email.readOnly = false;
        code.value = status.textContent = '';
        submit.textContent = 'Enviar código';
        email.focus();
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const registration = external ? registrationProfile(form) : undefined;
        if (external && (!registration.profile.first_name || !registration.profile.last_name)) {
          status.textContent = 'Completá tu nombre y apellido.';
          return;
        }
        submit.disabled = reset.disabled = true;
        const address = email.value.trim();
        try {
          if (code.hidden) {
            await request('auth/v1/otp', { body: { email: address, create_user: external } });
            code.hidden = label.hidden = reset.hidden = false;
            code.required = email.readOnly = true;
            submit.textContent = 'Ingresar';
            status.textContent = 'Ingresá el código que recibiste por correo.';
            code.focus();
          } else {
            if (!verified) {
              const tokens = await request('auth/v1/verify', { body: { email: address, token: code.value.trim(), type: 'email' } });
              expiration = Date.now() + 12 * 60 * 60 * 1000;
              sessionStorage.setItem(`${SESSION_KEY}:until`, String(expiration));
              saveSession(tokens);
              verified = true;
            }
            identity = external
              ? await request('rest/v1/rpc/tec_course_join_external', { token: await authorize(), body: registration })
              : await checkRoster();
            if (audience && identity?.audience !== audience) throw new Error('Modalidad incorrecta');
            signedIn = true;
            resolve();
          }
        } catch (error) {
          if (!code.hidden && (error.status === 401 || error.status === 403 || !external)) {
            clearSession();
            verified = false;
          }
          status.textContent = code.hidden ? 'No se pudo enviar el código. Revisá tu correo e intentá de nuevo.'
            : verified ? 'No se pudo guardar el perfil. Revisá los datos y volvé a intentar.'
            : 'No se pudo ingresar. Revisá el código y usá el acceso que corresponda a tu cuenta.';
        } finally {
          submit.disabled = reset.disabled = false;
        }
      });
    });
  }

  if (requested) history.replaceState(history.state, '', publicUrl);
  panel?.remove();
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
  let withdrawn = false;
  const stop = startTelemetry(identity.id, async events => {
    if (withdrawn) return;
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
  async function closeAccount() {
    close.disabled = true;
    root.inert = true;
    for (const audio of root.querySelectorAll('audio')) audio.pause();
    recordCourseEvent('sign_out');
    await stop();
    try { await request('auth/v1/logout?scope=local', { token: session?.access }); }
    catch { /* El cierre local también se completa sin conexión. */ }
    clearSession();
    location.reload();
  }
  close.addEventListener('click', closeAccount);
  if (identity.audience === 'external') {
    const leave = document.createElement('button');
    const status = document.createElement('span');
    leave.type = 'button';
    leave.textContent = 'Dejar de colaborar';
    status.setAttribute('role', 'status');
    accountBar.append(leave, status);
    leave.addEventListener('click', async () => {
      leave.disabled = close.disabled = true;
      try {
        await request('rest/v1/rpc/tec_course_leave_external', { token: await authorize() });
        withdrawn = true;
      } catch {
        status.textContent = 'No se pudo guardar el cambio. Podés volver a intentarlo o cerrar tu sesión.';
        leave.disabled = close.disabled = false;
        return;
      }
      await closeAccount();
    });
  }
}
