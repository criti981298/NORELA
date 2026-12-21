# NORELA — Sitio web de cafetería

## Arquitectura
Sitio público **multipágina** con **HTML + CSS + JavaScript puro**. La navegación pública sigue siendo estática. **Los secretos de Norela** agrega un módulo independiente con Cloudflare Pages Functions, D1 y una compilación de sus dos entradas JavaScript. No aparece en la navegación, el footer ni un sitemap.

```text
NORELA/
├── index.html
├── 404.html
├── pages/
│   ├── menu.html
│   ├── nosotros.html
│   ├── galeria.html
│   └── contacto.html
├── assets/
│   ├── css/styles.css
│   ├── js/main.js
│   ├── img/favicon.svg y README.md
│   ├── fonts/README.md
│   └── icons/README.md
├── data/menu.json
├── docs/ARQUITECTURA.md
├── _headers
├── robots.txt
├── .gitignore
└── .editorconfig
```

## Vista local
Abre `index.html` en tu navegador; para una vista más fiel usa un servidor local: `python -m http.server 8000` y visita `http://localhost:8000/`.

## Carta definitiva

La única carta está en `pages/menu.html`, bajo **El menú** en toda la navegación. Conserva el diseño elegido del antiguo menú 3: fotografías sin fondo, composición editorial y movimiento suave. **Nuestros especiales** utiliza el fondo verde olivo de la segunda propuesta, con textos claros y acentos cálidos.

Para actualizar productos y precios, edita `data/menu.json` y ejecuta `python scripts/build-menu.py`. La lista `especiales` del mismo archivo define la selección de la casa; el generador no necesita las cartas descartadas. La página funciona también al abrirla directamente, sin servidor ni compilación.

Los estilos de la carta permanecen en `assets/css/menu-3.css` y `assets/css/menu-specials.css`. Las fotografías se sirven en WebP con respaldo PNG desde `assets/img/menu-3/`; su relación con los originales está en `docs/menu-3-imagenes.json`. El procesamiento opcional `scripts/prepare-menu-3-images.py` consulta ese registro y los datos de la carta, y requiere `rembg[cpu]` y Pillow. No se ejecuta al publicar ni en el navegador.

Las antiguas direcciones `pages/menu-2.html` y `pages/menu-3.html` solo redirigen a la carta final y conservan los enlaces a sus categorías.

## Descarga de la carta en PDF

**Descargar carta en PDF** genera la carta con el ancho de pantalla actual, sus fotografías, fuentes y especiales. El archivo se llama `Norela-Menu-PC.pdf`, `Norela-Menu-Celular.pdf` o `Norela-Menu-Tablet.pdf`. Incluye únicamente las categorías y los productos, sin portada, navegación, frases decorativas ni pie de página.

Esta función necesita servir la página por HTTP/HTTPS (usa el servidor local indicado arriba o el sitio publicado), para leer las imágenes y las fuentes. El proceso ocurre en el navegador y muestra su progreso. Las dependencias se cargan al pulsar el botón y están incluidas en `assets/js/vendor/`, sin servicios externos: html-to-image 1.11.13 y jsPDF 4.2.1, con sus licencias MIT. La lógica compartida está en `assets/js/menu-pdf.js` y sus estilos en `assets/css/menu-pdf.css`.

## Publicación en Cloudflare Pages + GitHub
1. Crea un repositorio GitHub, por ejemplo `norela`, y sube **el contenido de esta carpeta** a la raíz del repositorio.
2. Cloudflare > Workers & Pages > Crear > Pages > Conectar con Git.
3. Selecciona el repositorio y rama `main`.
4. **Framework preset:** Ninguno. **Comando de compilación:** `npm ci && npm run build`. **Directorio de salida:** `dist`. La versión de Node se fija en `.node-version` y `package.json`; `.npmrc` incluye las herramientas de compilación aunque el entorno use `NODE_ENV=production`. El servidor, las migraciones, las pruebas y los archivos de configuración no se copian al contenido público.
5. Despliega. Cloudflare entregará `index.html` como página principal y las rutas `pages/*.html`.
6. El dominio personalizado y la integración de formularios se configuran en etapas posteriores.

