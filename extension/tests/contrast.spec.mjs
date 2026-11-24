import { test, expect } from '@playwright/test';
import { scan } from './browser-helpers.mjs';

test('inherits an orange ancestor instead of defaulting to white', async ({ page }) => {
  const result = await scan(page, 'section { background: #ef5800; }', '<section><p><span>test text</span></p></section>');
  expect(result.issues[0].background).toBe('#ef5800');
  expect(result.issues[0].ratio).toBeGreaterThan(3);
  expect(result.issues[0].ratio).toBeLessThan(4.5);
});

test('includes the html background', async ({ page }) => {
  const result = await scan(page, 'html { background: #ef5800; }');
  expect(result.issues[0].background).toBe('#ef5800');
});

test('composites every translucent background layer', async ({ page }) => {
  const result = await scan(page, `
    html { background: black; }
    section { background: rgb(255, 0, 0, 0.5); }
    span { background: rgb(255, 255, 255, 0.5); }
  `, '<section><span>test text</span></section>');
  expect(result.issues[0].background).toBe('#bf8080');
});

test('uses a positioned sibling painted behind transparent text', async ({ page }) => {
  const result = await scan(page, `
    section { position: relative; }
    .background { position: absolute; inset: 0; background: #ef5800; }
    p { position: relative; margin: 0; }
  `, '<section><div class="background"></div><p><span>test text</span></p></section>');
  expect(result.issues[0].background).toBe('#ef5800');
});

test('does not mistake a sibling above the text for its background', async ({ page }) => {
  const result = await scan(page, `
    .cover { position: absolute; inset: 0; background: white; }
  `, '<span>test text</span><div class="cover"></div>');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('does not invent white behind pointer-events-none decorative layers', async ({ page }) => {
  const result = await scan(page, `
    section { position: relative; }
    .background { position: absolute; inset: 0; background: #ef5800; pointer-events: none; }
    p { position: relative; margin: 0; }
  `, '<section><div class="background"></div><p><span>test text</span></p></section>');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('reports group opacity for manual review', async ({ page }) => {
  const result = await scan(page, 'body { opacity: 0.5; background: #ef5800; }');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('still measures passing solid-color text', async ({ page }) => {
  const result = await scan(page, 'html { background: black; }');
  expect(result).toMatchObject({ issues: [], checkedCount: 1, manualReviewCount: 0 });
});

test('does not guess an unsupported wide-gamut background color', async ({ page }) => {
  const result = await scan(page, 'body { background: color(display-p3 1 0.3 0); }');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('reports text crossing different solid backgrounds for manual review', async ({ page }) => {
  const result = await scan(page, `
    section { position: relative; }
    .background { position: absolute; inset: 0; width: 30px; background: #ef5800; }
    p { position: relative; margin: 0; }
  `, '<section><div class="background"></div><p><span>test text</span></p></section>');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('reports gradients for manual review instead of fabricating white', async ({ page }) => {
  const result = await scan(page, 'body { background: linear-gradient(red, orange); }');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('reports generated background layers for manual review', async ({ page }) => {
  const result = await scan(page, `
    body::before { content: ""; position: absolute; inset: 0; background: #ef5800; z-index: -1; }
  `);
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});

test('does not fall through to an image hidden behind an opaque background', async ({ page }) => {
  const result = await scan(page, `
    body { background: linear-gradient(red, orange); }
    span { background: #ef5800; }
  `);
  expect(result.issues[0].background).toBe('#ef5800');
});

test('still detects genuine white-on-white failures', async ({ page }) => {
  const result = await scan(page, '');
  expect(result.issues[0]).toMatchObject({ foreground: '#ffffff', background: '#ffffff', ratio: 1 });
});

test('composites translucent foreground text', async ({ page }) => {
  const result = await scan(page, 'span { color: rgb(0, 0, 0, 0.1); }');
  expect(result.issues[0]).toMatchObject({ foreground: '#e6e6e6', background: '#ffffff' });
});

test('does not treat offscreen text as measured or passing', async ({ page }) => {
  const result = await scan(page, 'span { position: absolute; top: 200vh; }');
  expect(result).toMatchObject({ issues: [], checkedCount: 0, manualReviewCount: 1 });
});
