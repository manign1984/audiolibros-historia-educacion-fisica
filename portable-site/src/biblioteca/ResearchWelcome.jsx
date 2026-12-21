import { useEffect } from 'react';
import './research-welcome.css';

const SEEN_KEY = 'tec:research-welcome:seen:v2';

export default function ResearchWelcome({ dialogRef, enrollmentEnabled = false }) {
  useEffect(() => {
    const home = !window.location.hash && !new URLSearchParams(window.location.search).has('vista');
    const returning = window.navigation?.activation?.navigationType === 'traverse'
      || window.performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    if (!home || returning) return;
    try {
      if (window.sessionStorage.getItem(SEEN_KEY)) return;
    } catch { /* El cartel puede mostrarse sin almacenamiento. */ }
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, [dialogRef]);

  function rememberWelcome() {
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1');
    } catch { /* Cerrar el cartel no depende del almacenamiento. */ }
  }

  return (
    <dialog
      ref={dialogRef}
      className="research-welcome"
      id="research-welcome"
      aria-labelledby="research-welcome-title"
      onClose={rememberWelcome}
    >
      <p className="research-welcome__brand">Biblioteca Digital +TEC UNAHUR</p>
      <h2 id="research-welcome-title">Te damos la bienvenida</h2>
      <p>Esta biblioteca forma parte de un proyecto de investigación de la Universidad Nacional de Hurlingham. Estudiamos cómo se usan la lectura, los audiolibros y las anotaciones para aprender Historia de la Educación Física.</p>
      <p>Tu experiencia al usar la biblioteca con tu cuenta puede ayudar a mejorar los materiales de estudio y aportar a la investigación en la universidad pública argentina.</p>
      <details>
        <summary>Cómo se usan mis datos</summary>
        <p>En la cursada se usa la cuenta de estudiante. Las personas que visitan la biblioteca por su cuenta pueden explorarla libremente y elegir si quieren colaborar con la evaluación.</p>
        <p>El registro de uso abarca el tiempo de actividad, los clics, la reproducción de audiolibros y las acciones del cuaderno. La planilla de análisis identificará la actividad con un código de participante, sin incluir tu nombre ni tu correo. El texto de tus anotaciones queda en el navegador.</p>
        {enrollmentEnabled && <p>Si elegís colaborar, podés completar un perfil. Tu nombre y tu correo quedan fuera de la planilla de análisis. La edad se analiza por rangos.</p>}
      </details>
      {!enrollmentEnabled && (
        <p id="research-welcome-availability" className="research-welcome__availability">
          Por ahora podés explorar la biblioteca sin cuenta. El registro y el ingreso con usuario se habilitarán para la evaluación.
        </p>
      )}
      <div className="research-welcome__access" role="group" aria-label="Opciones para participar en la investigación"
        aria-describedby={enrollmentEnabled ? undefined : 'research-welcome-availability'}>
        {enrollmentEnabled
          ? <a href="?acceso=colaborar" className="research-welcome__enter">Sí, deseo colaborar en la investigación</a>
          : <button type="button" className="research-welcome__secondary" disabled>Sí, deseo colaborar en la investigación</button>}
        <form method="dialog">
          <button type="submit" className={enrollmentEnabled ? 'research-welcome__secondary' : 'research-welcome__enter'}>
            No deseo colaborar en la investigación
          </button>
        </form>
        {enrollmentEnabled
          ? <a href="?acceso=ingresar" className="research-welcome__secondary">Ya tengo usuario generado</a>
          : <button type="button" className="research-welcome__secondary" disabled>Ya tengo usuario generado</button>}
      </div>
    </dialog>
  );
}
