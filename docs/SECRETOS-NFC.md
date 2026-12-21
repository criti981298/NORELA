# Los secretos de Norela

Implementación independiente para NFC, identidad telefónica, cortesías y canjes con personal autorizado. Reutiliza las fotografías originales del cuadro (`cuadro.png` y `cuadro-celular.png`), la presentación tipográfica Norela del inicio, el logotipo de marca, Higuen, Beth Ellen y la paleta de la casa. La interacción es una carta de papel con sello de cera, seguida de una cortesía y un pasaporte con ilustraciones de café. No se modificó la navegación pública ni se enlazó este módulo desde otras páginas.

## Componentes

| Archivo o directorio | Responsabilidad |
| --- | --- |
| `functions/[[path]].js`, `_routes.json` | Solo ejecutan Functions en las rutas secretas, su API y el escritorio privado. El resto sigue siendo estático. |
| `server/app.js` | Rutas, protección de solicitudes, respuestas privadas y estados de recuperación. |
| `server/core.js` | Consultas preparadas, sesiones, límites, validación, proximidad y horarios. |
| `server/auth.js` | SMS con Twilio Verify; identidad de empleados con JWT de Cloudflare Access validado mediante `jose`. |
| `server/service.js` | Acceso de NFC, pasaporte, selección de cortesías, QR y canjes. |
| `server/admin.js` | Campañas, cortesías, stickers, permisos, estadísticas y auditoría. |
| `server/templates.js` | HTML del módulo. Los enlaces inválidos reciben una escena cerrada sin acciones de reclamar. |
| `migrations/0001_secretos.sql` | Tablas, claves, restricciones y triggers de emisión y canje. Sin promociones de muestra. |
| `migrations/0002_campaign_messages.sql` | Mensajes editables de cada campaña. |
| `migrations/0003_collection_limits.sql` | Incluye las colecciones en el límite total y la espera por identidad. |
| `assets/js/secretos.js`, `secretos-admin.js` | Interacción móvil, identidad, pasaporte, QR, cámara y formularios del equipo. |
| `assets/css/secretos.css` | Diseño aislado, escena del cuadro, carta, cupón y escritorio. Respeta movimiento reducido. |
| `scripts/build-secret.mjs` | Copia explícita del sitio público a `dist/` y empaquetado local de QR/cámara. |
| `tests/` | Pruebas con SQLite real y proveedor de SMS sustituido exclusivamente dentro de las pruebas. |

## Dependencias y configuración inicial

Necesitas una cuenta de Cloudflare con Pages, D1 y Access, y una cuenta de Twilio con un servicio Verify habilitado para SMS en el país que vayas a utilizar. Los SMS y servicios externos pueden generar cargos. No se crean cuentas, no se envían SMS reales y no se despliega nada al ejecutar las pruebas.

1. Instala Node 24 y ejecuta `npm ci`. Las versiones exactas están en `package.json` y `package-lock.json`: Wrangler, esbuild, jose, libphonenumber-js, qrcode y ZXing Browser. Se sirven desde el propio sitio; no se carga JavaScript de CDN en el recorrido.
2. Ejecuta `npx wrangler login` en tu terminal para conectar tu cuenta de Cloudflare.
3. Utiliza la base D1 existente **`norela`**, con UUID **`3945d548-75d4-450c-810b-da37f68a5e0e`**. `wrangler.jsonc` ya la referencia mediante el binding **`DB`** y la carpeta `migrations`. No es necesario crear otra base.
4. Aplica el esquema con `npm run db:remote`. Este comando modifica la base remota seleccionada; verifica que el UUID corresponde al entorno correcto. Para una base local aislada usa `npm run db:local`.
5. En Pages configura compilación `npm ci && npm run build` y salida `dist`. `.node-version` y `package.json` seleccionan Node 24; `.npmrc` asegura la instalación de esbuild y Wrangler incluso bajo `NODE_ENV=production`. Vincula la D1 anterior como `DB` en producción. Si mantienes previews, usa una base distinta y un origen de prueba propio.
6. En Pages configura las variables y secretos de la tabla siguiente. No copies credenciales en HTML, JavaScript público, un repositorio o un chat.
7. Configura Access y el primer administrador como se explica abajo. Ejecuta las verificaciones y despliega mediante la integración Git de Pages o `npx wrangler pages deploy dist --project-name norela-am7` desde la cuenta correcta. Si el proyecto Pages tiene otro nombre, usa ese nombre y ajusta `wrangler.jsonc`.

