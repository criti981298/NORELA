# Convenciones de arquitectura — NORELA

## 1. Principios
- Multipágina, semántica HTML5, sin SPA y sin build por defecto.
- Cada página vive en `pages/`, excepto la portada y el 404.
- CSS compartido en `assets/css/styles.css`; JS compartido en `assets/js/main.js`.
- Recursos estáticos organizados por tipo dentro de `assets/`.
- `data/` reserva datos estructurados y no constituye una API ni una base de datos.
- Rutas **relativas**: desde `index.html` usa `pages/...` y `assets/...`; desde `pages/*.html` usa `../assets/...` y `../index.html`.
- Las modificaciones se prueban localmente y luego se integran mediante GitHub; Cloudflare Pages publica `main`.

## 2. Páginas base
- Inicio: propuesta de valor y llamada al menú.
- Menú: contenido ilustrativo, precios por definir.
- Nosotros: presentación de la marca.
- Galería: marcadores para futuras fotografías.
- Contacto: campos informativos aún pendientes.
- 404: regreso al inicio.

## 3. Futuras extensiones
Se pueden agregar `assets/css/pages/`, `assets/js/pages/`, `components/` o una API por separado cuando exista una necesidad real. No introducir herramientas nuevas sin documentar su propósito, versión, comandos de instalación, variables de entorno y despliegue.

## 4. Checklist
[ ] Cambiar contenido de ejemplo  [ ] Colocar logo  [ ] Añadir imágenes optimizadas  [ ] Confirmar horarios y dirección  [ ] Confirmar precios  [ ] Revisar responsive  [ ] Verificar enlaces  [ ] Publicar en Pages.
