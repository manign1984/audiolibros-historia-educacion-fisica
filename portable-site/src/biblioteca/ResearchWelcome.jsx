import { useEffect } from 'react';
import './research-welcome.css';

const SEEN_KEY = 'tec:research-welcome:seen';

export default function ResearchWelcome({ dialogRef }) {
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
        <p>En esta visita podés recorrer la biblioteca sin una cuenta. El registro de actividad para la investigación todavía no está activo.</p>
        <p>Para la cursada está previsto registrar el tiempo de uso, los clics, la reproducción de audiolibros y las acciones del cuaderno. La planilla de análisis identificará la actividad con un código de participante, sin incluir tu nombre ni tu correo. El texto de tus anotaciones queda en el navegador.</p>
      </details>
      <form method="dialog">
        <button type="submit" className="research-welcome__enter">Ingresar a la biblioteca</button>
      </form>
    </dialog>
  );
}
