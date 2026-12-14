"""Recorte local de fotos existentes. Dependencias opcionales: rembg[cpu], Pillow.

No genera alimentos nuevos ni modifica los originales. Los recortes incluyen alfa real.
Ejecutar antes de build-menu.py cuando se cambien las fotos de la carta.
"""
import json
import os
import re
import unicodedata
from pathlib import Path

os.environ.setdefault('OMP_NUM_THREADS', '4')
# Este flujo usa la máscara del modelo, sin matting: no necesita compilar Numba.
os.environ.setdefault('NUMBA_DISABLE_JIT', '1')
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rembg import new_session, remove
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
output = ROOT / 'assets/img/menu-3'
output.mkdir(parents=True, exist_ok=True)
session = new_session('u2net')
manifest_path = ROOT / 'docs/menu-3-imagenes.json'
existing = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {'images': []}
data = json.loads((ROOT / 'data/menu.json').read_text(encoding='utf-8'))
originals = sorted({item['original'] for item in existing['images']} |
                   {product['imagen'] for category in data['categorias']
                    for product in category['productos'] if product.get('imagen')})
preserved = {item['original']: item for item in existing['images'] if item.get('mode') == 'background-extraction'}
manifest = {'method': 'Fotos existentes con fondo eliminado. Recortes locales autorizados (U2Net y máscaras de silueta), más recortes de fondo ya preparados con la herramienta integrada. No se usan las propuestas de productos nuevos.', 'images': []}

for original in originals:
    path = Path(original)
    slug = unicodedata.normalize('NFKD', path.stem).encode('ascii', 'ignore').decode().lower()
    slug = re.sub(r'[^a-z0-9]+', '-', slug).strip('-')
    target = output / f'{path.parent.name}-{slug}.png'
    if original in preserved and target.exists():
        Image.open(target).save(target.with_suffix('.webp'), quality=90, method=4)
        preserved[original]['webp'] = target.with_suffix('.webp').relative_to(ROOT).as_posix()
        manifest['images'].append(preserved[original])
        continue
    image = Image.open(ROOT / original).convert('RGB')
    # En esta composición se conserva el croissant completo de la misma foto;
    # la caja decorativa y los otros panes recortados no forman parte del producto.
    if path.name == 'croasan y pan.jpeg':
        image = image.crop((570, 270, 1200, 830))
    if path.name == 'norela fries.jpeg':
        # Ambos platos están cortados por los bordes de la foto original.
        # Una máscara de su contorno conserva las papas y retira solo la madera.
        mask = Image.new('L', image.size, 0)
        draw = ImageDraw.Draw(mask)
        contours = [
            [(0,52),(95,85),(182,132),(280,212),(360,310),(426,420),(487,556),(525,710),(544,860),(531,1020),(492,1179),(430,1309),(342,1418),(235,1505),(102,1577),(0,1600)],
            [(1200,32),(1114,63),(1000,115),(882,202),(777,318),(692,459),(626,615),(591,785),(591,962),(625,1141),(689,1300),(774,1436),(876,1544),(978,1600),(1200,1600)],
        ]
        for contour in contours:
            draw.polygon([(round(x*image.width/1200),round(y*image.height/1600)) for x,y in contour], fill=255)
        result = image.convert('RGBA')
        result.putalpha(mask.filter(ImageFilter.GaussianBlur(.8)))
    else:
        result = remove(image, session=session)
        alpha_values = np.asarray(result.getchannel('A'))
        labels, count = ndimage.label(alpha_values > 128)
        areas = np.bincount(labels.ravel())
        areas[0] = 0
        keep = np.zeros_like(alpha_values, dtype=bool)
        largest = max(areas, default=0)
        for component in range(1, count + 1):
            if areas[component] < largest * .008:
                continue
            ys, xs = np.where(labels == component)
            # Retira jarrones y adornos separados en la esquina de las fotos de estudio.
            if (xs.mean() > image.width*.8 or xs.mean() < image.width*.2) and ys.mean() < image.height*.28:
                continue
            keep |= labels == component
        keep = ndimage.binary_dilation(keep, iterations=2)
        result.putalpha(Image.fromarray(np.where(keep, alpha_values, 0).astype('uint8')))
    alpha = result.getchannel('A')
    bounds = alpha.point(lambda value: 255 if value > 15 else 0).getbbox()
    if not bounds:
        raise ValueError(f'No se pudo recortar {original}')
    result = result.crop(bounds)
    result.thumbnail((900, 900), Image.Resampling.LANCZOS)
    margin = max(12, round(max(result.size) * .035))
    canvas = Image.new('RGBA', (result.width + margin * 2, result.height + margin * 2), (0, 0, 0, 0))
    canvas.paste(result, (margin, margin))
    canvas.save(target, optimize=True)
    canvas.save(target.with_suffix('.webp'), quality=90, method=4)
    manifest['images'].append({'original': original, 'path': target.relative_to(ROOT).as_posix(), 'webp': target.with_suffix('.webp').relative_to(ROOT).as_posix(), 'mode': 'local-background-removal', 'size': list(canvas.size)})
    print(f'Recorte listo: {target.name}', flush=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
