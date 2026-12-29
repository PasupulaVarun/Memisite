import { build } from 'esbuild';
import { readFile, writeFile, readdir } from 'node:fs/promises';

const files = await build({
  entryPoints: ['scripts/demo-entry.tsx'], bundle: true, outfile: 'demo.js', write: false,
  jsx: 'automatic', minify: true, loader: { '.woff2': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"MODE":"localtest"}' },
});
const asset = async (name, type) => 'data:' + type + ';base64,' + (await readFile(name)).toString('base64');
const media = {};
for (const pack of ['animals', 'clay', 'campus']) {
  const dir = 'public/media/' + pack;
  for (const entry of await readdir(dir)) {
    if (entry.endsWith('.webp')) media[pack + '-' + entry.slice(0,-5)] = await asset(dir + '/' + entry, 'image/webp');
  }
}
const license = [];
for (const path of ['react','react-dom','lucide-react','@fontsource-variable/bricolage-grotesque','@fontsource-variable/dm-sans']) {
  license.push(await readFile('node_modules/' + path + '/LICENSE', 'utf8'));
}
const js = files.outputFiles.find(f => f.path.endsWith('.js')).text
  .replace('__MEMISITE_LOGO__', await asset('favicon.svg','image/svg+xml')).replaceAll('</script', '<\\/script');
const css = files.outputFiles.find(f => f.path.endsWith('.css')).text;
const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Memisite 2.0 · Make a meme</title><style>' + css + '</style></head><body><div id="root"></div>' +
  '<script>const art=' + JSON.stringify(media) + ';' + js + '</script><!--' + license.join('\n').replaceAll('--','–') + '--></body></html>';
await writeFile(process.argv[2] ?? 'Memisite-2.0-Demo.html', html);
