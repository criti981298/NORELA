'use strict';

// Un solo exportador para las dos cartas. El ancho y las fuentes son los de la página actual.
(() => {
  const assetRoot = new URL('./', document.currentScript.src);
  const buttons = [...document.querySelectorAll('[data-menu-pdf]')];
  if (!buttons.length) return;
  let dependencies;
  let busy = false;

  const loadScript = name => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(`vendor/${name}`, assetRoot).href;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('No se pudo cargar el exportador.')); };
    document.head.append(script);
  });

  const loadDependencies = () => {
    if (!dependencies) {
      dependencies = Promise.all([
        window.htmlToImage ? Promise.resolve() : loadScript('html-to-image-1.11.13.js'),
        window.jspdf ? Promise.resolve() : loadScript('jspdf-4.2.1.umd.min.js'),
      ]).catch(error => { dependencies = null; throw error; });
    }
    return dependencies;
  };

  const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  // Evita partir un producto entre páginas cuando cabe completo en una de ellas.
  const pageSlices = (height, pageHeight) => {
    const blocks = [...document.querySelectorAll('.official-item,.product-card,.catalog-heading,.m2-product,.m2-category-heading,.footer-top')]
      .map(node => {
        const rect = node.getBoundingClientRect();
        return { top: Math.floor(rect.top + scrollY), bottom: Math.ceil(rect.bottom + scrollY) };
      });
    const slices = [];
    let start = 0;
    while (start < height) {
      let end = Math.min(height, start + pageHeight);
      if (end < height) {
        const crossing = blocks.filter(block => block.top < end && block.bottom > end && block.top > start + pageHeight * .3);
        if (crossing.length) end = Math.min(...crossing.map(block => block.top));
      }
      slices.push({ top: start, height: end - start });
      start = end;
    }
    // Une encabezados huérfanos y evita terminar con una página diminuta del pie.
    const packed = [];
    for (const slice of slices) {
      const previous = packed.at(-1);
      if (previous && previous.height < pageHeight * .45 && previous.height + slice.height <= pageHeight * 1.4) previous.height += slice.height;
      else packed.push({ ...slice });
    }
    if (packed.length > 1 && packed.at(-1).height < pageHeight * .25) {
      const last = packed.pop();
      packed.at(-1).height += last.height;
    }
    return packed;
  };

  // Captura categorías independientes para no duplicar todo el documento en cada página.
  const captureParts = () => {
    const nodes = [];
    if (document.body.classList.contains('menu-two')) nodes.push(document.querySelector('.site-header'));
    for (const child of document.querySelector('main').children) {
      if (child.matches('.m2-catalog,.menu-section')) nodes.push(...child.children);
      else nodes.push(child);
    }
    nodes.push(document.querySelector('.footer'));
    return nodes.filter(Boolean).map(node => {
      const rect = node.getBoundingClientRect();
      return { node, left: rect.left, top: rect.top + scrollY, width: rect.width, height: Math.ceil(rect.height) };
    }).filter(part => part.height > 0);
  };

  const capturePart = async (part, fontEmbedCSS) => {
    const uri = await window.htmlToImage.toSvg(part.node, {
      width: part.width, height: part.height, fontEmbedCSS,
      style: { margin: '0' },
      filter: node => !(node instanceof Element) || !node.matches('script,.menu-pdf-status,.reading-progress,.mobile-visit-bar,.seasonal-snowfall'),
    });
    const svg = new DOMParser().parseFromString(decodeURIComponent(uri.slice(uri.indexOf(',') + 1)), 'image/svg+xml').documentElement;
    // Las dimensiones deben ser numéricas: 100% recortaría el contenido al alto de cada página.
    const content = svg.querySelector('foreignObject');
    content.setAttribute('x', String(part.left));
    content.setAttribute('width', String(part.width));
    content.setAttribute('height', String(part.height));
    const frozen = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    frozen.textContent = '*{animation:none!important;transition:none!important}';
    svg.prepend(frozen);
    return svg;
  };

  const drawPart = async (context, svg, part, width, slice, ratio) => {
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(slice.height));
    svg.setAttribute('viewBox', `0 ${slice.top - part.top} ${width} ${slice.height}`);
    const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    const image = new Image();
    image.src = source;
    await image.decode();
    context.drawImage(image, 0, 0, Math.ceil(width * ratio), Math.ceil(slice.height * ratio));
    image.src = '';
  };

  const status = document.createElement('p');
  status.className = 'menu-pdf-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = true;
  document.body.append(status);

  const showStatus = message => { status.hidden = false; status.textContent = message; };

  const download = async button => {
    if (busy) return;
    busy = true;
    const original = button.innerHTML;
    let overlayHeader;
    const lazyImages = [...document.images].filter(image => image.loading === 'lazy');
    buttons.forEach(item => { item.disabled = true; item.setAttribute('aria-busy', 'true'); });
    button.textContent = 'Preparando PDF…';
    showStatus('Preparando las imágenes de tu carta…');

    try {
      if (location.protocol === 'file:') throw new Error('Para descargar el PDF, abre el sitio desde su dirección web o un servidor local.');
      const width = document.documentElement.clientWidth;
      const viewportHeight = innerHeight;
      const device = width <= 760 ? 'Celular' : width <= 1050 ? 'Tablet' : 'PC';
      const menu = document.body.classList.contains('menu-two') ? 'Menu-2' : 'Menu-1';
      const background = getComputedStyle(document.body).backgroundColor;
      lazyImages.forEach(image => { image.loading = 'eager'; });
      await Promise.all([
        loadDependencies(),
        document.fonts.ready,
        ...[...document.images].map(image => image.decode()),
      ]);
      document.body.classList.add('menu-pdf-capturing');
      if (document.body.classList.contains('menu-page')) {
        // La navegación de la primera carta está superpuesta a su portada.
        overlayHeader = document.querySelector('.site-header').cloneNode(true);
        document.querySelector('.chapter-intro').append(overlayHeader);
      }
      await nextPaint();
      const height = Math.ceil(document.body.getBoundingClientRect().height);
      const slices = pageSlices(height, Math.max(600, viewportHeight));
      const parts = captureParts();
      showStatus(`Preparando tu menú para ${device.toLowerCase()}…`);
      const fontEmbedCSS = await window.htmlToImage.getFontEmbedCSS(document.body);
      const snapshots = new Map();
      const pdf = new window.jspdf.jsPDF({
        unit: 'px', format: [width, slices[0].height],
        orientation: width > slices[0].height ? 'landscape' : 'portrait',
        hotfixes: ['px_scaling'], compress: true,
      });
      pdf.setProperties({ title: `Norela · ${menu.replace('-', ' ')} · ${device}`, subject: `Carta con diseño de ${device.toLowerCase()}`, creator: 'Norela' });
      const ratio = Math.min(2, Math.max(1.5, devicePixelRatio || 1));
      for (let index = 0; index < slices.length; index += 1) {
        const slice = slices[index];
        showStatus(`Creando PDF · ${index + 1} de ${slices.length}`);
        await nextPaint();
        if (document.documentElement.clientWidth !== width) throw new Error('Cambió el ancho de pantalla. Vuelve a descargar el menú.');
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(width * ratio);
        canvas.height = Math.ceil(slice.height * ratio);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No se pudo crear la imagen del menú.');
        context.fillStyle = background;
        context.fillRect(0, 0, canvas.width, canvas.height);
        for (const part of parts.filter(item => item.top < slice.top + slice.height && item.top + item.height > slice.top)) {
          if (!snapshots.has(part)) snapshots.set(part, await capturePart(part, fontEmbedCSS));
          await drawPart(context, snapshots.get(part), part, width, slice, ratio);
          if (part.top + part.height <= slice.top + slice.height) snapshots.delete(part);
        }
        const jpeg = canvas.toDataURL('image/jpeg', .92);
        canvas.width = canvas.height = 1;
        if (index) pdf.addPage([width, slice.height], width > slice.height ? 'landscape' : 'portrait');
        pdf.addImage(jpeg, 'JPEG', 0, 0, width, slice.height, undefined, 'FAST');
      }
      await pdf.save(`Norela-${menu}-${device}.pdf`, { returnPromise: true });
      showStatus(`Tu PDF para ${device.toLowerCase()} está listo.`);
      setTimeout(() => { if (!busy) status.hidden = true; }, 6000);
    } catch (error) {
      console.error('No se pudo descargar la carta:', error);
      const message = error?.message || '';
      showStatus(/Cambió el ancho|Para descargar el PDF/.test(message) ? message : 'No se pudo generar el PDF. Comprueba tu conexión y vuelve a intentarlo.');
    } finally {
      overlayHeader?.remove();
      document.body.classList.remove('menu-pdf-capturing');
      lazyImages.forEach(image => { image.loading = 'lazy'; });
      button.innerHTML = original;
      buttons.forEach(item => { item.disabled = false; item.removeAttribute('aria-busy'); });
      busy = false;
    }
  };

  buttons.forEach(button => button.addEventListener('click', () => download(button)));
})();
