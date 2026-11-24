import { isInaccessible } from 'dom-accessibility-api';

const ids = new WeakMap<Element, string>();
const targets = new Map<string, Element>();
let counter = 0;

export function ensureId(el: Element): string {
  let id = ids.get(el);
  if (!id) {
    id = `a11y-e-${++counter}`;
    ids.set(el, id);
  }
  targets.set(id, el);
  return id;
}

export function findTarget(id: string): Element | null {
  const el = targets.get(id);
  return el?.isConnected ? el : null;
}

export function pruneTargets(): void {
  for (const [id, el] of targets) {
    if (!el.isConnected) targets.delete(id);
  }
}

export function isInspectorElement(el: Element): boolean {
  return !!el.closest('[data-a11y-inspector-ui]');
}

export function isRendered(el: Element): boolean {
  if (isInspectorElement(el) || el.closest('template, script, style, noscript')) return false;
  const ownStyle = getComputedStyle(el);
  if (ownStyle.visibility !== 'visible') return false;
  for (let node: Element | null = el; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.contentVisibility === 'hidden') return false;
  }
  return el.getClientRects().length > 0 || ownStyle.display === 'contents';
}

export function isATExcluded(el: Element): boolean {
  return !!el.closest('[inert]') || isInaccessible(el);
}

export function isVisuallyPainted(el: Element): boolean {
  if (!isRendered(el)) return false;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (Number(getComputedStyle(node).opacity) === 0) return false;
  }
  return true;
}
