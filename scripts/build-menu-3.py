"""Genera Menú 3 con los mismos productos y fotos de Menú 2, recortadas sin fondo."""
import json
import re
from pathlib import Path
from urllib.parse import quote, unquote

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / 'docs/menu-3-imagenes.json').read_text(encoding='utf-8'))
images = {item['original']: item['path'] for item in manifest['images']}
source = (ROOT / 'pages/menu-2.html').read_text(encoding='utf-8')
source = source.replace('menu-two', 'menu-three').replace('m2-', 'm3-')
source = source.replace('Menú 2 |', 'Menú 3 |').replace('/ Menú 2</p>', '/ Menú 3</p>')
source = source.replace('menu-2.css?v=20261203-pdf', 'menu-3.css?v=20261204-menu3-final')
source = source.replace('href="menu-2.html" aria-current="page"', 'href="menu-2.html"')
source = re.sub(r'<a href="menu-3.html"[^>]*>Menú 3</a>', '', source)
source = source.replace('<a href="nosotros.html">', '<a href="menu-3.html" aria-current="page">Menú 3</a><a href="nosotros.html">')
source = source.replace('<body class="chapter-page immersive-page menu-three">', '<body class="chapter-page immersive-page menu-three" data-menu-number="3">')


def replace_image(match):
    original = unquote(match[1]).removeprefix('../')
    target = images.get(original)
    if not target:
        raise ValueError(f'Falta el recorte de {original}')
    if not (ROOT / target).is_file():
        raise FileNotFoundError(target)
    return 'src="../' + quote(target, safe='/') + '"'


source = re.sub(r'src="(\.\./assets/img/[^"]+)"', replace_image, source)


def picture(match):
    tag = match[0]
    src = re.search(r'src="([^"]+)"', tag)[1]
    webp = Path(unquote(src).removeprefix('../')).with_suffix('.webp')
    if not (ROOT / webp).is_file():
        return tag
    return f'<picture><source type="image/webp" srcset="../{quote(webp.as_posix(), safe="/")}">{tag}</picture>'


source = re.sub(r'<img\b[^>]*src="\.\./assets/img/menu-3/[^"]+"[^>]*>', picture, source)
(ROOT / 'pages/menu-3.html').write_text(source, encoding='utf-8')
presentation_count = source.count('<article class="m3-product')
print(f'Menú 3 generado: {presentation_count} presentaciones, incluidos los especiales, con los recortes de Menú 2.')
