// Bundles the game into one offline file: ../assets/game/index.html
// (script, styles and font inlined, because a WebView loading from
// file:// refuses module scripts and separate font files).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import subsetFont from 'subset-font';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

export async function bundle(entry = 'src/main.js') {
  const { outputFiles } = await build({
    entryPoints: [here(entry)],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2020',
    legalComments: 'none',
    write: false,
  });
  return outputFiles[0].text;
}

export async function styles() {
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
  const ttf = await readFile(here('../../../packages/mav_ui/fonts/Fredoka-Bold.ttf'));
  const font = await subsetFont(ttf, ascii, { targetFormat: 'woff2' });
  const css = await readFile(here('src/style.css'), 'utf8');
  return css.replace('FONT', `data:font/woff2;base64,${font.toString('base64')}`);
}

export async function page() {
  const html = await readFile(here('src/index.html'), 'utf8');
  const script = (await bundle()).replaceAll('</script', '<\\/script');
  const css = await styles();
  return html.replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => script);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(here('../assets/game'), { recursive: true });
  const html = await page();
  await writeFile(here('../assets/game/index.html'), html);
  console.log(`assets/game/index.html ${(html.length / 1024).toFixed(0)} KB`);
}
