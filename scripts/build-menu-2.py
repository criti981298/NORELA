"""Regenera la segunda carta estática: python scripts/build-menu-2.py."""
import json
import re
from html import escape
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'data/menu.json').read_text(encoding='utf-8'))
original = (ROOT / 'pages/menu.html').read_text(encoding='utf-8')


def url(path):
    return '../' + quote(path, safe='/')


def photo(path, extra='', eager=False):
    loading = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return f'<div class="m2-drift" {extra}><img src="{url(path)}" alt="" {loading} decoding="async"></div>'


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
header = header.replace('href="menu.html" aria-current="page"', 'href="menu.html"')
header = header.replace('<a href="nosotros.html">', '<a href="menu-2.html" aria-current="page">Menú 2</a><a href="nosotros.html">')
footer = re.search(r'<footer class="footer">.*?</footer>', original, re.S).group()
options = ''.join(f'<option value="{c["id"]}">{escape(c["nombre"])}</option>' for c in data['categorias'])
parts = [f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Descubre otra forma de saborear Norela: una carta editorial con café, antojos y pequeños placeres.">
<meta name="theme-color" content="#f8f5ee"><title>Menú 2 | Norela · Sabores del alma</title>
<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" as="font" href="../assets/fonts/higuen-regular.woff2" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/styles.css?v=20261202-iconos-linea">
<link rel="stylesheet" href="../assets/css/menu-2.css?v=20261203">
<script defer src="../assets/js/main.js?v=20261202-sin-emojis"></script>
<script defer src="../assets/js/menu-2.js?v=20261203"></script>
</head>
<body class="chapter-page menu-two">
<a class="skip" href="#contenido">Ir al contenido</a>
{header}
<main id="contenido">
<header class="m2-hero chapter-intro">
<div class="m2-hero-photo m2-hero-photo--left" aria-hidden="true">{photo('assets/img/menu/croissant.jpg', eager=True)}</div>
<div class="m2-hero-copy">
<p class="m2-label">Norela · Sabores del alma / Menú 2</p>
<h1>Antojos que<i>enamoran.</i></h1>
<p>Un poquito de todo.<br>Un momento solo para ti.</p>
<div class="m2-hero-links"><a href="#entradas">Descubre la carta ↓</a><a href="menu.html">Ver el menú original ↗</a></div>
</div>
<div class="m2-hero-photo m2-hero-photo--right" aria-hidden="true">{photo('assets/img/menu/matcha.jpg', 'style="--delay:-5s;--duration:11s"', True)}</div>
<span class="m2-handwritten">aquí se disfruta<br>sin prisa.</span>
<p class="m2-edition m2-label">La carta · Norela</p>
</header>
<nav class="m2-category-bar" aria-label="Explorar la carta">
<span class="m2-label">¿Qué se te antoja?</span>
<label class="sr-only" for="m2-category">Ir a una categoría</label>
<select id="m2-category">{options}</select>
</nav>
<div class="m2-catalog">
''']
for number, category in enumerate(data['categorias'], 1):
    cid = category['id']
    parts.append(f'''<section class="m2-category" id="{cid}" aria-labelledby="m2-title-{cid}">
<header class="m2-category-heading"><span aria-hidden="true">{number:02}</span><div>
<p class="m2-label">{'De nuestra cocina' if number <= 6 else 'Algo para brindar'} · {len(category['productos'])} antojos</p>
<h2 id="m2-title-{cid}">{escape(category['nombre'])}</h2>
<p>{escape(category['nota'])}</p></div></header>
<div class="m2-products">''')
    for index, product in enumerate(category['productos']):
        real = bool(product.get('imagen'))
        choices = fallbacks.get(cid, ['limonada'])
        path = product.get('imagen') or f'assets/img/menu/{choices[index % len(choices)]}.jpg'
        if cid == 'nights' and not real:
            path = ['assets/img/marca/bebida roja para decorar pagina.jpeg', 'assets/img/marca/yola bella.jpeg', 'assets/img/marca/pheli.jpeg', 'assets/img/marca/bebidas.jpeg'][index % 4]
        price = f'${product["precio"]:.2f} <small>MXN</small>' if product['precio'] is not None else 'Consulta en tienda'
        description = f'<p>{escape(product["descripcion"])}</p>' if product.get('descripcion') else ''
        availability = f'<span class="m2-availability">{escape(product["disponibilidad"])}</span>' if product.get('disponibilidad') else ''
        reference = '' if real else '<figcaption>Imagen de referencia</figcaption>'
        name = escape(product['nombre'])
        parts.append(f'''<article class="m2-product" aria-labelledby="m2-{cid}-{index}">
<figure class="m2-photo" aria-label="{'Fotografía de ' + name if real else 'Imagen ilustrativa para ' + name}">
{photo(path, f'style="--delay:-{(index * 1.7 + number) % 9:.1f}s;--duration:{8 + index % 4}s"')}{reference}</figure>
<div class="m2-copy"><p class="m2-product-number">{number:02} / {index + 1:02}</p>
<h3 id="m2-{cid}-{index}">{name}</h3>{description}{availability}<div class="m2-price">{price}</div></div>
</article>''')
    parts.append('</div></section>')
    if cid == 'acompanar':
        parts.append('<aside class="m2-quote"><p>Hay pausas que saben<br><i>a algo bonito.</i></p><span>el siguiente sorbo es tuyo.</span></aside>')
parts.append(f'''</div>
<section class="m2-colophon" aria-label="Acerca de la carta">
<p>Todos los precios están en pesos mexicanos. Algunas imágenes son ilustrativas. Pregunta en tienda por disponibilidad y sabores de temporada.</p>
<div><a href="../MARCA/menu.pdf" download="Menu-Norela.pdf">Descargar carta en PDF ↓</a><a href="menu.html">Explorar el menú original ↗</a></div>
</section>
<section class="m2-quote"><p>El mejor ingrediente<br>es <i>compartirlo.</i></p><a class="text-link" href="contacto.html">Nos vemos en Norela ↗</a></section>
</main>
{footer}
<button class="m2-motion" type="button" aria-label="Pausar animaciones" aria-pressed="false">
<svg class="m2-pause" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4v12M13 4v12"/></svg>
<svg class="m2-play" viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6Z"/></svg>
</button>
</body></html>''')
(ROOT / 'pages/menu-2.html').write_text('\n'.join(parts), encoding='utf-8')
print(f'Menú 2: {len(data["categorias"])} categorías y {sum(len(c["productos"]) for c in data["categorias"])} productos generados.')