## Pendiente antes de producción
- Sustituir fotografías de referencia por fotografías propias. Logo e identidad visual ya incorporados.
- Sustituir texto de muestra, ubicación, horarios, teléfonos, redes y precios.
- Conectar funcionalidades adicionales solo después de definir requisitos (formulario, reservaciones, pedidos, CMS, base de datos).
- Verificar SEO, rendimiento, accesibilidad y enlaces después de agregar contenido real.

Los botones actuales son navegación real; **no** hay formularios simulados, compras ficticias ni enlaces inventados.

## Diseño editorial
Identidad aplicada a las cinco páginas con la paleta y el logo de `MARCA/`. Consulta `docs/DISENO.md` para colores, tipografía, contenido pendiente y verificaciones. Los créditos visuales y licencias están en `assets/img/README.md` y `assets/fonts/`.

## Decoración de temporada

El único interruptor está en `assets/js/seasonal-config.js`: cambia `enabled: true` a `enabled: false` para quitar tanto la nevada como la nieve acumulada en las cinco páginas. Guarda y recarga la página (publica el cambio si estás viendo el sitio en línea).

La implementación está aislada en `assets/js/seasonal.js` y `assets/css/seasonal.css`; con el interruptor apagado no se carga ese CSS ni se agregan adornos. La nevada respeta la preferencia de movimiento reducido del sistema. No hay botón flotante de pausa.

## Momentos en video

`pages/galeria.html` presenta cuatro videos verticales alojados en el R2 público de Norela: `CenaRomantica.mp4`, `PlaticaChismesitoConCafe.mp4`, `Saxsofon2.mp4` y `ParejaDisfutando.mp4`. La cena usa una versión local optimizada de ida y vuelta a media velocidad (`assets/video/cena-romantica-ida-vuelta.mp4`), derivada del mismo original y sin pista de audio. El primer clip carga desde el HTML; los siguientes se precargan una pantalla antes de aparecer. En celular arrancan al entrar unos pocos píxeles y pueden coincidir brevemente el clip saliente y el entrante. Los videos fuera de pantalla y los de una pestaña oculta se pausan. Todos permanecen silenciados, sin botones de reproducción o pausa. Con movimiento reducido, se muestran los fotogramas estáticos. En celular, los cuatro momentos conservan el video de fondo a todo el ancho y texto claro integrado. En escritorio, cada `.moment-film` ocupa una escena completa: el video cubre media pantalla y un degradado lo funde con el fondo cálido de la mitad donde se lee el texto. Los videos alternan derecha e izquierda; los momentos futuros heredan la misma composición. La apertura, en todos los dispositivos, integra el título y la invitación sobre una fotografía de ambiente de `MARCA/Lugar/AtardecerEnSofa.jpg`, optimizada en `assets/img/momentos/norela-atardecer-sofa.webp`, con profundidad suave y una guía animada de scroll. Ningún apartado retiene el desplazamiento.

El bucle de cena se regenera con `python scripts/prepare-cena-loop.py` (requiere FFmpeg).

La presentación está en `assets/css/moments-film.css` y el control de reproducción en `assets/js/moments-film.js`. Los fotogramas de espera de `assets/img/momentos/` provienen de los mismos videos. La carta también carga el interruptor navideño existente; sus adornos se conservan al regenerarla con `python scripts/build-menu.py`.

## Los secretos de Norela

El cliente toca el sobre y recibe su código de promoción, con nombre opcional y sin SMS ni correo. El perfil se conserva en ese navegador; otro dispositivo o el borrado de cookies puede permitir participar de nuevo, sujeto a los cupos globales. La experiencia NFC se sirve exclusivamente en `/secreto/{identificador}`; el equipo trabaja en `/privado/secretos`. No hay campañas, premios ni descuentos de ejemplo en producción. La base inicia con las promociones pausadas y los accesos del equipo se rechazan hasta configurar autenticación.

Consulta [la guía de instalación, seguridad y operación](docs/SECRETOS-NFC.md) para crear la base D1, aplicar las migraciones, configurar el acceso del equipo mediante Cloudflare Access, configurar las credenciales privadas y programar los stickers. La implementación está en `server/`, `functions/`, `migrations/`, `assets/css/secretos.css` y `assets/js/secretos*.js`.

Validación local: `npm ci`, `npm test`, `npm run check`, `npm run build`. Para iniciar Functions: configura `.dev.vars` desde `.dev.vars.example`, ejecuta `npm run db:local` y después `npm run dev`. El servidor HTTP estático habitual permite revisar el sitio público, pero no reemplaza el backend de los secretos.