| Variable / binding | Uso |
| --- | --- |
| `APP_ORIGIN` | Origen exacto HTTPS, sin barra final, por ejemplo `https://norela-am7.pages.dev`. Las solicitudes desde otros orígenes fallan cerradas. Si cambias de dominio, actualízalo. |
| `IDENTITY_PEPPER` (secreto) | Valor aleatorio persistente de al menos 32 caracteres. Genera uno con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Se usa con HMAC estándar para identificar teléfonos y proteger tokens almacenados. |
| `TWILIO_ACCOUNT_SID` | SID de la cuenta de Twilio (`AC…`). |
| `TWILIO_AUTH_TOKEN` (secreto) | Credencial del servidor para Twilio Verify. |
| `TWILIO_VERIFY_SERVICE_SID` | Servicio Verify (`VA…`) con SMS en español y protección antifraude configurada en Twilio. |
| `PHONE_COUNTRIES` | Prefijos permitidos separados por coma; por defecto `52`. Recibe números E.164 (`+52` y diez dígitos). |
| `ACCESS_TEAM_DOMAIN` | Dominio del equipo: `tu-equipo.cloudflareaccess.com`, sin protocolo. |
| `ACCESS_AUD` | Application Audience de la aplicación Access que protege ambas rutas del equipo. |
| `BOOTSTRAP_ADMINS` | Correos de administradores iniciales separados por coma. Solo obtienen permisos después de validar un JWT legítimo de Access. |
| `DB` | Binding D1; no una credencial en el navegador. |
| `NFC_VERIFY` (opcional) | Service Binding a un verificador especializado para etiquetas dinámicas; no se necesita para stickers NFC convencionales. |

`IDENTITY_PEPPER` debe permanecer estable. Cambiarlo sin una migración de identidades impide reconocer teléfonos anteriores y hace inútiles las sesiones existentes. Consérvalo fuera del repositorio junto con una política de respaldo. No hay interruptor de OTP ficticio ni contraseña administrativa por defecto.

Para desarrollo, copia `.dev.vars.example` a `.dev.vars`, completa tus variables de prueba y utiliza `npm run db:local` y `npm run dev`. `.dev.vars` y el estado de Wrangler están ignorados por Git. Twilio sigue siendo un proveedor real en desarrollo; usa su cuenta de pruebas autorizada y números habilitados. Los dobles de prueba existen solo en `tests/`.

## Publicación: instalación de dependencias

### Si la publicación muestra «Could not resolve jose» o «libphonenumber-js/max»

Si aparece `No build command specified. Skipping build step`, Pages está intentando compilar Functions sin ejecutar la instalación y preparación del proyecto. En Cloudflare abre **Workers & Pages → norela-am7 → Settings → Builds & deployments → Build configurations**, establece **Build command** en `npm ci && npm run build`, conserva **Build output directory** en `dist` y la raíz del repositorio sin subcarpeta. Guarda y reintenta el despliegue. El comando se configura en Pages; añadir un script a `package.json` no hace que un campo de compilación vacío lo ejecute automáticamente. Conserva las importaciones de autenticación y normalización telefónica: sus dependencias deben instalarse, no excluirse del bundle. `jose` y `libphonenumber-js` deben estar en `dependencies` y sus versiones deben coincidir con `package-lock.json`.

## Acceso del equipo

Crea una aplicación Self-hosted de Cloudflare Access que cubra **ambas rutas** del mismo sitio: `/privado/secretos*` y `/api/secretos/admin/*`, con el mismo Audience. Autoriza únicamente los correos del equipo y exige el método de acceso que hayas elegido. Configura también el dominio `pages.dev` si puede servir el backend; no dejes un origen alternativo sin protección.

El servidor comprueba la firma, emisor, audiencia, vigencia e identidad del JWT con las claves publicadas por Access. No acepta un correo enviado por el cliente ni confía solamente en que el panel esté oculto. Si Access no está configurado, el panel y la API privada se rechazan.

Entra a `/privado/secretos`. Los correos iniciales de `BOOTSTRAP_ADMINS` pueden administrar; desde **Equipo** registra cuentas con permiso de **Administrar** o **Canjear**. Los empleados de canje no pueden gestionar campañas, ver todo el historial ni cancelar cupones. Una cuenta desactivada en la base queda sin permisos aunque Access le dé una sesión. El cierre de sesión del cliente y el del equipo son independientes.

