import type { ImageInfo, ImageScanResult } from '@/shared/messages';
import { computeAccessibleName, getRole } from 'dom-accessibility-api';
import { countFindings } from '@/shared/findings';
import { ensureId, isRendered, isATExcluded } from './elements';

const GENERIC_ALTS = new Set([
  'image',
  'img',
  'photo',
  'picture',
  'graphic',
  'spacer',
  'banner',
  'icon',
]);

const FILENAME_RE = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i;

function fileLabel(src: string): string {
  try {
    const url = new URL(src, window.location.href);
    return url.pathname.split('/').pop() || url.hostname || '(unknown)';
  } catch {
    return src.slice(0, 60) || '(empty src)';
  }
}

export function scanImages(): ImageScanResult {
  const elements = Array.from(document.querySelectorAll('img')).filter((el) => isRendered(el) && !isATExcluded(el));

  const images: ImageInfo[] = [];
  let contentCount = 0;
  let decorativeCount = 0;
  let missingAltCount = 0;

  elements.forEach((el) => {
    const img = el as HTMLImageElement;

    const id = ensureId(el);
    const hasAlt = el.hasAttribute('alt');
    const alt = hasAlt ? (el.getAttribute('alt') ?? '').trim() : null;
    const role = getRole(el);
    const accessibleName = computeAccessibleName(el).trim();

    const info: ImageInfo = {
      id,
      src: fileLabel(img.currentSrc || img.src),
      alt,
      accessibleName,
      kind: 'content',
      width: img.naturalWidth || img.width || 0,
      height: img.naturalHeight || img.height || 0,
      issues: [],
    };

    if (alt === null && !accessibleName && role !== 'presentation' && role !== 'none') {
      info.kind = 'missing-alt';
      missingAltCount += 1;
      info.issues.push({
        type: 'missing-alt',
        outcome: 'violation',
        message: 'Image has no text alternative',
        wcagRef: 'WCAG 1.1.1',
      });
    } else if (!accessibleName && (alt === '' || role === 'presentation' || role === 'none')) {
      info.kind = 'decorative';
      decorativeCount += 1;
    } else {
      contentCount += 1;
      const altText = accessibleName;
      const baseName = info.src.replace(FILENAME_RE, '').toLowerCase();
      if (altText && FILENAME_RE.test(altText.toLowerCase())) {
        info.issues.push({
          type: 'filename-alt',
          outcome: 'manual-review',
          message: 'Alt text looks like a file name',
          wcagRef: 'WCAG 1.1.1',
        });
      } else if (altText && baseName && altText.toLowerCase() === baseName) {
        info.issues.push({
          type: 'filename-alt',
          outcome: 'manual-review',
          message: 'Alt text just repeats the file name',
          wcagRef: 'WCAG 1.1.1',
        });
      } else if (altText && GENERIC_ALTS.has(altText.toLowerCase())) {
        info.issues.push({
          type: 'generic-alt',
          outcome: 'manual-review',
          message: `"${altText}" may be too generic — review the text alternative in context`,
          wcagRef: 'WCAG 1.1.1',
        });
      } else if (altText.length > 150) {
        info.issues.push({
          type: 'long-alt',
          outcome: 'warning',
          message: `Long text alternative (${altText.length} chars) — review for clarity; WCAG has no fixed character limit`,
        });
      }
    }

    images.push(info);
  });

  return {
    images,
    summary: {
      total: images.length,
      content: contentCount,
      decorative: decorativeCount,
      missingAlt: missingAltCount,
      ...countFindings(images.flatMap((image) => image.issues)),
    },
  };
}
