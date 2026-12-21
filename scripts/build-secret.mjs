import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { resolve } from 'node:path';

// Lista explícita: ningún código de servidor, migración, prueba o secreto es estático.
const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
await mkdir(output, { recursive: true });
for (const name of ['assets', 'pages', 'index.html', '404.html', '_headers', '_routes.json', 'robots.txt', 'data/menu.json']) {
  await cp(resolve(root, name), resolve(output, name), { recursive: true });
}
for (const name of ['secretos', 'secretos-admin']) {
  await build({ entryPoints: [resolve(root, `assets/js/${name}.js`)], outfile: resolve(output, `assets/js/${name}.js`), bundle: true, format: 'esm', minify: true, legalComments: 'eof', target: ['safari16', 'chrome110'] });
}
const { dependencies } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
await writeFile(resolve(output, 'assets/js/secretos-dependencies.txt'), `Dependencias de Los secretos de Norela: ${JSON.stringify(dependencies)}. Licencias en los archivos JavaScript distribuidos.\n`);
console.log('Sitio público y experiencia secreta preparados en dist/.');
