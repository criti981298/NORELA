# NORELA — Configuración de la base de datos en Cloudflare

Esta guía corresponde a la base D1 existente de Norela y al proyecto de Cloudflare Pages que publica la cafetería. El visitante abre el sobre sin SMS ni correo; puede escribir su nombre de forma opcional. Explica cómo se enlazan, cómo preparar las tablas y cómo comprobar la conexión.

## 1. Datos de tu configuración

| Dato | Valor |
| --- | --- |
| Proyecto de Cloudflare Pages | `norela-am7` |
| Dirección del sitio | `https://norela-am7.pages.dev` |
| Servicio de base de datos | Cloudflare D1 |
| Nombre de la base | `norela` |
| Identificador de la base | `3945d548-75d4-450c-810b-da37f68a5e0e` |
| Nombre del enlace en el código, o binding | `DB` |
| Archivo de configuración | `wrangler.jsonc`, en la raíz del repositorio |
| Carpeta de migraciones | `migrations` |
| Versión de Node.js | `24` |
| Comando de compilación en Pages | `npm ci && npm run build` |
| Directorio de salida | `dist` |

`norela` es el nombre del recurso en Cloudflare. `DB` es el nombre con el que el servidor lo utiliza mediante `context.env.DB`. El UUID identifica cuál base se conecta. El nombre `norela-secretos` que aparece en `package.json` identifica el paquete del proyecto; los comandos de base de datos ya apuntan a **`norela`**.

## 2. Archivo `wrangler.jsonc`

El archivo del repositorio debe contener esta configuración:

```json
{
  "name": "norela-am7",
  "pages_build_output_dir": "dist",
  "compatibility_date": "2026-12-01",
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "norela",
      "database_id": "3945d548-75d4-450c-810b-da37f68a5e0e",
      "migrations_dir": "migrations"
    }
  ]
}
```

