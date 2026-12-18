"""Regenera la carta final: python scripts/build-menu.py."""
import json
import re
from html import escape
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'data/menu.json').read_text(encoding='utf-8'))
original = (ROOT / 'pages/menu.html').read_text(encoding='utf-8')


products_by_name = {product['nombre']: product for category in data['categorias'] for product in category['productos']}
specials = [products_by_name[name] for name in data['especiales']]
if not specials or any(not product.get('imagen') for product in specials):
    raise ValueError('Los especiales deben tener una fotografía en data/menu.json.')


def url(path):
    return '../' + quote(path, safe='/')


manifest = json.loads((ROOT / 'docs/menu-3-imagenes.json').read_text(encoding='utf-8'))
images = {item['original']: item for item in manifest['images']}


def photo(path, extra='', eager=False):
    asset = images[path]
    target = asset['path']
    if not (ROOT / target).is_file():
        raise FileNotFoundError(target)
    loading = 'fetchpriority="high"' if eager else 'loading="lazy"'
    image = f'<img src="{url(target)}" alt="" {loading} decoding="async">'
    webp = asset.get('webp')
    if webp and (ROOT / webp).is_file():
        image = f'<picture><source type="image/webp" srcset="{url(webp)}">{image}</picture>'
    return f'<div class="m3-drift" {extra}>{image}</div>'


