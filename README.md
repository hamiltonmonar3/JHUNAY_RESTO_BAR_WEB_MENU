# JHUNAY_RESTO_BAR_WEB_MENU

El menú digital toma el orden de categorías del documento oficial y conserva los productos y precios detallados del CSV. Los datos se empaquetan en `js/menu-data.js`, por lo que `index.html` también puede abrirse directamente como archivo. Si modificas el CSV, ejecuta `node scripts/build-menu-data.js` para actualizar los datos incluidos antes de publicar.

## Promociones por WhatsApp

El menú incluye un formulario de suscripción con consentimiento explícito. La automatización usa Supabase para almacenar teléfonos y horarios con acceso restringido, y WhatsApp Business Platform para enviar plantillas aprobadas. **Los mensajes no se enviarán hasta desplegar y configurar los servicios siguientes.** No pongas tokens ni la clave `service_role` en `js/promotions-config.js`.

## Promociones de la tabla `public.promotions`

El menú consulta las promociones activas en Supabase usando la URL y la clave pública anon configuradas en `js/promotions-config.js`. La clave anon puede estar en el frontend; nunca uses aquí la clave `service_role`. Para permitir solo la lectura de promociones activas, habilita el acceso desde el SQL Editor de Supabase:

```sql
grant select on public.promotions to anon;
alter table public.promotions enable row level security;

create policy "Public can read active promotions"
on public.promotions
for select
to anon
using (is_active is true and is_visible is true);
```

El menú muestra promociones con `is_active = true` e `is_visible = true` cuya fecha de inicio no ha llegado o cuya fecha de fin no ha pasado. Si la tabla ya tiene políticas equivalentes, no hace falta crear otra.

Para mostrar cada promoción solo en sus días asignados, el menú utiliza `promo_days` de `public.promotions` (por ejemplo, `[3]` para miércoles). El valor puede contener varios días: `0` domingo, `1` lunes, `2` martes, `3` miércoles, `4` jueves, `5` viernes y `6` sábado. Las promociones sin un día válido no se muestran. La comprobación usa la zona horaria `America/Guayaquil`; también se siguen respetando las fechas de inicio y fin.

### Probar el registro en desarrollo local

No abras `index.html` directamente como archivo (`file://`): el navegador envía el origen `null`, que el endpoint rechaza. Inicia un servidor web local, por ejemplo con la extensión **Live Server** de VS Code (`http://127.0.0.1:5500`), y agrega ese origen exacto como secreto de la Edge Function `ADDITIONAL_SITE_ORIGINS`. Si el servidor usa otro puerto o `localhost`, agrega el origen correspondiente, separado por comas si hay más de uno. Conserva `SITE_ORIGIN` con el dominio publicado. Después vuelve a desplegar `subscribe-promotions` para aplicar los cambios de CORS:

```sh
supabase functions deploy subscribe-promotions
```

Si la sección de promociones muestra `401` o `403`, comprueba que la clave anon en `js/promotions-config.js` pertenece al mismo proyecto y que `anon` tiene permiso `SELECT`. Si la respuesta incluye `permission denied for function current_staff_role`, una política RLS de `public.promotions` llama a esa función sin que `anon` pueda ejecutarla. Localiza las políticas en el SQL Editor:

```sql
select policyname, roles, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename = 'promotions';
```

Si `promotions_public_read` mezcla `current_staff_role()` con la condición pública, reemplaza las condiciones de lectura para que no llamen a esa función:

```sql
alter policy "Public can read active promotions"
on public.promotions
using (is_active is true and is_visible is true);

alter policy "promotions_public_read"
on public.promotions
using (is_active is true and is_visible is true);
```

La política `promotions_admin_manage` para `authenticated` puede conservar la comprobación de rol; no concedas `EXECUTE` a `anon`. Las promociones que quieras publicar deben tener `is_active = true` e `is_visible = true`.

### Desplegar el registro de suscriptores en Netlify

Si el endpoint devuelve `404 Requested function was not found`, la función todavía no está desplegada en ese proyecto de Supabase. Desde la raíz del repositorio, inicia sesión en la CLI de Supabase y enlaza el proyecto cuyo ref aparece en la URL configurada (`nzqluplbbpwqzgcsriex`). Configura el origen exacto del sitio de Netlify y despliega la función:

```sh
supabase login
supabase link --project-ref nzqluplbbpwqzgcsriex
supabase secrets set SITE_ORIGIN=https://jhunay.netlify.app
supabase functions deploy subscribe-promotions
```

`SITE_ORIGIN` debe coincidir exactamente con el dominio que muestra el navegador, sin barra final. No compartas ni agregues la clave `service_role` al frontend. Si el dominio de Netlify cambia, actualiza el secreto y vuelve a desplegar la función.

