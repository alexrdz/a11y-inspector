import { fileURLToPath } from 'node:url';
import { chromium, test, expect } from '@playwright/test';

test('packaged extension scans and highlights through real Chrome messaging', async () => {
  const extensionPath = fileURLToPath(new URL('../dist', import.meta.url));
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  try {
    await context.addInitScript(() => { window.axe = { pageOwned: true }; });
    await context.route('https://audit-target.test/**', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<style>h1 { font-size:16px; font-weight:400; color:white; background:#ef5800; }</style><h1 id="section-target">Extension target</h1><button id="unnamed"></button>',
    }));
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const tabId = await worker.evaluate(async () => {
      const tab = await chrome.tabs.create({ url: 'https://audit-target.test/' });
      return tab.id;
    });
    let headings;
    await expect.poll(async () => {
      headings = await worker.evaluate(async (tabId) => {
        try {
          return await chrome.tabs.sendMessage(tabId, { type: 'headings' }, { frameId: 0 });
        } catch {
          return null;
        }
      }, tabId);
      return headings?.ok;
    }).toBe(true);
    expect(headings.data.headings[0].text).toBe('Extension target');
    const contrast = await worker.evaluate((tabId) =>
      chrome.tabs.sendMessage(tabId, { type: 'contrast' }, { frameId: 0 }), tabId);
    expect(contrast.ok).toBe(true);
    expect(contrast.data.issues[0].background).toBe('#ef5800');
    expect(contrast.data.issues[0].id).toBe(headings.data.headings[0].id);
    const audit = await worker.evaluate((tabId) =>
      chrome.tabs.sendMessage(tabId, { type: 'automated' }, { frameId: 0 }), tabId);
    expect(audit).toMatchObject({ ok: true, type: 'automated', documentId: headings.documentId });
    const button = audit.data.findings.find((finding) => finding.ruleId === 'button-name').nodes[0];
    expect(button.id).toEqual(expect.any(String));
    const auditedTarget = await worker.evaluate(({ tabId, request }) =>
      chrome.tabs.sendMessage(tabId, request, { frameId: 0 }), {
      tabId, request: { type: 'highlight', id: button.id, documentId: audit.documentId, pageUrl: audit.pageUrl },
    });
    expect(auditedTarget.data.applied).toBe(true);
    const repeated = await worker.evaluate((tabId) =>
      chrome.tabs.sendMessage(tabId, { type: 'automated' }, { frameId: 0 }), tabId);
    expect(repeated.ok).toBe(true);
    expect(repeated.data.findings.find((finding) => finding.ruleId === 'button-name').nodes[0].id).toBe(button.id);
    const highlightRequest = {
      type: 'highlight', id: headings.data.headings[0].id,
      documentId: headings.documentId, pageUrl: headings.pageUrl,
    };
    const highlighted = await worker.evaluate(({ tabId, request }) =>
      chrome.tabs.sendMessage(tabId, request, { frameId: 0 }), { tabId, request: highlightRequest });
    expect(highlighted.data.applied).toBe(true);
    const page = context.pages().find((page) => page.url() === 'https://audit-target.test/');
    await expect(page.locator('[data-a11y-inspector-ui]')).toHaveCount(1);
    const bounds = await page.locator('h1').boundingBox();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await page.locator('h1').boundingBox()).toEqual(bounds);
    await worker.evaluate(() => {
      globalThis.routeUpdates = [];
      chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'page-changed') globalThis.routeUpdates.push(message);
      });
    });
    await page.evaluate(() => history.replaceState({ scroll: scrollY }, '', location.href));
    await expect(page.locator('[data-a11y-inspector-ui]')).toHaveCount(1);
    await page.evaluate(() => history.replaceState({ scroll: scrollY }, '', '#section-target'));
    await expect(page.locator('[data-a11y-inspector-ui]')).toHaveCount(1);
    const afterAnchorUpdate = await worker.evaluate(({ tabId, request }) =>
      chrome.tabs.sendMessage(tabId, request, { frameId: 0 }), { tabId, request: highlightRequest });
    expect(afterAnchorUpdate.data.applied).toBe(true);
    expect(await page.evaluate(() => window.axe)).toEqual({ pageOwned: true });
    await page.evaluate(() => history.pushState(null, '', '#/another-view'));
    await expect.poll(() => worker.evaluate(() => globalThis.routeUpdates.some((change) =>
      change.pageUrl.endsWith('#/another-view')
    ))).toBe(true);
    await page.evaluate(() => history.pushState(null, '', '/spa-route'));
    await expect.poll(() => worker.evaluate(() => globalThis.routeUpdates.some((change) =>
      change.pageUrl.endsWith('/spa-route')
    ))).toBe(true);
    const staleRoute = await worker.evaluate(({ tabId, request }) =>
      chrome.tabs.sendMessage(tabId, request, { frameId: 0 }), { tabId, request: highlightRequest });
    expect(staleRoute.ok).toBe(false);
    await page.goto('https://audit-target.test/');
    await expect.poll(async () => {
      try {
        const response = await worker.evaluate(({ tabId, request }) =>
          chrome.tabs.sendMessage(tabId, request, { frameId: 0 }), { tabId, request: highlightRequest });
        return response;
      } catch {
        return null;
      }
    }).toMatchObject({ ok: false, error: expect.stringContaining('page changed') });
  } finally {
    await context.close();
  }
});
