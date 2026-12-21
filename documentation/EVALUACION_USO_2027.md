# Acceso de cursada y datos de uso · 2027

La configuración de cursada envuelve los puntos de entrada de Vite. La navegación pública funciona sin cuenta. El enlace de cursada usa `?acceso=cursada` y exige una cuenta matriculada. El cartel ofrece colaborar, explorar sin registro o ingresar con una cuenta existente. El alta de visitantes usa `?acceso=colaborar`. Las cuentas existentes, sean de cursada o externas, usan `?acceso=ingresar`. El enlace `?acceso=cursada` sigue disponible para el aula virtual. GitHub Pages sigue sirviendo archivos estáticos públicos. El login controla el ingreso a la interfaz y el servidor verifica que la matrícula o la colaboración externa sigan activas antes de aceptar eventos. Para restringir también archivos HTML, audios y documentos por URL, se necesitaría alojarlos detrás de un servidor con autenticación.

## Activación

1. Creá `biblioteca-tec` en la cuenta de Supabase del responsable del proyecto y aplicá `supabase/tec-course.sql` una vez. En Auth, habilitá el registro por correo y prepará la plantilla con `{{ .Token }}` para el código de acceso. El envío predeterminado permite probar con el correo administrador. Para llegar a estudiantes y visitantes, conectá un remitente SMTP administrado por el proyecto.
2. Para cada cuenta ya creada, agrega su UUID de Auth y comisión a `tec_course.enrollment` desde el editor SQL. Ejemplo con marcadores, a reemplazar dentro del proyecto propio:

   ```sql
   insert into tec_course.enrollment (user_id, commission)
   values ('UUID-DE-AUTH', 'Comisión 2027');
   ```

3. Configura las variables del repositorio de GitHub `VITE_TEC_COURSE_URL`, `VITE_TEC_COURSE_KEY` y `VITE_TEC_COURSE_PRIVACY_URL` con el endpoint HTTPS, la clave **publicable** `sb_publishable_…` y el enlace HTTPS al aviso para estudiantes. Para prueba local, las mismas variables se pueden colocar en `portable-site/.env.local`. Las tres son parámetros públicos. Guardá las credenciales privadas y el padrón en el acceso administrativo del proyecto. Las tres variables vacías mantienen el sitio público. Una configuración parcial interrumpe la compilación.
4. Con una cuenta de prueba habilitada y otra sin matrícula, comprueba en un despliegue de prueba el ingreso, los rechazos, el cierre de sesión, el cuaderno y el registro desde dos dispositivos. Comprueba el CSV antes de incorporar estudiantes reales. Para incorporar el cambio al sitio de cursada usa el workflow de Pages.

Documentación del servicio [acceso con código por correo](https://supabase.com/docs/guides/auth/auth-email-passwordless), [configuración del envío SMTP](https://supabase.com/docs/guides/auth/auth-smtp) y [claves de API](https://supabase.com/docs/guides/api/api-keys).

La cuenta externa puede cerrar sesión o elegir «Dejar de colaborar». Esta última opción desactiva la recepción de nuevos eventos para esa cuenta. Las cuentas de la cursada no pueden convertirse en colaboradoras mediante autoinscripción.

## Alta voluntaria y perfil

El alta solicita nombre, apellido, correo y autorización expresa. Edad, sexo, identidad de género, institución, carrera y motivo principal de la visita son opcionales. Los datos se escriben después de confirmar el correo. El alta de colaboración y el guardado del perfil son una sola operación de base de datos.

La vista privada `tec_course.evaluation_profiles` usa el mismo código de participante que el registro de eventos. Contiene rango etario, sexo, género, institución, carrera y motivo de uso. El nombre, apellido y correo quedan fuera de la vista. La institución y la carrera se declaran en texto libre, por lo que el equipo debe revisar estas columnas antes de compartir los datos. Para el uso de códigos en sexo, género y motivo, consultar las opciones del formulario.

## Exportación para el TFI

Desde el editor SQL de Supabase, con acceso administrativo, exporta el resultado como CSV. La vista tiene un código de participante aleatorio, sin nombre ni correo. La matrícula vincula ese código a una cuenta en una tabla privada.

```sql
select *
from tec_course.evaluation_export
where audience = 'course' and commission = 'Comisión 2027'
  and client_at >= '2027-01-01T00:00:00-03:00'
  and client_at <  '2028-01-01T00:00:00-03:00'
order by participant_id, client_at, received_at;
```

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