## Crear la primera dinámica

La base comienza con **todas las promociones pausadas**.

1. En **Campañas**, crea el nombre, fechas, presupuesto, máximo total, máximo por persona, intentos y espera. El valor predeterminado es una cortesía por identidad y campaña. Puedes definir días, horario local y textos del descubrimiento y agotado.
2. En **Cortesías**, crea los beneficios de esa campaña. Puedes usar porcentaje, pesos, bebida, postre, 2×1, producto adicional, mejora de tamaño o una cortesía especial. Todos llevan condiciones, disponibilidad, cupo, vigencia, horario y presupuesto reservado. No hay valores promocionales escritos en el frontend.
3. Para porcentajes escribe un entero entre 0 y 100. Para cantidades y productos, escribe el valor en MXN. La compra mínima y el descuento máximo se aplican desde el servidor. La **reserva por cupón** debe cubrir el descuento máximo, para no comprometer más presupuesto del disponible. Las cancelaciones no liberan cupos ni presupuesto automáticamente.
4. Para bebida, postre, adicional, mejora o especial, especifica producto, tamaño y condiciones. El valor representa el importe del producto o mejora que el equipo debe aplicar en caja. En 2×1, configura el precio de la unidad elegible y el máximo de unidades gratuitas. El equipo verifica los productos físicos del ticket.
5. En **Sellos NFC**, crea un registro por etiqueta: campaña, nombre interno, lugar, cupo, estado y, si corresponde, coordenadas, radio, pista y sello ilustrado.
6. Asigna una cortesía fija o deja selección por pesos entre las cortesías activas y disponibles de esa campaña. Un peso 2 tiene el doble de probabilidad que uno de peso 1 entre las opciones elegibles; se utiliza aleatoriedad del servidor. Los horarios de cada beneficio pueden ofrecer experiencias de mañana o tarde. La casilla de asignación expresa excluye un premio especial del sorteo general.
7. Activa campaña, cortesías y etiquetas. Verifica sus condiciones. Finalmente pulsa **Activar promociones** en el resumen.

Las fechas del formulario se muestran en la zona horaria del dispositivo del administrador y se almacenan como instantes UTC. Los horarios recurrentes utilizan la zona IANA elegida en cada campaña/cortesía; por defecto `America/Mexico_City`. Un horario `22:00–06:00` cruza medianoche. Los días se aplican al día local en que ocurre la operación. La vigencia del cupón termina al vencer sus horas o la campaña, lo que ocurra primero.

## Grabar los NFC convencionales

1. Pulsa **Copiar enlace NFC** en el sello correspondiente. Obtendrás `/secreto/` seguido de un identificador aleatorio de 32 bytes; no lo inventes manualmente.
2. En una aplicación de escritura NFC de tu celular, crea un registro **URL/URI** con el enlace HTTPS completo y grábalo en la etiqueta. No uses un registro de texto plano. Prueba lectura real con Android y iPhone antes de distribuirla.
3. Confirma ubicación, dominio y cortesía. Si vas a bloquear permanentemente la escritura física de la etiqueta, hazlo después de esta comprobación; según el chip, esa operación puede ser irreversible.
4. Coloca el sticker y registra su ubicación interna. Puedes cambiar las recompensas desde el panel sin reescribir la etiqueta.
5. Para un enlace comprometido, desactiva el sello o usa **Revocar y regenerar enlace**. El enlace anterior y sus accesos pendientes dejan de funcionar. Después de regenerar, vuelve a grabar físicamente la etiqueta con el nuevo enlace.

Una URL estática se puede compartir. La proximidad es un control complementario que exige autorización y una lectura reciente con precisión suficiente; se pide únicamente al guardar la cortesía o el sello y solo si ese lugar la requiere. La ubicación declarada por un dispositivo puede manipularse. Estos mecanismos no prueban de manera absoluta la presencia física. Tampoco un número verificado demuestra que una persona no disponga de varios números; son identidades telefónicas verificadas, no identificación civil.

## El secreto dorado y el pasaporte

En **Secreto dorado** asigna una cortesía extraordinaria a un sello. Tiene prioridad sobre la cortesía fija o el sorteo y respeta todos los cupos y presupuesto. Cambia el sello o la asignación cada semana sin modificar la URL del NFC. Si la cortesía dorada está agotada o fuera de horario, no se sustituye silenciosamente por un premio diferente.

