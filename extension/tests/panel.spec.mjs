import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

async function openPanel(page, { delayed = false } = {}) {
  await page.addInitScript(({ delayed }) => {
    const listeners = { onActivated: [], onUpdated: [], onRemoved: [], onMessage: [] };
    const counts = { issueCount: 0, violationCount: 0, warningCount: 0, manualReviewCount: 0 };
    const state = window.testChrome = {
      active: { id: 1, windowId: 1 },
      requests: [],
      pending: [],
      delayed,
      listeners,
      response: (message) => ({
        ok: true,
        type: message.type,
        documentId: 'document-a',
        pageUrl: 'https://page-a.test/',
        data: message.type === 'highlight' ? { applied: true } : message.type === 'headings' ? {
          headings: [{ id: 'a11y-e-1', text: 'Page A heading', level: 1, issues: [], index: 0 }],
          summary: { total: 1, ...counts, levelCounts: { 1: 1 } },
        } : message.type === 'contrast' ? { issues: [], checkedCount: 1, manualReviewCount: 0 } : {
          items: [], summary: { total: 0, ...counts, ariaElements: 0, roleElements: 0 },
        },
      }),
    };
    window.chrome = {
      runtime: {
        onMessage: {
          addListener: (listener) => listeners.onMessage.push(listener),
          removeListener: (listener) => { listeners.onMessage = listeners.onMessage.filter((item) => item !== listener); },
        },
      },
      tabs: {
        query: async () => [state.active],
        sendMessage: (tabId, message, options) => {
          state.requests.push({ tabId, message, options });
          const response = state.response(message);
          if (state.delayed) return new Promise((resolve) => state.pending.push(() => resolve(response)));
          return Promise.resolve(response);
        },
        ...Object.fromEntries(['onActivated', 'onUpdated', 'onRemoved'].map((event) => [event, {
          addListener: (listener) => listeners[event].push(listener),
          removeListener: (listener) => {
            listeners[event] = listeners[event].filter((item) => item !== listener);
          },
        }])),
      },
    };
  }, { delayed });
  await page.route('https://inspector.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = path === '/' ? 'src/sidepanel/index.html' : path.slice(1);
    route.fulfill({
      body: readFileSync(new URL(`../dist/${file}`, import.meta.url)),
      contentType: file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html',
    });
  });
  await page.goto('https://inspector.test/');
}

test('panel tabs support roving focus, arrows, home/end, and linked panels', async ({ page }) => {
  await openPanel(page);
  await expect(page.getByRole('button', { name: /Page A heading/ })).toBeVisible();
  const headings = page.getByRole('tab', { name: 'Headings' });
  await headings.focus();
  await headings.press('ArrowRight');
  const contrast = page.getByRole('tab', { name: 'Contrast' });
  await expect(contrast).toBeFocused();
  await expect(contrast).toHaveAttribute('aria-selected', 'true');
  await expect(headings).toHaveAttribute('tabindex', '-1');
  await expect(page.getByRole('tabpanel')).toHaveAttribute('id', 'audit-panel-contrast');
  await contrast.press('End');
  await expect(page.getByRole('tab', { name: 'ARIA' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(headings).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel')).toBeFocused();
  await expect(page.getByRole('status')).toContainText('scan complete');
});

test('switching browser tabs clears old results and ignores late scans', async ({ page }) => {
  await openPanel(page, { delayed: true });
  await expect.poll(() => page.evaluate(() => testChrome.pending.length)).toBe(1);
  await page.evaluate(() => {
    testChrome.active = { id: 2, windowId: 1 };
    testChrome.listeners.onActivated.forEach((listener) => listener({ tabId: 2, windowId: 1 }));
    testChrome.pending.shift()();
  });
  await expect(page.getByRole('status')).toContainText('Page changed');
  await expect(page.getByRole('button', { name: /Page A heading/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Re-scan page' })).toBeEnabled();
});

test('reloads and SPA URL updates invalidate cached results', async ({ page }) => {
  await openPanel(page);
  const heading = page.getByRole('button', { name: /Page A heading/ });
  await expect(heading).toBeVisible();
  await page.evaluate(() => {
    testChrome.listeners.onUpdated.forEach((listener) => listener(1, { url: 'https://page-a.test/new-route' }));
  });
  await expect(heading).toHaveCount(0);
  await page.getByRole('button', { name: 'Re-scan page' }).click();
  await expect(heading).toBeVisible();
  await page.evaluate(() => {
    testChrome.listeners.onUpdated.forEach((listener) => listener(1, { status: 'loading' }));
  });
  await expect(heading).toHaveCount(0);
});

test('content navigation notifications invalidate results without tab URL permissions', async ({ page }) => {
  await openPanel(page);
  const heading = page.getByRole('button', { name: /Page A heading/ });
  await expect(heading).toBeVisible();
  await page.evaluate(() => {
    testChrome.listeners.onMessage.forEach((listener) =>
      listener({ type: 'page-changed' }, { tab: { id: 1 }, frameId: 0 })
    );
  });
  await expect(heading).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Page changed');
});

test('highlight requests include the source document and frame', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /Page A heading/ }).click();
  const request = await page.evaluate(() => testChrome.requests.find((request) => request.message.type === 'highlight'));
  expect(request).toMatchObject({
    tabId: 1, options: { frameId: 0 },
    message: { documentId: 'document-a', pageUrl: 'https://page-a.test/', id: 'a11y-e-1' },
  });
});

test('rejects empty message responses without trapping the loading state', async ({ page }) => {
  await openPanel(page);
  await expect(page.getByRole('button', { name: /Page A heading/ })).toBeVisible();
  await page.evaluate(() => { testChrome.response = () => undefined; });
  await page.getByRole('button', { name: 'Re-scan page' }).click();
  await expect(page.getByRole('alert')).toContainText('no valid response');
  await expect(page.getByRole('button', { name: 'Re-scan page' })).toBeEnabled();
});

test('findings have outcome labels without nesting lists inside buttons', async ({ page }) => {
  await openPanel(page);
  await expect(page.getByRole('button', { name: /Page A heading/ })).toBeVisible();
  await page.evaluate(() => {
    const original = testChrome.response;
    testChrome.response = (message) => {
      const response = original(message);
      response.data.headings[0].issues = [
        { type: 'multiple-h1', outcome: 'warning', message: 'Review heading structure' },
      ];
      response.data.summary = { ...response.data.summary, issueCount: 1, warningCount: 1 };
      return response;
    };
  });
  await page.getByRole('button', { name: 'Re-scan page' }).click();
  await expect(page.locator('.finding__label')).toHaveText('Warning');
  await expect(page.locator('.finding-summary')).toContainText('0 violations');
  await expect(page.locator('button ul')).toHaveCount(0);
});
