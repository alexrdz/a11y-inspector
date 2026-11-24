import { test, expect } from '@playwright/test';
import { loadFixture } from './browser-helpers.mjs';

test('targets survive cross-scanner scans and changing contrast failures', async ({ page }) => {
  await loadFixture(page, '<style>h1,h2 { color:white; background:white; }</style><h1>First</h1><h2>Second</h2>');
  const result = await page.evaluate(() => {
    const headings = inspector.scanHeadings();
    inspector.scanContrast();
    const before = headings.headings.map((heading) => inspector.findTarget(heading.id)?.textContent);
    document.querySelector('style').textContent += 'h1 { color:black; }';
    const contrast = inspector.scanContrast();
    return { before, remainingTarget: inspector.findTarget(contrast.issues[0].id)?.textContent };
  });
  expect(result).toEqual({ before: ['First', 'Second'], remainingTarget: 'Second' });
});

test('finds empty names but accepts image buttons and native submit defaults', async ({ page }) => {
  await loadFixture(page, `
    <label for="empty"></label><input id="empty">
    <span id="label"></span><input id="reference" aria-labelledby="label">
    <button><img alt="Search" src="data:,"></button><input type="submit">
  `);
  const result = await page.evaluate(() => inspector.scanForms());
  expect(result.items.filter((item) => item.kind === 'field')).toHaveLength(2);
  expect(result.items.filter((item) => item.kind === 'button')).toHaveLength(0);
});

test('uses complete accessible heading names and excludes hidden ancestors', async ({ page }) => {
  await loadFixture(page, `
    <div hidden><h1>Hidden</h1></div>
    <h1>Hello <em>world</em></h1>
    <h2><img alt="Company name" src="data:,"></h2>
    <h2 aria-hidden="true">Not in the accessibility tree</h2>
  `);
  const result = await page.evaluate(() => inspector.scanHeadings());
  expect(result.headings.map((heading) => heading.text)).toEqual(['Hello world', 'Company name']);
  expect(result.headings.flatMap((heading) => heading.issues)).not.toContainEqual(
    expect.objectContaining({ type: 'empty' })
  );
});

test('accepts fallback roles, rejects abstract roles and catches hidden focusable self', async ({ page }) => {
  await loadFixture(page, `
    <div role="switch checkbox" aria-checked="true" aria-label="wifi"></div>
    <div role="widget"></div>
    <button aria-hidden="true">Hidden from AT</button>
    <div aria-hidden="true"><button disabled>Disabled</button><button tabindex="-1">Not tabbable</button></div>
  `);
  const result = await page.evaluate(() => inspector.scanAria());
  expect(result.items.find((item) => item.role === 'switch checkbox')).toBeUndefined();
  expect(result.items.find((item) => item.role === 'widget')?.issues).toContainEqual(expect.objectContaining({ type: 'invalid-role' }));
  expect(result.items.flatMap((item) => item.issues).filter((issue) => issue.type === 'hidden-focusable')).toHaveLength(1);
});

test('recognizes external submit buttons and real label associations', async ({ page }) => {
  await loadFixture(page, `
    <form id="f"><input aria-label="query"></form><button form="f">Submit</button>
    <label for="not-a-field">Wrong association</label><div id="not-a-field"></div>
  `);
  const result = await page.evaluate(() => inspector.scanForms());
  expect(result.items.flatMap((item) => item.issues)).not.toContainEqual(expect.objectContaining({ type: 'no-submit' }));
  expect(result.items.flatMap((item) => item.issues)).toContainEqual(expect.objectContaining({ type: 'orphan-label' }));
});

test('does not classify contextual recommendations as violations', async ({ page }) => {
  await loadFixture(page, '<h1>First</h1><h1>Second</h1><button role="button">Save</button>');
  const result = await page.evaluate(() => ({
    headings: inspector.scanHeadings(),
    aria: inspector.scanAria(),
  }));
  expect(result.headings.headings.flatMap((heading) => heading.issues)).toContainEqual(
    expect.objectContaining({ type: 'multiple-h1', outcome: 'warning' })
  );
  expect(result.aria.items.flatMap((item) => item.issues)).toContainEqual(
    expect.objectContaining({ type: 'redundant-role', outcome: 'warning' })
  );
});

