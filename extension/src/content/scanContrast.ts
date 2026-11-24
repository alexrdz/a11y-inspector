import type { ContrastIssue, ContrastScanResult } from '@/shared/messages';
import { ensureId, isInspectorElement, isVisuallyPainted } from './elements';

function parseRgb(rgbStr: string): [number, number, number] | null {
  const m = rgbStr.match(/rgba?\(([^)]+)\)/i);
  if (!m) return null;
  const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null;
  return [parts[0], parts[1], parts[2]];
}

function parseAlpha(rgbStr: string): number {
  const m = rgbStr.match(/rgba?\(([^)]+)\)/i);
  if (!m) return 1;
  const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
  return parts.length >= 4 ? parts[3] : 1;
}

function srgbChannel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map(srgbChannel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function compositeOver(
  fg: [number, number, number],
  fgAlpha: number,
  bg: [number, number, number]
): [number, number, number] {
  return [
    fg[0] * fgAlpha + bg[0] * (1 - fgAlpha),
    fg[1] * fgAlpha + bg[1] * (1 - fgAlpha),
    fg[2] * fgAlpha + bg[2] * (1 - fgAlpha),
  ];
}

function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function rgbToHex(rgb: [number, number, number]): string {
  const hex = rgb.map((v) => Math.round(v).toString(16).padStart(2, '0'));
  return `#${hex[0]}${hex[1]}${hex[2]}`;
}

type Rgb = [number, number, number];

function hasUnsupportedPaint(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.backgroundImage !== 'none' || ['IMG', 'SVG', 'CANVAS', 'VIDEO', 'IFRAME'].includes(el.tagName)) {
    return true;
  }
  if (Number(style.opacity) < 1 || style.filter !== 'none' ||
      style.backdropFilter !== 'none' || style.mixBlendMode !== 'normal') return true;

  return ['::before', '::after'].some((pseudo) => {
    const paint = window.getComputedStyle(el, pseudo);
    return paint.content !== 'none' && paint.content !== 'normal' &&
      (paint.backgroundImage !== 'none' || parseAlpha(paint.backgroundColor) > 0);
  });
}

function backgroundFromLayers(layers: Element[]): Rgb | null {
  let result: Rgb = [0, 0, 0];
  let remaining = 1;

  // hit testing returns front-to-back paint order, including non-ancestor backgrounds.
  for (const layer of layers) {
    const style = window.getComputedStyle(layer);
    if (hasUnsupportedPaint(layer, style)) return null;
    const rgb = parseRgb(style.backgroundColor);
    if (!rgb) return null;
    const alpha = parseAlpha(style.backgroundColor);
    result = result.map((value, i) => value + rgb[i] * alpha * remaining) as Rgb;
    remaining *= 1 - alpha;
    if (remaining === 0) return result;
  }

  // the browser's default canvas is white only after every painted layer, including html.
  return result.map((value) => value + 255 * remaining) as Rgb;
}

function effectiveBackground(el: Element, textNode: Node, unhitPaint: DOMRect[]): Rgb | null {
  // group opacity and effects affect text as well as backgrounds, so need manual review.
  for (let node: Element | null = el; node; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if (Number(style.opacity) < 1 || style.filter !== 'none' ||
        style.mixBlendMode !== 'normal') return null;
  }

  const range = document.createRange();
  range.selectNodeContents(textNode);
  let background: Rgb | null = null;
  for (const rect of range.getClientRects()) {
    if (rect.width === 0 || rect.height === 0) continue;
    // offscreen text cannot be hit-tested without scrolling the user's page.
    if (rect.top < 0 || rect.bottom > window.innerHeight ||
        rect.left < 0 || rect.right > window.innerWidth) return null;

    for (const fraction of [0.1, 0.5, 0.9]) {
      const x = rect.left + rect.width * fraction;
      const y = rect.top + rect.height / 2;
      // non-interactive layers are painted but absent from hit testing.
      if (unhitPaint.some((paint) => x >= paint.left && x <= paint.right &&
          y >= paint.top && y <= paint.bottom)) return null;
      const layers = document.elementsFromPoint(x, y);
      const index = layers.indexOf(el);
      if (index < 0) return null;
      // another painted element covering the text makes this measurement uncertain.
      if (layers.slice(0, index).some((layer) => hasUnsupportedPaint(layer, window.getComputedStyle(layer)) ||
          parseAlpha(window.getComputedStyle(layer).backgroundColor) > 0)) return null;
      const rgb = backgroundFromLayers(layers.slice(index));
      const previous = background;
      if (!rgb || (previous && rgb.some((value, i) => Math.abs(value - previous[i]) > 1))) {
        return null;
      }
      background = rgb;
    }
  }
  return background;
}

function pxToPt(px: number): number {
  return px * 0.75;
}

export function scanContrast(): ContrastScanResult {
  const unhitPaint: DOMRect[] = [];
  for (const el of document.querySelectorAll('*')) {
    if (isInspectorElement(el)) continue;
    const style = window.getComputedStyle(el);
    if (style.pointerEvents !== 'none' || style.visibility !== 'visible' ||
        style.display === 'none' || Number(style.opacity) === 0) continue;
    if (parseAlpha(style.backgroundColor) > 0 || hasUnsupportedPaint(el, style)) {
      unhitPaint.push(...el.getClientRects());
    }
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const t = node.textContent ?? '';
      return t.trim().length > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });

  const seen = new Set<Element>();
  const issues: ContrastIssue[] = [];
  let checkedCount = 0;
  let manualReviewCount = 0;

  while (walker.nextNode()) {
    const textNode = walker.currentNode;
    const el = textNode.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (!isVisuallyPainted(el)) continue;

    const style = window.getComputedStyle(el);
    const fgStr = style.color;
    const fgAlpha = parseAlpha(fgStr);
    const fg = parseRgb(fgStr);
    if (!fg) {
      manualReviewCount += 1;
      continue;
    }

    const background = effectiveBackground(el, textNode, unhitPaint);
    if (!background) {
      manualReviewCount += 1;
      continue;
    }

    let fgEffective = fg;
    if (fgAlpha < 1) {
      fgEffective = compositeOver(fg, fgAlpha, background);
    }

    const ratio = contrastRatio(
      relativeLuminance(fgEffective),
      relativeLuminance(background)
    );

    const fontSizePx = parseFloat(style.fontSize) || 16;
    const fontWeight = parseInt(style.fontWeight, 10) || 400;
    const pt = pxToPt(fontSizePx);
    const isLargeText = pt >= 18 || (pt >= 14 && fontWeight >= 700);
    const requiredRatio = isLargeText ? 3 : 4.5;
    checkedCount += 1;

    if (ratio < requiredRatio) {
      issues.push({
        id: ensureId(el),
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
        tagName: el.tagName.toLowerCase(),
        fontSizePx: Math.round(fontSizePx),
        fontWeight,
        isLargeText,
        foreground: rgbToHex(fgEffective),
        background: rgbToHex(background),
        ratio: Math.round(ratio * 100) / 100,
        requiredRatio,
      });
    }
  }

  issues.sort((a, b) => a.ratio - b.ratio);
  return { issues, checkedCount, manualReviewCount };
}