Cada ubicación puede aportar un sello al pasaporte de una identidad verificada. Guardar repetidamente el mismo encuentro no duplica el sello. También se puede registrar un encuentro agotado sin emitir otro descuento. En una campaña ya creada, selecciona las ubicaciones necesarias y una **Cortesía de colección**. Se habilita cuando se tienen todos sus sellos, solo una vez por persona. Consume el límite por identidad, la espera entre cortesías, los cupos de campaña, sticker y recompensa y el presupuesto. Si una persona puede recibir una cortesía ordinaria y otra de colección, configura al menos dos en el límite por identidad y una espera adecuada. No incluyas la cortesía de colección en el sorteo general.

## Guardar y canjear

El visitante toca el sello de la carta, autoriza su SMS, verifica el código y guarda la cortesía de forma explícita. Una visita GET, un rastreador o una previsualización no emiten premios. Recargar o usar otro dispositivo con el mismo teléfono devuelve la misma identidad y respeta sus límites. Los límites viven en D1, no en cookies o almacenamiento del navegador.

El enlace de **Guardar mi cortesía** abre `/secreto/mi-cupon/{id}`. No es un token de autorización: para verlo se necesita la sesión o verificar de nuevo el mismo número. La sesión es HttpOnly y SameSite Strict, Secure bajo HTTPS, con siete días de vigencia. Se puede cerrar desde el pasaporte.

Para canjear, el cliente pulsa **Mostrar QR al equipo**. Se genera un valor aleatorio temporal, almacenado protegido en D1, con 30 segundos de duración. Al renovarlo se invalida el anterior; al ocultar la pestaña se deja de renovar. El tiempo y estado decisivos son los del servidor. Una captura antigua deja de servir; una captura recién tomada todavía puede funcionar durante su breve vigencia si nadie la ha utilizado. El sistema no promete evitar una retransmisión en vivo.

El empleado abre el escritorio privado, autoriza su cámara (HTTPS), escanea el QR, revisa condiciones y folio, ingresa el total elegible, las unidades para 2×1 y el folio del ticket, y confirma. Si la cámara no está disponible, puede pegar el contenido leído con otro lector. El servidor calcula el importe; no acepta un descuento calculado por el navegador. No permite que el cliente confirme su propio canje. El POS no está integrado automáticamente: el equipo aplica en caja el descuento devuelto y conserva el ticket.

Los estados son disponible, canjeado, expirado, cancelado y bloqueado. El canje se inserta una sola vez por cupón mediante una restricción única, comprueba QR y vigencia en la misma escritura, cambia el estado y retira todos sus QR. Dos cajas simultáneas no crean dos canjes. Un cupón canjeado no puede reactivarse ni siquiera mediante la acción administrativa de estado.

## Control, conservación y operación

Los límites de campaña, sticker, premio, identidad, espera y presupuesto se verifican dentro de la escritura de SQLite/D1, además de la validación del servidor. Los cambios de reglas incrementan versiones, por lo que una solicitud que leyó reglas antiguas no puede emitir con una configuración que acaba de cambiar. Las consultas usan parámetros y las operaciones múltiples que lo requieren usan `D1.batch()`.

Las solicitudes de escritura comprueban origen, tipo JSON y una cabecera propia. El módulo envía `noindex, nofollow, noarchive`, `no-store`, política de contenido, protección de marcos y referencia sin URL. No hay enlaces desde el menú/footer ni entradas en sitemap. El módulo secreto no carga analítica ni píxeles externos. No lo añadas a herramientas que registren URLs completas: los enlaces NFC son capacidades que deben mantenerse discretas.

Se aplican límites de entrada/API, SMS por teléfono/IP y total, intentos de código, participación y QR. Los teléfonos se envían al proveedor de SMS, pero Norela almacena un HMAC estable con secreto; **ese identificador sigue siendo un dato vinculable a una persona**, no datos anónimos. Una cookie HttpOnly de dispositivo dura 90 días, permite limitar solicitudes y agrupa recargas del mismo sello durante 30 minutos. No usa huellas invasivas y puede borrarse; nunca sustituye la identidad verificada. Los controles complementarios de IP usan identificadores protegidos con periodo mensual. No se registra el contenido de peticiones, teléfonos, OTP ni QR en auditoría. Las pistas y condiciones se renderizan como texto.

