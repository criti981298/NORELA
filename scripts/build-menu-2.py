"""Regenera la segunda carta estática: python scripts/build-menu-2.py."""
import json
import re
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'data/menu.json').read_text(encoding='utf-8'))
original = (ROOT / 'pages/menu.html').read_text(encoding='utf-8')


class SpecialNames(HTMLParser):
    """La selección de especiales es la misma que ya aparece en la primera carta."""
    def __init__(self):
        super().__init__()
        self.names = []
        self.heading = None

    def handle_starttag(self, tag, attrs):
        if tag == 'h3':
            self.heading = []

    def handle_data(self, text):
        if self.heading is not None:
            self.heading.append(text)

    def handle_endtag(self, tag):
        if tag == 'h3' and self.heading is not None:
            self.names.append(''.join(self.heading).strip())
            self.heading = None


special_section = re.search(r'<section\b[^>]*\bid="favoritos"[^>]*>(.*?)</section>', original, re.S)
if not special_section:
    raise ValueError('No se encontró la selección de especiales en Menú 1.')
special_names = SpecialNames()
special_names.feed(special_section[1])
products_by_name = {product['nombre']: product for category in data['categorias'] for product in category['productos']}
specials = [products_by_name[name] for name in special_names.names]
if not specials or any(not product.get('imagen') for product in specials):
    raise ValueError('Los especiales deben tener una fotografía en data/menu.json.')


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
header = re.sub(r'<a href="menu-[23].html"[^>]*>Menú [23]</a>', '', header)
header = header.replace('<a href="nosotros.html">', '<a href="menu-2.html" aria-current="page">Menú 2</a><a href="menu-3.html">Menú 3</a><a href="nosotros.html">')
footer = re.search(r'<footer class="footer">.*?</footer>', original, re.S).group()
parts = [f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Descubre otra forma de saborear Norela: una carta editorial con café, antojos y pequeños placeres.">
<meta name="theme-color" content="#f8f5ee"><title>Menú 2 | Norela · Sabores del alma</title>
<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" as="font" href="../assets/fonts/higuen-regular.woff2" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/styles.css?v=20261204-menu3-final">
<link rel="stylesheet" href="../assets/css/menu-2.css?v=20261203-pdf">
<link rel="stylesheet" href="../assets/css/menu-specials.css?v=20261209">
<script defer src="../assets/js/main.js?v=20261208-film"></script>
<link rel="stylesheet" href="../assets/css/menu-pdf.css?v=20261203-solo-carta"><script defer src="../assets/js/menu-pdf.js?v=20261204-menu3-final"></script>
<link rel="stylesheet" href="../assets/css/chapter-immersion.css?v=20261208-mobile"><script defer src="../assets/js/home-motion.js?v=20261208-mobile"></script><script defer src="../assets/js/chapter-immersion.js?v=20261208-mobile"></script>
</head>
<body class="chapter-page immersive-page menu-two">
<a class="skip" href="#contenido">Ir al contenido</a>
{header}
<main id="contenido">
<header class="m2-hero chapter-intro">
<div class="m2-hero-photo m2-hero-photo--left" aria-hidden="true">{photo('assets/img/menu/croissant.jpg', eager=True)}</div>
<div class="m2-hero-copy">
<p class="m2-label">Norela · Sabores del alma / Menú 2</p>
<h1>Antojos que<i>enamoran.</i></h1>
<p>Un poquito de todo.<br>Un momento solo para ti.</p>
<h2 class="m2-mobile-title">Menú</h2>
<a class="m2-specials-link" href="#favoritos">Descubrir especiales <span aria-hidden="true">↓</span></a>
</div>
<div class="m2-hero-photo m2-hero-photo--right" aria-hidden="true">{photo('assets/img/menu/matcha.jpg', 'style="--delay:-5s;--duration:11s"', True)}</div>
<span class="m2-handwritten">aquí se disfruta<br>sin prisa.</span>
<p class="m2-edition m2-label">La carta · Norela</p>
</header>
<div class="m2-catalog">
''']
parts.append(f'''<section class="m2-category m2-specials" id="favoritos" aria-labelledby="m2-title-favoritos">
<header class="m2-category-heading m2-special-heading"><div>
<p class="m2-label">Hechos en Norela · {len(specials)} especiales</p>
<h2 id="m2-title-favoritos">Nuestros <i>especiales.</i></h2></div>
<p class="m2-special-intro">Una selección de los sabores que hacen especial a Norela.</p></header>
<div class="m2-products">''')
for index, product in enumerate(specials):
    name = escape(product['nombre'])
    price = f'${product["precio"]:.2f} <small>MXN</small>' if product['precio'] is not None else 'Consulta en tienda'
    parts.append(f'''<article class="m2-product m2-special-product" aria-labelledby="m2-special-{index}">
<figure class="m2-photo" aria-label="Fotografía de {name}">
{photo(product['imagen'], f'style="--delay:-{index * 1.3:.1f}s;--duration:{10 + index % 3}s"')}</figure>
<div class="m2-copy"><p class="m2-product-number">Especial de la casa / {index + 1:02}</p>
<h3 id="m2-special-{index}">{name}</h3><p>{escape(product['descripcion'])}</p>
<div class="m2-price">{price}</div></div>
</article>''')
parts.append('</div></section>')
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
<div><button type="button" data-menu-pdf>Descargar carta en PDF ↓</button></div>
</section>
</main>
{footer}
</body></html>''')
(ROOT / 'pages/menu-2.html').write_text('\n'.join(parts), encoding='utf-8')
print(f'Menú 2: {len(specials)} especiales y {sum(len(c["productos"]) for c in data["categorias"])} productos de la carta en {len(data["categorias"])} categorías.')