Con este archivo, la configuración versionada es la referencia para los bindings de Pages. Mantén el nombre `DB`, porque el backend ya lo utiliza. [Referencia oficial de configuración de Pages](https://developers.cloudflare.com/pages/functions/wrangler-configuration/).

## 3. Comprobar el enlace en el panel de Cloudflare

1. Entra a la cuenta de Cloudflare donde está el proyecto **`norela-am7`**.
2. Abre **D1** y selecciona la base **`norela`**. Comprueba que su identificador coincide con el de esta guía.
3. Ve a **Workers & Pages → norela-am7 → Settings → Bindings**.
4. Revisa que exista un binding de tipo **D1 database** con estos datos:

   | Campo | Valor |
   | --- | --- |
   | Variable name / Binding name | `DB` |
   | D1 database | `norela` |

5. Si el binding se administra desde Wrangler, conserva los datos en `wrangler.jsonc` y publica el cambio desde el repositorio. Si se administra desde el panel y falta el enlace, usa **Add → D1 database bindings**, escribe `DB` y selecciona `norela`.
6. Vuelve a desplegar el proyecto para que el binding esté disponible en el nuevo despliegue.

Cloudflare admite ambos métodos de configuración. En este repositorio ya existe el archivo Wrangler; verifica que el despliegue lo esté leyendo y que el panel refleje la misma base. [Guía oficial de bindings D1 en Pages](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases).

La configuración actual define `DB` en el nivel general. Si utilizas despliegues de prueba o previews, configura una base separada para ellos cuando necesites aislar sus datos de producción.

## 4. Autenticar la terminal

Abre PowerShell en la carpeta del proyecto y ejecuta:

```powershell
cd "C:\Users\criti\Nextcloud\Documents\paginas\NORELA"
npm ci
npx wrangler login
npx wrangler whoami
npx wrangler d1 info norela
```

`wrangler login` abre el proceso de autorización en el navegador. Accede con la cuenta que tiene permisos sobre la base `norela` y sobre Pages. `whoami` permite revisar la cuenta conectada; `d1 info norela` consulta la información de la base.

Si aparece **You are not authenticated**, completa el inicio de sesión antes de ejecutar comandos remotos. El UUID de la base es un identificador, no una credencial de acceso.

## 5. Crear las tablas mediante migraciones

El repositorio contiene estas migraciones:

| Archivo | Qué configura |
| --- | --- |
| `0001_secretos.sql` | Tablas, índices, historial, límites de recompensas y validación de canjes. |
| `0002_campaign_messages.sql` | Mensajes personalizables de las campañas. |
| `0003_collection_limits.sql` | Límites por persona y tiempos de espera también para premios de colección. |

Primero consulta las migraciones pendientes en la base de Cloudflare:

```powershell
npx wrangler d1 migrations list norela --remote
```

Después aplica las pendientes:

```powershell
npm run db:remote
```

Ese script ejecuta:

```powershell
npx wrangler d1 migrations apply norela --remote
```

Comprueba de nuevo la lista. El resultado debe indicar que no quedan migraciones pendientes. D1 registra las aplicadas en `d1_migrations`, por lo que debes utilizar el sistema de migraciones para mantener ese historial. [Referencia oficial de migraciones](https://developers.cloudflare.com/d1/reference/migrations/).

La compilación y publicación de Pages y la aplicación de migraciones son pasos distintos. El comando `npm ci && npm run build` prepara el sitio; las tablas de la base remota se preparan con `npm run db:remote`.

## 6. Diferencia entre la base local y la remota

| Comando | Dónde actúa |
| --- | --- |
| `npm run db:local` | Copia local utilizada para desarrollar en tu computadora. |
| `npm run db:remote` | Base real `norela` alojada en Cloudflare. |

Las tres migraciones ya fueron comprobadas en local. Eso confirma que el esquema puede aplicarse, pero el estado de la base remota debe comprobarse con una cuenta autenticada mediante los comandos del apartado anterior.

## 7. Consultas para comprobar las tablas

Estas consultas son de lectura. Puedes ejecutarlas desde la terminal o pegar el SQL en la consola de la base `norela` en Cloudflare.

**Listar las tablas:**

```powershell
npx wrangler d1 execute norela --remote --command "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;"
```

Entre los resultados deben aparecer `campaigns`, `rewards`, `stickers`, `customers`, `coupons`, `redemptions`, `settings` y `d1_migrations`.

**Comprobar el estado general de las promociones:**

```powershell
npx wrangler d1 execute norela --remote --command "SELECT id, paused FROM settings;"
```

En una instalación nueva, la fila `id = 1` tiene `paused = 1`: las promociones comienzan pausadas. El administrador puede activarlas después de crear y revisar las campañas.

**Comprobar la columna añadida por la segunda migración:**

```powershell
npx wrangler d1 execute norela --remote --command "SELECT name FROM pragma_table_info('campaigns') WHERE name = 'messages';"
```

Debe devolver `messages`.

**Comprobar los controles de emisión y canje:**

```powershell
npx wrangler d1 execute norela --remote --command "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name IN ('coupon_limits', 'redemption_guard');"
```

Deben aparecer ambos triggers. La lista de migraciones permite comprobar, además, que se aplicó la versión de límites de colección de `0003_collection_limits.sql`.

## 8. Qué información almacena Norela

| Grupo | Tablas principales | Uso |
| --- | --- | --- |
| Configuración | `settings`, `campaigns`, `rewards`, `stickers` | Campañas, beneficios, ubicaciones NFC, horarios y límites. |
| Participantes | `customers`, `sessions`, `challenges` | Perfiles de navegador y sesiones; challenges conserva desafíos antiguos por compatibilidad. |
| Recompensas | `participations`, `coupons`, `qr_tokens`, `redemptions` | Participaciones, cupones, QR temporales y canjes únicos. |
| Pasaporte | `stamps`, `scans` | Sellos por ubicación e historial de encuentros. |
| Control | `employees`, `grants`, `nfc_nonces`, `rate_limits`, `audit` | Permisos, accesos, prevención de reutilización y registro de operaciones. |

La aplicación accede a D1 desde Pages Functions. El navegador solicita las operaciones a la API y el servidor valida el perfil del navegador, límites, disponibilidad y canje.

## 9. Publicar con la configuración correcta

En los ajustes de compilación de **`norela-am7`** conserva:

```text
Node.js: 24
Build command: npm ci && npm run build
Build output directory: dist
Root directory: raíz del repositorio
```

El archivo `.node-version` y `package.json` fijan Node 24. `.npmrc` incluye las herramientas de compilación y `package-lock.json` fija las versiones de las dependencias.

Una vez autenticada la terminal, aplicadas las migraciones y desplegado el proyecto, revisa en Cloudflare que el despliegue tenga el binding `DB` asociado a `norela`.

La conexión D1 es una parte de la configuración del apartado secreto. El acceso del personal necesita también las variables de Cloudflare Access descritas en [SECRETOS-NFC.md](SECRETOS-NFC.md#dependencias-y-configuración-inicial).

## 10. Problemas frecuentes

| Mensaje o situación | Qué revisar |
| --- | --- |
| `You are not authenticated` | Ejecuta `npx wrangler login` con la cuenta correcta. |
| Base no encontrada o acceso denegado | Comprueba cuenta, permisos, nombre `norela` y UUID en `wrangler.jsonc`. |
| Falta el binding `DB` | Revisa el enlace D1 del proyecto Pages y publica de nuevo la configuración. |
| `no such table` | Consulta y aplica las migraciones en la base **remota** seleccionada. |
| `table already exists` al migrar | Revisa las tablas existentes y `d1_migrations` para determinar si el esquema se creó manualmente antes de usar migraciones. |
| La base local funciona y la web falla | Comprueba por separado el binding, las migraciones remotas y las variables del servidor. |
| `Could not resolve jose` | Verifica que Pages ejecute `npm ci && npm run build` desde la raíz antes de compilar Functions. |
| La experiencia dice que las promociones están pausadas | Revisa `settings.paused` y la disponibilidad de campañas, recompensas y stickers desde el panel privado. |

Para consultar las opciones de Wrangler utilizadas aquí, puedes revisar la [referencia oficial de comandos D1](https://developers.cloudflare.com/d1/cli-commands/).
