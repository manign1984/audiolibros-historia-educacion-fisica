import { useEffect } from 'react';
import './research-welcome.css';

const SEEN_KEY = 'tec:research-welcome:seen';

export default function ResearchWelcome({ dialogRef, enrollmentEnabled }) {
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
        <p>Estudiantes de la asignatura ingresan con la cuenta de cursada. Si visitás la biblioteca por tu cuenta, podés explorarla libremente y elegir si querés colaborar con la evaluación.{!enrollmentEnabled && ' El registro de actividad todavía no está activo.'}</p>
        <p>El registro de uso abarca el tiempo de actividad, los clics, la reproducción de audiolibros y las acciones del cuaderno. La planilla de análisis identificará la actividad con un código de participante, sin incluir tu nombre ni tu correo. El texto de tus anotaciones queda en el navegador.</p>
        {enrollmentEnabled && <p>Si elegís colaborar, podés completar un perfil. Tu nombre y tu correo quedan fuera de la planilla de análisis. La edad se analiza por rangos.</p>}
      </details>
      <nav className="research-welcome__access" aria-label="Opciones para participar en la investigación">
        {enrollmentEnabled && (
          <a href="?acceso=colaborar" className="research-welcome__enter">Sí, deseo colaborar en la investigación</a>
        )}
        <form method="dialog">
          <button type="submit" className={enrollmentEnabled ? 'research-welcome__secondary' : 'research-welcome__enter'}>
            {enrollmentEnabled ? 'No deseo colaborar en la investigación' : 'Ingresar a la biblioteca'}
          </button>
        </form>
        {enrollmentEnabled && <a href="?acceso=ingresar" className="research-welcome__secondary">Ya tengo usuario generado</a>}
      </nav>
    </dialog>
  );
}