fallbacks = {
    'entradas': ['panini', 'sandwich', 'aguacate'],
    'salados': ['panini', 'bagel', 'sandwich', 'aguacate', 'croissant'],
    'temporada': ['sandwich', 'panini', 'bagel'],
    'pastas': ['panini', 'aguacate'],
    'bambinos': ['sandwich', 'panini', 'bagel'],
    'acompanar': ['croissant', 'postre-temporada', 'cheesecake', 'brownie', 'pan-dia'],
    'frappes': ['limonada', 'chocolate', 'moka', 'cold-brew', 'matcha'],
    'cafe': ['americano', 'latte', 'capuchino', 'capuchino', 'latte', 'chai'],
    'frios': ['cold-brew', 'limonada', 'latte', 'moka', 'cold-brew', 'chocolate', 'matcha'],
    'nights': ['cold-brew', 'limonada', 'moka'],
}
header = re.search(r'<header class="site-header">.*?</header>', original, re.S).group()
footer = re.search(r'<footer class="footer">.*?</footer>', original, re.S).group()
parts = [f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Descubre los sabores de Norela: una carta editorial con café, antojos y pequeños placeres.">
<meta name="theme-color" content="#f8f5ee"><title>El menú | Norela · Sabores del alma</title>
<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" as="font" href="../assets/fonts/higuen-regular.woff2" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/styles.css?v=20261204-menu3-final">
<link rel="stylesheet" href="../assets/css/menu-3.css?v=20261204-menu3-final">
<link rel="stylesheet" href="../assets/css/menu-specials.css?v=20261214-unico">
<script defer src="../assets/js/main.js?v=20261208-film"></script>
<script defer src="../assets/js/seasonal-config.js?v=20261202"></script><script defer src="../assets/js/seasonal.js?v=momentos-menu"></script>
<link rel="stylesheet" href="../assets/css/menu-pdf.css?v=20261203-solo-carta"><script defer src="../assets/js/menu-pdf.js?v=20261214-unico"></script>
<link rel="stylesheet" href="../assets/css/chapter-immersion.css?v=20261214-unico"><script defer src="../assets/js/home-motion.js?v=20261208-mobile"></script><script defer src="../assets/js/chapter-immersion.js?v=20261214-unico"></script>
</head>
<body class="chapter-page immersive-page menu-three">
<a class="skip" href="#contenido">Ir al contenido</a>
{header}
<main id="contenido">
<header class="m3-hero chapter-intro">
<div class="m3-hero-photo m3-hero-photo--left" aria-hidden="true">{photo('assets/img/menu/croissant.jpg', eager=True)}</div>
<div class="m3-hero-copy">
<p class="m3-label">Norela · Sabores del alma / El menú</p>
<h1>Antojos que<i>enamoran.</i></h1>
<p>Un poquito de todo.<br>Un momento solo para ti.</p>
<h2 class="m3-mobile-title">Menú</h2>
<a class="m3-specials-link" href="#favoritos">Descubrir especiales <span aria-hidden="true">↓</span></a>
</div>
<div class="m3-hero-photo m3-hero-photo--right" aria-hidden="true">{photo('assets/img/menu/matcha.jpg', 'style="--delay:-5s;--duration:11s"', True)}</div>
<span class="m3-handwritten">aquí se disfruta<br>sin prisa.</span>
<p class="m3-edition m3-label">La carta · Norela</p>
</header>
<div class="m3-catalog">
''']
parts.append(f'''<section class="m3-category m3-specials" id="favoritos" aria-labelledby="m3-title-favoritos">
<header class="m3-category-heading m3-special-heading"><div>
<p class="m3-label">Hechos en Norela · {len(specials)} especiales</p>
<h2 id="m3-title-favoritos">Nuestros <i>especiales.</i></h2></div>
<p class="m3-special-intro">Una selección de los sabores que hacen especial a Norela.</p></header>
<div class="m3-products">''')
for index, product in enumerate(specials):
    name = escape(product['nombre'])
    price = f'${product["precio"]:.2f} <small>MXN</small>' if product['precio'] is not None else 'Consulta en tienda'
    parts.append(f'''<article class="m3-product m3-special-product" aria-labelledby="m3-special-{index}">
<figure class="m3-photo" aria-label="Fotografía de {name}">
{photo(product['imagen'], f'style="--delay:-{index * 1.3:.1f}s;--duration:{10 + index % 3}s"')}</figure>
<div class="m3-copy"><p class="m3-product-number">Especial de la casa / {index + 1:02}</p>
<h3 id="m3-special-{index}">{name}</h3><p>{escape(product['descripcion'])}</p>
<div class="m3-price">{price}</div></div>
</article>''')
parts.append('</div></section>')
for number, category in enumerate(data['categorias'], 1):
    cid = category['id']
    parts.append(f'''<section class="m3-category" id="{cid}" aria-labelledby="m3-title-{cid}">
<header class="m3-category-heading"><span aria-hidden="true">{number:02}</span><div>
<p class="m3-label">{'De nuestra cocina' if number <= 6 else 'Algo para brindar'} · {len(category['productos'])} antojos</p>
<h2 id="m3-title-{cid}">{escape(category['nombre'])}</h2>
<p>{escape(category['nota'])}</p></div></header>
<div class="m3-products">''')
    for index, product in enumerate(category['productos']):
        real = bool(product.get('imagen'))
        choices = fallbacks.get(cid, ['limonada'])
        path = product.get('imagen') or f'assets/img/menu/{choices[index % len(choices)]}.jpg'
        if cid == 'nights' and not real:
            path = ['assets/img/marca/bebida roja para decorar pagina.jpeg', 'assets/img/marca/yola bella.jpeg', 'assets/img/marca/pheli.jpeg', 'assets/img/marca/bebidas.jpeg'][index % 4]
        price = f'${product["precio"]:.2f} <small>MXN</small>' if product['precio'] is not None else 'Consulta en tienda'
        description = f'<p>{escape(product["descripcion"])}</p>' if product.get('descripcion') else ''
        availability = f'<span class="m3-availability">{escape(product["disponibilidad"])}</span>' if product.get('disponibilidad') else ''
        reference = '' if real else '<figcaption>Imagen de referencia</figcaption>'
        name = escape(product['nombre'])
        parts.append(f'''<article class="m3-product" aria-labelledby="m3-{cid}-{index}">
<figure class="m3-photo" aria-label="{'Fotografía de ' + name if real else 'Imagen ilustrativa para ' + name}">
{photo(path, f'style="--delay:-{(index * 1.7 + number) % 9:.1f}s;--duration:{8 + index % 4}s"')}{reference}</figure>
<div class="m3-copy"><p class="m3-product-number">{number:02} / {index + 1:02}</p>
<h3 id="m3-{cid}-{index}">{name}</h3>{description}{availability}<div class="m3-price">{price}</div></div>
</article>''')
    parts.append('</div></section>')
    if cid == 'acompanar':
        parts.append('<aside class="m3-quote"><p>Hay pausas que saben<br><i>a algo bonito.</i></p><span>el siguiente sorbo es tuyo.</span></aside>')
parts.append(f'''</div>
<section class="m3-colophon" aria-label="Acerca de la carta">
<p>Todos los precios están en pesos mexicanos. Algunas imágenes son ilustrativas. Pregunta en tienda por disponibilidad y sabores de temporada.</p>
<div><button type="button" data-menu-pdf>Descargar carta en PDF ↓</button></div>
</section>
</main>
{footer}
</body></html>''')
(ROOT / 'pages/menu.html').write_text('\n'.join(parts), encoding='utf-8')
print(f'Carta de Norela: {len(specials)} especiales y {sum(len(c["productos"]) for c in data["categorias"])} productos de la carta en {len(data["categorias"])} categorías.')
