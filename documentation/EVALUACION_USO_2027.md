# Acceso de cursada y datos de uso · 2027

La configuración de cursada envuelve los puntos de entrada de Vite. La navegación pública funciona sin cuenta. El enlace de cursada usa `?acceso=cursada` y exige una cuenta matriculada. El cartel ofrece colaborar, explorar sin registro o ingresar con una cuenta existente. El alta de visitantes usa `?acceso=colaborar`. Las cuentas existentes, sean de cursada o externas, usan `?acceso=ingresar`. El enlace `?acceso=cursada` sigue disponible para el aula virtual. GitHub Pages sigue sirviendo archivos estáticos públicos. El login controla el ingreso a la interfaz y el servidor verifica que la matrícula o la colaboración externa sigan activas antes de aceptar eventos. Para restringir también archivos HTML, audios y documentos por URL, se necesitaría alojarlos detrás de un servidor con autenticación.

## Registro con Google

La biblioteca envía un código por correo con Apps Script. La matrícula se carga con correo y comisión en la pestaña «Cursada» de «Biblioteca +TEC · Matrícula y cuentas privadas». La primera entrada con ese correo genera el código de participante. Los visitantes pueden registrarse con su correo y aceptar la colaboración. El texto de las anotaciones queda en el navegador.

La planilla «Datos desde página web» recibe los eventos y perfiles con el código de participante. El nombre, el apellido y el correo quedan en el archivo privado. Los perfiles contienen datos opcionales y edad agrupada. Revisá los campos de texto libre antes de compartir resultados. «Dejar de colaborar» detiene los nuevos registros de la cuenta externa.

## Configuración del proyecto

El código se conserva en `google-apps-script/Code.gs`. En el editor de Apps Script, agregá la propiedad `analysisSheet` con el ID de «Datos desde página web» y ejecutá `configurarBiblioteca` una vez desde un proyecto independiente administrado por el responsable. La función crea la planilla privada de matrícula y cuentas. Publicá el script como aplicación web, ejecutada por el propietario y disponible para cualquier visitante. GitHub Pages toma la URL pública `/exec` de `VITE_TEC_COURSE_URL` en el flujo de publicación. Las visitas sin cuenta están disponibles en la biblioteca.

## Exportación para el TFI

Usá la pestaña «Eventos» de «Datos desde página web». Filtrá por `commission`, `audience` y fecha antes de descargar el CSV. El mismo código de participante permite relacionar los eventos con «Perfiles».

| Eventos | Unidad de observación |
| --- | --- |
| `sign_in`, `sign_out`, `page_open`, `page_restore` | Inicio y cierre explícitos de sesión, apertura y regreso a una página. `visit` identifica la pestaña a través de navegaciones y `view_id`, el documento cargado. |
| `connected_time` | Milisegundos observados con la pestaña abierta y la cuenta iniciada, incluso en segundo plano. Cada muestra se limita a 60 s para acotar el efecto de la suspensión del navegador. Varias pestañas pueden superponerse. |
| `active_time` | Milisegundos con la página visible, con un límite de 2 minutos sin interacción. Se toman muestras de hasta 15 s. Varias pestañas visibles pueden generar intervalos superpuestos. |
| `click`, `reader_open`, `list_add`, `list_remove` | Clase del control, apertura del lector y obra agregada o quitada. Se registran controles y enlaces, sin coordenadas ni términos de búsqueda. |
| `audio_playing`, `audio_pause`, `audio_seeked`, `audio_ended`, `audio_time` | Inicio o reanudación, pausa, salto, final y milisegundos de reproducción observada. La velocidad se tiene en cuenta para medir tiempo real. La posición del reproductor se guarda por separado. Se registra el audio propio de la biblioteca, incluso con la pestaña en segundo plano cuando el navegador entrega eventos. Para videos externos se registra el clic en el enlace disponible. |
| `note_create`, `note_update`, `note_delete` | Tipo de acción y obra. El texto de las anotaciones queda en el navegador, con almacenamiento separado por cuenta. Los cuadernos, el progreso y «Mi lista» siguen en cada navegador. |

La columna `audience` identifica `course` (cursada) o `external` (colaboración voluntaria). La comisión queda vacía para colaboración externa. Ambas variables se fijan al recibir el evento.

`client_at` corresponde al reloj del navegador y `received_at` al servidor. La cola reintenta dentro de la pestaña y elimina duplicados por ID. El cierre de la pestaña, las interrupciones largas y los ajustes del reloj pueden limitar la cobertura. La actividad se vincula al mismo código en todos los dispositivos, con ingreso por correo en cada pestaña sin sesión.
