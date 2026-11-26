import { test, expect } from '@playwright/test';
import { loadFixture } from './browser-helpers.mjs';

test('axe reports WCAG failures with serializable, highlightable node details', async ({ page }) => {
  await loadFixture(page, '<title>Audit fixture</title><main><button id="unnamed"></button><a href="/next"></a></main>');
  const result = await page.evaluate(async () => {
    const audit = await inspector.scanAutomated();
    const button = audit.findings.find((finding) => finding.ruleId === 'button-name');
    const target = inspector.findTarget(button.nodes[0].id);
    return { audit, targetId: target.id, highlight: inspector.highlightElement(button.nodes[0].id), json: JSON.stringify(audit) };
  });
  expect(result.audit.engineVersion).toMatch(/^\d+\.\d+\.\d+/);
  expect(result.audit.findings).toContainEqual(expect.objectContaining({ ruleId: 'html-has-lang', outcome: 'violation' }));
  expect(result.audit.findings).toContainEqual(expect.objectContaining({ ruleId: 'link-name', outcome: 'violation' }));
  expect(result.targetId).toBe('unnamed');
  expect(result.highlight).toBe(true);
  const button = result.audit.findings.find((finding) => finding.ruleId === 'button-name');
  expect(button.nodes[0]).toMatchObject({
    selector: '#unnamed', html: expect.stringContaining('<button'), summary: expect.any(String),
  });
  expect(button.nodes[0]).not.toHaveProperty('element');
  expect(JSON.parse(result.json).summary.violationCount).toBeGreaterThan(0);
});

test('axe best-practice failures are warnings, not WCAG violations', async ({ page }) => {
  await loadFixture(page, '<title>Audit fixture</title><p>Content outside landmarks</p>');
  const result = await page.evaluate(() => inspector.scanAutomated());
  expect(result.findings).toContainEqual(expect.objectContaining({ ruleId: 'region', outcome: 'warning' }));
  expect(result.summary.warningCount).toBeGreaterThan(0);
});

test('axe incomplete contrast results remain manual review', async ({ page }) => {
  await loadFixture(page, `
    <title>Audit fixture</title>
    <style>p { color:#777; background-image:linear-gradient(white, black); }</style>
    <main><p id="gradient">Text over a gradient</p></main>
  `);
  const result = await page.evaluate(() => inspector.scanAutomated());
  const review = result.findings.find((finding) => finding.ruleId === 'color-contrast' && finding.outcome === 'manual-review');
  expect(review).toBeDefined();
  expect(review.nodes).toContainEqual(expect.objectContaining({ selector: '#gradient', id: expect.any(String) }));
  expect(result.summary.manualReviewCount).toBeGreaterThan(0);
});

test('axe audits open shadow roots and retains their actual element targets', async ({ page }) => {
  await loadFixture(page, '<title>Audit fixture</title><main><div id="host"></div></main>');
  await page.evaluate(() => {
    document.querySelector('#host').attachShadow({ mode: 'open' }).innerHTML = '<button id="shadow-button"></button>';
  });
  const result = await page.evaluate(async () => {
    const audit = await inspector.scanAutomated();
    const button = audit.findings.find((finding) => finding.ruleId === 'button-name').nodes[0];
    return { button, target: inspector.findTarget(button.id)?.id, highlighted: inspector.highlightElement(button.id) };
  });
  expect(result.target).toBe('shadow-button');
  expect(result.highlighted).toBe(true);
  expect(result.button.selector).toContain('→');
});

test('axe excludes inspector UI and does not traverse iframe contents', async ({ page }) => {
  await loadFixture(page, `
    <title>Audit fixture</title>
    <main>
      <div data-a11y-inspector-ui><button id="inspector-button"></button></div>
      <iframe title="Embedded document" srcdoc="<button id='frame-button'></button>"></iframe>
    </main>
  `);
  await page.frameLocator('iframe').locator('#frame-button').waitFor({ state: 'attached' });
  const result = await page.evaluate(() => inspector.scanAutomated());
  expect(result.findings.find((finding) => finding.ruleId === 'button-name')).toBeUndefined();
});

test('axe rejects concurrent runs and supports repeated audits afterward', async ({ page }) => {
  await loadFixture(page, '<title>Audit fixture</title><main><button></button></main>');
  const result = await page.evaluate(async () => {
    const first = inspector.scanAutomated();
    const concurrent = await inspector.scanAutomated().catch((error) => error.message);
    const audit = await first;
    const repeated = await inspector.scanAutomated();
    return { concurrent, first: audit.summary.violationCount, repeated: repeated.summary.violationCount };
  });
  expect(result.concurrent).toContain('already running');
  expect(result.first).toBeGreaterThan(0);
  expect(result.repeated).toBe(result.first);
});

test('axe auditing makes no network requests', async ({ page }) => {
  await loadFixture(page, '<title>Audit fixture</title><main><button>Save</button></main>');
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.evaluate(() => inspector.scanAutomated());
  expect(requests).toEqual([]);
});