En **Resumen** hay sellos activos, encuentros, identidades asociadas a encuentros, emisión, canjes, pendientes, expirados, descuentos aplicados y límites/rechazos que requieren revisión. Cada ubicación muestra un historial de encuentros y cada campaña su conversión. Los encuentros son solicitudes válidas de la experiencia, no una prueba de que hubo una lectura física NFC; los clientes sin identidad aparecen como no verificados. Los rechazos no equivalen automáticamente a fraude probado.

El botón **Limpiar sesiones vencidas y aplicar conservación** retira sesiones, desafíos, accesos, QR, nonces y contadores vencidos, conserva encuentros durante 90 días y auditoría durante 180 días, y materializa estados expirados. Ejecútalo periódicamente desde el panel. Pages Functions no tiene un cron incorporado en esta implementación: si deseas automatizarlo, programa un Worker con credenciales de servicio de Access que llame a la acción administrativa `maintenance` mediante una identidad con permisos apropiados. No expongas un endpoint de limpieza sin autenticación.

Los cupones, participaciones, sellos e identificadores telefónicos se conservan para aplicar límites y mantener el historial. Define con el equipo una política de archivo y atención de solicitudes de privacidad antes de lanzar campañas reales. No borres participaciones de una campaña activa sin contemplar que eso puede permitir volver a participar. Configura un contacto de privacidad real y las opciones de conservación del proveedor de SMS antes de usarlo con clientes.

## Preparación para etiquetas con autenticación dinámica

El modo dinámico rechaza todas las lecturas si falta `NFC_VERIFY`. Este binding se conecta a un verificador especializado y configurado para tus etiquetas, por ejemplo una integración compatible con NTAG 424 DNA. Las claves de las etiquetas y su verificación no pertenecen al frontend ni a los identificadores convencionales.

El servicio recibe `POST https://nfc-verifier/verify` con `{stickerId,url}` desde un binding de servidor y devuelve, solo tras verificar la autenticación real del chip, `{valid:true,stickerId,nonce,expiresAt}`. El vencimiento debe ser futuro y estar a no más de 120 segundos. Debe validar etiqueta, autenticidad, contador/replay y URL conforme a las reglas de su proveedor; no devolver siempre `valid:true`. El backend comprueba coincidencia, guarda un nonce único y rechaza reutilizaciones. No es una implementación ficticia de autenticación dinámica: hasta conectar ese servicio, únicamente los NFC convencionales están operativos.

## Pruebas y comprobaciones de salida

Para comprobar instalación, pruebas y compilación completa con Node 24, ejecuta desde la raíz del proyecto:

```sh
npm ci
npm test
npm run check
npm run build
npx wrangler pages functions build functions --outdir=.wrangler/functions-check
```

La verificación se realizó también en una copia aislada que no tenía `node_modules`, usando Node 24.21.0 y `NODE_ENV=production`: los cinco comandos terminaron correctamente y pasaron las 22 pruebas. El Worker generado incluye `jose` y `libphonenumber-js`, sin importaciones externas pendientes. `.npmrc` conserva las herramientas de compilación en ese entorno; las versiones de las dependencias se mantienen fijadas y sincronizadas con el lockfile.

Las pruebas utilizan SQLite real con las mismas migraciones y triggers: una identidad entre sesiones, límites concurrentes, presupuesto, origen, permisos, modificación de descuentos, QR vencidos/rotados, canje simultáneo, pausa, proximidad, colección y fallos cerrados de autenticación dinámica. El proveedor de SMS se sustituye solo dentro de las pruebas automatizadas.

Se comprobó además el recorrido en Chromium con viewports móviles y de escritorio: carta, OTP de prueba, persistencia, QR, canje, recuperación y edición del panel. Se compilaron Functions y se aplicaron las migraciones con Wrangler/D1 local. No se enviaron SMS reales ni se probaron etiquetas físicas o Cloudflare Access contra una cuenta de producción. Antes de repartir stickers, comprueba con tus cuentas reales: inicio de sesión del personal, entrega de SMS, lectura NFC en Android/iPhone, permisos de ubicación/cámara, QR en caja y respuesta de un NFC revocado.

Referencias de integración: [Pages Functions](https://developers.cloudflare.com/pages/functions/routing/), [bindings D1 en Pages](https://developers.cloudflare.com/d1/best-practices/use-d1-from-pages/), [transacciones batch de D1](https://developers.cloudflare.com/d1/worker-api/d1-database/), [validación JWT de Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Twilio Verify](https://www.twilio.com/docs/verify/api/verification) y [comprobación de códigos](https://www.twilio.com/docs/verify/api/verification-check).
