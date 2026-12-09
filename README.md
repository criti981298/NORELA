# NORELA — Sitio web de cafetería

## Arquitectura
Sitio estático **multipágina** con **HTML + CSS + JavaScript puro**, sin Node, frameworks, bundler ni compilación. Se diseñó para preservar el método de trabajo con repositorios GitHub y Cloudflare Pages usado en los sitios anteriores. Es una **base nueva**, no una copia exacta de un repositorio previo que no estaba adjunto.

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

La propuesta alternativa está en `pages/menu-2.html` y se abre desde **Menú 2** en la navegación. Conserva la carta original en `pages/menu.html` y usa estilos propios (`assets/css/menu-2.css`). Las fotografías alternan entre ambos bordes con movimiento automático; respeta movimiento reducido.

Para actualizar sus productos y precios desde `data/menu.json`, ejecuta `python scripts/build-menu-2.py`. La página generada funciona también al abrirla directamente, sin servidor ni compilación.

**Menú 3** está en `pages/menu-3.html`, con estilos independientes en `assets/css/menu-3.css`. Conserva los productos, precios y la asignación de fotos de Menú 2; utiliza versiones PNG de esas mismas fotos, recortadas sin fondo, en `assets/img/menu-3/`. Se conservan los PNG y se sirven copias WebP optimizadas cuando el navegador las admite. Las imágenes alternan entre ambos costados y se animan automáticamente, respetando movimiento reducido.

El mapa entre originales y PNG está en `docs/menu-3-imagenes.json`. Para regenerar la página, ejecuta `python scripts/build-menu-3.py` después de actualizar Menú 2. El procesamiento de fotos es opcional para desarrollo: `scripts/prepare-menu-3-images.py` requiere `rembg[cpu]` y Pillow, y no se ejecuta en el navegador ni al publicar la web. Los originales permanecen intactos.

Los menús 2 y 3 abren con los mismos cinco especiales de la primera carta. La selección se lee del apartado `#favoritos` de `pages/menu.html`; los nombres, descripciones, precios y fotografías salen de `data/menu.json`. Para actualizarlos, ejecuta primero `python scripts/build-menu-2.py` y después `python scripts/build-menu-3.py`. Los especiales se incluyen también en la descarga en PDF.

## Descarga de las cartas en PDF

Los tres menús generan su PDF al pulsar **Descargar carta en PDF**, con el ancho de pantalla actual, las fotografías y las fuentes de la página. El nombre identifica el menú y la distribución: `Norela-Menu-1-PC.pdf`, `Norela-Menu-2-Celular.pdf` o `Norela-Menu-2-Tablet.pdf`. La captura incluye únicamente las categorías de la carta (productos, imágenes, descripciones y precios), sin portada, navegación, frases decorativas, botones de descarga ni pie de página. Conserva el estado abierto o cerrado de las descripciones.

Esta función necesita servir la página por HTTP/HTTPS (usa el servidor local indicado arriba o el sitio publicado), para leer las imágenes y las fuentes. El proceso ocurre en el navegador y muestra su progreso. Las dependencias se cargan al pulsar el botón y están incluidas en `assets/js/vendor/`, sin servicios externos: html-to-image 1.11.13 y jsPDF 4.2.1, con sus licencias MIT. La lógica compartida está en `assets/js/menu-pdf.js` y sus estilos en `assets/css/menu-pdf.css`.

## Publicación en Cloudflare Pages + GitHub
1. Crea un repositorio GitHub, por ejemplo `norela`, y sube **el contenido de esta carpeta** a la raíz del repositorio.
2. Cloudflare > Workers & Pages > Crear > Pages > Conectar con Git.
3. Selecciona el repositorio y rama `main`.
4. **Framework preset:** Ninguno. **Comando de compilación:** dejar vacío. **Directorio de salida:** `/` (raíz del repositorio; en interfaces que no acepten `/`, usa `.`).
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
