import { findTarget } from './elements';

const SVG_NS = 'http://www.w3.org/2000/svg';
let overlay: SVGSVGElement | null = null;
let target: Element | null = null;
let resizeObserver: ResizeObserver | null = null;
let animationFrame = 0;

function draw(): void {
  if (!target?.isConnected || !overlay) {
    clearHighlights();
    return;
  }
  overlay.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
  overlay.replaceChildren(...Array.from(target.getClientRects(), (rect) => {
    const outline = document.createElementNS(SVG_NS, 'rect');
    outline.setAttribute('x', String(rect.left - 3));
    outline.setAttribute('y', String(rect.top - 3));
    outline.setAttribute('width', String(rect.width + 6));
    outline.setAttribute('height', String(rect.height + 6));
    outline.setAttribute('rx', '2');
    return outline;
  }));
}

function scheduleDraw(): void {
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(draw);
}

export function highlightElement(id: string): boolean {
  clearHighlights();
  target = findTarget(id);
  if (!target) return false;
  overlay = document.createElementNS(SVG_NS, 'svg');
  overlay.setAttribute('data-a11y-inspector-ui', '');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('focusable', 'false');
  document.documentElement.appendChild(overlay);
  window.addEventListener('scroll', scheduleDraw, true);
  window.addEventListener('resize', scheduleDraw);
  resizeObserver = new ResizeObserver(scheduleDraw);
  resizeObserver.observe(target);
  resizeObserver.observe(document.documentElement);
  target.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'center',
  });
  draw();
  return true;
}

export function clearHighlights(): void {
  cancelAnimationFrame(animationFrame);
  window.removeEventListener('scroll', scheduleDraw, true);
  window.removeEventListener('resize', scheduleDraw);
  resizeObserver?.disconnect();
  resizeObserver = null;
  overlay?.remove();
  overlay = null;
  target = null;
}
