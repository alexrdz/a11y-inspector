import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const result = await build({
  configFile: false,
  logLevel: 'silent',
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  build: {
    write: false,
    minify: false,
    lib: {
      entry: fileURLToPath(new URL('./browser-entry.ts', import.meta.url)),
      name: 'inspector',
      formats: ['iife'],
    },
  },
});
const outputs = Array.isArray(result) ? result : [result];
const bundle = outputs.flatMap((output) => output.output).find((item) => item.type === 'chunk').code;

export async function loadFixture(page, html) {
  await page.setContent(html);
  await page.addScriptTag({ content: bundle });
}

export async function scan(page, css, html = '<span>test text</span>') {
  await loadFixture(page, `<style>
    html { background: white; }
    body { margin: 0; font: 16px sans-serif; }
    span { color: white; }
    ${css}
  </style>${html}`);
  return page.evaluate(() => window.inspector.scanContrast());
}