### Activación

1. Aplica las migraciones `supabase/migrations/20261003000000_promotions.sql` y `supabase/migrations/20261024000000_promotion_images.sql` con la CLI (`supabase link` y `supabase db push`) o desde el SQL Editor. La primera ya crea `public.promotion_subscribers`, que registra los teléfonos, la fecha de consentimiento y el estado de suscripción, con acceso restringido a `service_role`; también crea las tablas de programación y envíos y carga dos promociones: martes, alitas 2x1; sábado, 20% en menestras. El horario inicial es 10:00, hora de Ecuador.
2. Despliega las funciones `subscribe-promotions`, `dispatch-promotions` y `whatsapp-webhook` desde la carpeta `supabase/functions`.
3. La segunda migración añade `image_filename` a `public.promotion_schedules` y lo configura para las promociones de ejemplo. Publica la carpeta `images` en el mismo sitio indicado por `SITE_ORIGIN`; los archivos deben ser públicos en `https://<tu-sitio>/images/<nombre>`. Para nuevas promociones, registra en `image_filename` el nombre exacto de su archivo, como `mi-promocion.png`. Se admiten `.png`, `.jpg`, `.jpeg` y `.webp`.
4. En Supabase, configura estos secretos de Edge Functions: `SITE_ORIGIN` (origen exacto del sitio, sin `/` al final), `META_ACCESS_TOKEN`, `META_PHONE_NUMBER_ID`, `META_GRAPH_API_VERSION`, `META_VERIFY_TOKEN`, `META_APP_SECRET` y `PROMOTION_CRON_SECRET`. Supabase proporciona `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` a las funciones; nunca los publiques en el frontend.
5. Configura en Meta una plantilla de marketing aprobada llamada `jhunay_weekly_promo_es`, en idioma `es_EC`, con encabezado de tipo **imagen** y dos variables en el cuerpo: `{{1}}` para el título y `{{2}}` para el mensaje. Incluye una instrucción para responder **BAJA**. Cada envío incluye la imagen pública de la promoción y su texto.
6. En `js/promotions-config.js`, establece `subscribeUrl` como `https://<project-ref>.supabase.co/functions/v1/subscribe-promotions`. Esa URL es pública; no agregues claves a ese archivo.
7. Configura en Meta el webhook `https://<project-ref>.supabase.co/functions/v1/whatsapp-webhook`, usa el mismo `META_VERIFY_TOKEN` y suscribe el evento `messages`. La función verifica la firma de Meta y desactiva la suscripción al recibir **BAJA**, **STOP**, **CANCELAR** o **SALIR**.
8. Habilita las extensiones `pg_cron`, `pg_net` y Vault en Supabase. En Vault, guarda `jhunay_promotion_function_url` (la URL de `dispatch-promotions`) y `jhunay_promotion_cron_secret` (el mismo valor configurado como secreto `PROMOTION_CRON_SECRET`). Ejecuta `supabase/schedules.sql` desde el SQL Editor para llamar al dispatcher cada día a las 10:00 de Ecuador (15:00 UTC). El script reemplaza el cron anterior de cada cinco minutos si estaba configurado.

Las promociones y horas se pueden cambiar en `public.promotion_schedules`; `weekday` usa 0 para domingo y 6 para sábado. Las imágenes y el frontend pueden validarse localmente, pero el alta y los envíos automáticos requieren el proyecto de Supabase, las credenciales de Meta y la plantilla aprobada.

### Programar promociones semanales con imágenes

Después de aplicar la migración de imágenes, ejecuta `supabase/configure-weekly-promotions.sql` en el SQL Editor. El script inserta o actualiza las siete campañas ilustradas en `images/promotions`, programadas a las 10:00 en `America/Guayaquil`; las nuevas campañas quedan activas y, al volver a ejecutar el script, se conserva el estado que hayas elegido para las existentes. Las dos campañas del domingo se envían como mensajes separados. Publica los archivos de `images` junto con el sitio y comprueba que cada URL de imagen responda públicamente. Despliega la versión actualizada de `dispatch-promotions`, que admite imágenes guardadas en subcarpetas. El dispatcher se llama diariamente a las 10:00 de Ecuador y envía una sola vez cada campaña del día a los suscriptores activos.

Para pausar o reactivar una campaña, cambia `is_active` por su `code`; por ejemplo:

```sql
update public.promotion_schedules
set is_active = false
where code = 'tuesday-wings-2-for-1';

update public.promotion_schedules
set is_active = true
where code = 'tuesday-wings-2-for-1';
```