test('does not trust empty image naming attributes', async ({ page }) => {
  await loadFixture(page, '<img src="data:," aria-label="">');
  const result = await page.evaluate(() => inspector.scanImages());
  expect(result.images[0].issues).toContainEqual(expect.objectContaining({ type: 'missing-alt' }));
});

test('contrast includes painted aria-hidden text', async ({ page }) => {
  await loadFixture(page, '<style>p { color:#eee; background:white; }</style><p aria-hidden="true">Visible</p>');
  const result = await page.evaluate(() => inspector.scanContrast());
  expect(result.issues).toHaveLength(1);
});

test('highlight preserves geometry and never becomes scan content', async ({ page }) => {
  await loadFixture(page, `
    <style>.target { position:absolute; top:100px; left:100px; color:white; background:white; }</style>
    <h1 class="target">Target</h1>
  `);
  const result = await page.evaluate(() => {
    const id = inspector.scanHeadings().headings[0].id;
    const target = inspector.findTarget(id);
    const before = target.getBoundingClientRect().toJSON();
    inspector.highlightElement(id);
    return {
      before,
      after: target.getBoundingClientRect().toJSON(),
      contrast: inspector.scanContrast(),
      overlay: !!document.querySelector('[data-a11y-inspector-ui]'),
    };
  });
  expect(result.after).toEqual(result.before);
  expect(result.overlay).toBe(true);
  expect(result.contrast.issues).toHaveLength(1);
});

test('hidden referenced labels still name controls while hidden content is excluded', async ({ page }) => {
  await loadFixture(page, `
    <span id="name" hidden>Account name</span><input aria-labelledby="name">
    <div hidden><input><button></button><img src="data:,"></div>
  `);
  const result = await page.evaluate(() => ({
    forms: inspector.scanForms(),
    images: inspector.scanImages(),
  }));
  expect(result.forms.items).toEqual([]);
  expect(result.images.images).toEqual([]);
});

test('opacity does not remove AT content or hidden keyboard stops', async ({ page }) => {
  await loadFixture(page, '<div><h1>Readable by AT</h1><button aria-hidden="true">Keyboard stop</button></div><style>div { opacity:0; }</style>');
  const result = await page.evaluate(() => ({
    headings: inspector.scanHeadings(),
    aria: inspector.scanAria(),
    contrast: inspector.scanContrast(),
  }));
  expect(result.headings.headings).toHaveLength(1);
  expect(result.aria.items.flatMap((item) => item.issues)).toContainEqual(expect.objectContaining({ type: 'hidden-focusable' }));
  expect(result.contrast.checkedCount).toBe(0);
});

test('does not invent valid document roles or reject an unspecified empty role', async ({ page }) => {
  await loadFixture(page, '<div role="doc-not-a-real-role"></div><button role="">Save</button>');
  const result = await page.evaluate(() => inspector.scanAria());
  expect(result.items).toHaveLength(1);
  expect(result.items[0].role).toBe('doc-not-a-real-role');
  expect(result.items[0].issues[0].type).toBe('invalid-role');
});

test('empty alt overridden by an accessible name is not called decorative', async ({ page }) => {
  await loadFixture(page, '<img src="data:," alt="" aria-label="Sales chart">');
  const result = await page.evaluate(() => inspector.scanImages());
  expect(result.images[0]).toMatchObject({ kind: 'content', accessibleName: 'Sales chart' });
  expect(result.summary.decorative).toBe(0);
});

test('highlight honors reduced motion and clears its overlay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await loadFixture(page, '<h1>Target</h1>');
  const result = await page.evaluate(() => {
    const id = inspector.scanHeadings().headings[0].id;
    let options;
    inspector.findTarget(id).scrollIntoView = (value) => { options = value; };
    inspector.highlightElement(id);
    inspector.clearHighlights();
    return { options, remaining: document.querySelectorAll('[data-a11y-inspector-ui]').length };
  });
  expect(result).toEqual({ options: { behavior: 'instant', block: 'center' }, remaining: 0 });
});
