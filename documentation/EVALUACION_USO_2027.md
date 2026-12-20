# Acceso de cursada y datos de uso � 2027

La configuraci�n de cursada envuelve los puntos de entrada de Vite. La biblioteca comienza a cargar despu�s de que la cuenta supere la comprobaci�n de matr�cula. GitHub Pages sigue sirviendo archivos est�ticos p�blicos. El login controla el ingreso a la interfaz y el servidor verifica la matr�cula antes de aceptar eventos. Para restringir tambi�n archivos HTML, audios y documentos por URL, se necesitar�a alojarlos detr�s de un servidor con autenticaci�n.

## Activaci�n

1. En el proyecto institucional de Supabase, aplica `supabase/tec-course.sql` una vez. Habilita Email OTP, sustituye el enlace por `{{ .Token }}` en la plantilla de acceso y configura un remitente SMTP para la comisi�n. Deshabilita el autorregistro y crea las cuentas de la comisi�n desde administraci�n.
2. Para cada cuenta ya creada, agrega su UUID de Auth y comisi�n a `tec_course.enrollment` desde el editor SQL. Ejemplo con marcadores, a reemplazar dentro del proyecto institucional:

   ```sql
   insert into tec_course.enrollment (user_id, commission)
   values ('UUID-DE-AUTH', 'Comisi�n 2027');
   ```

3. Configura las variables del repositorio de GitHub `VITE_TEC_COURSE_URL`, `VITE_TEC_COURSE_KEY` y `VITE_TEC_COURSE_PRIVACY_URL` con el endpoint HTTPS, la clave **publicable** `sb_publishable_.` y el enlace HTTPS al aviso para estudiantes. Para prueba local, las mismas variables se pueden colocar en `portable-site/.env.local`. Las tres son par�metros p�blicos. Mant�n claves secretas y el padr�n exclusivamente en la administraci�n institucional. Las tres variables vac�as mantienen el sitio p�blico. Una configuraci�n parcial interrumpe la compilaci�n.
4. Con una cuenta de prueba habilitada y otra sin matr�cula, comprueba en un despliegue de prueba el ingreso, los rechazos, el cierre de sesi�n, el cuaderno y el registro desde dos dispositivos. Comprueba el CSV antes de incorporar estudiantes reales. Para incorporar el cambio al sitio de cursada usa el workflow de Pages.

Documentaci�n del servicio [acceso con c�digo por correo](https://supabase.com/docs/guides/auth/auth-email-passwordless) y [claves de API](https://supabase.com/docs/guides/api/api-keys).

## Exportaci�n para el TFI

Desde el editor SQL de Supabase, con acceso administrativo, exporta el resultado como CSV. La vista tiene un c�digo de participante aleatorio, sin nombre ni correo. La matr�cula vincula ese c�digo a una cuenta en una tabla privada.

```sql
select *
from tec_course.evaluation_export
where commission = 'Comisi�n 2027'
  and client_at >= '2027-01-01T00:00:00-03:00'
  and client_at <  '2028-01-01T00:00:00-03:00'
order by participant_id, client_at, received_at;
```

| Eventos | Unidad de observaci�n |
| --- | --- |
| `sign_in`, `sign_out`, `page_open`, `page_restore` | Inicio y cierre expl�citos de sesi�n, apertura y regreso a una p�gina. `visit` identifica la pesta�a a trav�s de navegaciones y `view_id`, el documento cargado. |
| `connected_time` | Milisegundos observados con la pesta�a abierta y la cuenta iniciada, incluso en segundo plano. Cada muestra se limita a 60 s para acotar el efecto de la suspensi�n del navegador. Varias pesta�as pueden superponerse. |
| `active_time` | Milisegundos con la p�gina visible, con un l�mite de 2 minutos sin interacci�n. Se toman muestras de hasta 15 s. Varias pesta�as visibles pueden generar intervalos superpuestos. |
| `click`, `reader_open`, `list_add`, `list_remove` | Clase del control, apertura del lector y obra agregada o quitada. Se registran controles y enlaces, sin coordenadas ni t�rminos de b�squeda. |
| `audio_playing`, `audio_pause`, `audio_seeked`, `audio_ended`, `audio_time` | Inicio o reanudaci�n, pausa, salto, final y milisegundos de reproducci�n observada. La velocidad se tiene en cuenta para medir tiempo real. La posici�n del reproductor se guarda por separado. Se registra el audio propio de la biblioteca, incluso con la pesta�a en segundo plano cuando el navegador entrega eventos. Para videos externos se registra el clic en el enlace disponible. |
| `note_create`, `note_update`, `note_delete` | Tipo de acci�n y obra. El texto de las anotaciones queda en el navegador, con almacenamiento separado por cuenta. Los cuadernos, el progreso y �Mi lista� siguen en cada navegador. |

`client_at` corresponde al reloj del navegador y `received_at` al servidor. La cola reintenta dentro de la pesta�a y elimina duplicados por ID. El cierre de la pesta�a, las interrupciones largas y los ajustes del reloj pueden limitar la cobertura. La actividad se vincula al mismo c�digo en todos los dispositivos, con ingreso por correo en cada pesta�a sin sesi�n.
