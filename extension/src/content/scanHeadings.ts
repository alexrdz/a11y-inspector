import type { HeadingInfo, HeadingScanResult } from '@/shared/messages';
import { computeAccessibleName } from 'dom-accessibility-api';
import { countFindings } from '@/shared/findings';
import { ensureId, isRendered, isATExcluded } from './elements';

export function scanHeadings(): HeadingScanResult {
  const elements = Array.from(
    document.querySelectorAll('h1, h2, h3, h4, h5, h6')
  ).filter((el) => isRendered(el) && !isATExcluded(el));

  const headings: HeadingInfo[] = [];
  const levelCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let prevLevel = 0;

  elements.forEach((el) => {
    const level = Number(el.tagName[1]);
    levelCounts[level] += 1;

    const id = ensureId(el);
    const text = computeAccessibleName(el).trim();
    const info: HeadingInfo = {
      id,
      level,
      text: text || '(empty heading)',
      issues: [],
      index: headings.length,
    };

    if (!text) {
      info.issues.push({
        type: 'empty',
        outcome: 'violation',
        message: 'Empty heading',
        wcagRef: 'WCAG 2.4.6',
      });
    }
    if (prevLevel && level > prevLevel + 1) {
      info.issues.push({
        type: 'skipped-level',
        outcome: 'manual-review',
        message: `Skips from h${prevLevel} to h${level}`,
        wcagRef: 'WCAG 1.3.1',
      });
    }
    if (text && el.querySelector('img[alt]') && !(el.textContent ?? '').trim()) {
      info.issues.push({
        type: 'image-only-alt',
        outcome: 'manual-review',
        message: 'Heading is named by an image alternative — review whether it describes the heading',
      });
    }

    headings.push(info);
    prevLevel = level;
  });

  if (levelCounts[1] > 1) {
    headings.forEach((h) => {
      if (h.level === 1) {
        h.issues.push({
          type: 'multiple-h1',
          outcome: 'warning',
          message: `Page has ${levelCounts[1]} h1 elements — review the document structure`,
        });
      }
    });
  }

  return {
    headings,
    summary: { total: headings.length, ...countFindings(headings.flatMap((h) => h.issues)), levelCounts },
  };
}
