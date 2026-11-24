import { aria, roles } from 'aria-query';
import type { ARIAProperty, ARIARoleDefinitionKey } from 'aria-query';
import { computeAccessibleName, getRole } from 'dom-accessibility-api';
import { isTabbable, tabbable } from 'tabbable';
import type { AriaItemInfo, AriaIssue, AriaScanResult } from '@/shared/messages';
import { countFindings } from '@/shared/findings';
import { ensureId, isRendered } from './elements';

function implicitRole(el: Element): string | null {
  const tag = el.tagName.toLowerCase();
  if (['header', 'footer'].includes(tag) && el.closest('article, aside, main, nav, section')) return null;
  if (tag === 'form' && !computeAccessibleName(el).trim()) return null;
  const native = el.cloneNode(false) as Element;
  native.removeAttribute('role');
  return getRole(native);
}

export function scanAria(): AriaScanResult {
  const items: AriaItemInfo[] = [];
  let ariaElements = 0;
  let roleElements = 0;

  for (const el of document.querySelectorAll('*')) {
    if (!isRendered(el)) continue;
    const attrs = Array.from(el.attributes).filter((attr) => attr.name.startsWith('aria-'));
    const roleAttr = el.getAttribute('role');
    if (roleAttr === null && attrs.length === 0) continue;
    const issues: AriaIssue[] = [];
    const role = roleAttr?.trim() || null;
    if (roleAttr !== null) roleElements += 1;
    if (attrs.length) ariaElements += 1;

    // fallback roles are space-separated; only the first recognized concrete role applies.
    const tokens = role?.split(/\s+/) ?? [];
    const resolvedRole = tokens.find((token) => {
      const definition = roles.get(token as ARIARoleDefinitionKey);
      return definition && !definition.abstract;
    });
    if (role && !resolvedRole) {
      issues.push({
        type: 'invalid-role',
        outcome: 'violation',
        message: `No recognized, non-abstract role in "${roleAttr}"`,
        wcagRef: 'WCAG 4.1.2',
      });
    }
    if (resolvedRole && resolvedRole === implicitRole(el)) {
      issues.push({
        type: 'redundant-role',
        outcome: 'warning',
        message: `role="${resolvedRole}" repeats the native role — usually unnecessary, not a WCAG failure`,
      });
    }

    for (const attr of attrs) {
      const definition = aria.get(attr.name as ARIAProperty);
      if (!definition) {
        issues.push({
          type: 'unknown-attr',
          outcome: 'violation',
          message: `Unknown attribute "${attr.name}"`,
          wcagRef: 'WCAG 4.1.2',
        });
        continue;
      }
      const value = attr.value.trim();
      // empty aria values generally mean undefined; naming checks evaluate their actual effect.
      if (!value) continue;
      let valid = true;
      if (definition.type === 'boolean' || definition.type === 'tristate') {
        const allowed = ['true', 'false'];
        if (definition.type === 'tristate') allowed.push('mixed', 'undefined');
        if (definition.allowundefined) allowed.push('undefined');
        valid = allowed.includes(value);
      } else if (definition.type === 'integer') {
        valid = /^[+-]?\d+$/.test(value);
      } else if (definition.type === 'number') {
        valid = Number.isFinite(Number(value));
      } else if (definition.values) {
        const allowed = definition.values.map(String);
        valid = definition.type === 'tokenlist'
          ? value.split(/\s+/).every((token) => allowed.includes(token))
          : allowed.includes(value);
      }
      if (!valid) {
        const hasFallback = ['aria-current', 'aria-invalid'].includes(attr.name);
        issues.push({
          type: 'invalid-value',
          outcome: hasFallback ? 'warning' : 'violation',
          message: `${attr.name}="${attr.value}" is not a recognized ${definition.type}${hasFallback ? '; browsers treat this value as true' : ''}`,
          wcagRef: hasFallback ? undefined : 'WCAG 4.1.2',
        });
      }
      if (definition.type === 'id' || definition.type === 'idlist') {
        const refs = value.split(/\s+/);
        const root = el.getRootNode() as Document | ShadowRoot;
        if (definition.type === 'id' && refs.length > 1) {
          issues.push({
            type: 'invalid-value', outcome: 'violation',
            message: `${attr.name} expects one ID, not a list`, wcagRef: 'WCAG 4.1.2',
          });
        }
        for (const ref of refs) {
          if (!root.getElementById(ref)) {
            issues.push({
              type: 'broken-reference', outcome: 'violation',
              message: `${attr.name} points to missing id "${ref}"`, wcagRef: 'WCAG 4.1.2',
            });
          }
        }
      }
    }

    // opacity does not remove keyboard stops; tabbable handles inert, disabled, and hidden controls.
    if (el instanceof HTMLElement && el.getAttribute('aria-hidden') === 'true' &&
        (isTabbable(el) || tabbable(el).length > 0)) {
      issues.push({
        type: 'hidden-focusable', outcome: 'violation',
        message: 'aria-hidden="true" hides a keyboard stop from assistive technology',
        wcagRef: 'WCAG 4.1.2',
      });
    }
    if (issues.length) {
      items.push({ id: ensureId(el), tag: el.tagName.toLowerCase(), role, issues });
    }
  }
  return {
    items,
    summary: {
      total: items.length,
      ...countFindings(items.flatMap((item) => item.issues)),
      ariaElements,
      roleElements,
    },
  };
}
