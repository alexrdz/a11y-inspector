import type { ContentRequest, PageChangedEvent, ScanResponse } from '@/shared/messages';
import { scanHeadings } from './scanHeadings';
import { scanContrast } from './scanContrast';
import { scanImages } from './scanImages';
import { scanForms } from './scanForms';
import { scanAria } from './scanAria';
import { highlightElement, clearHighlights } from './highlight';
import { pruneTargets } from './elements';
import './injectStyles';

const documentId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');

chrome.runtime.onMessage.addListener(
  (request: ContentRequest, _sender, sendResponse: (response: ScanResponse) => void) => {
    try {
      const page = { documentId, pageUrl: location.href };
      if (request.type === 'highlight') {
        if (request.documentId !== documentId || request.pageUrl !== location.href) {
          sendResponse({ ok: false, error: 'The page changed. Re-scan before highlighting.' });
          return;
        }
        sendResponse({ ok: true, type: 'highlight', data: { applied: highlightElement(request.id) }, ...page });
        return;
      }

      clearHighlights();
      pruneTargets();
      switch (request.type) {
        case 'headings':
          sendResponse({ ok: true, type: 'headings', data: scanHeadings(), ...page });
          break;
        case 'contrast':
          sendResponse({ ok: true, type: 'contrast', data: scanContrast(), ...page });
          break;
        case 'images':
          sendResponse({ ok: true, type: 'images', data: scanImages(), ...page });
          break;
        case 'forms':
          sendResponse({ ok: true, type: 'forms', data: scanForms(), ...page });
          break;
        case 'aria':
          sendResponse({ ok: true, type: 'aria', data: scanAria(), ...page });
          break;
        default:
          sendResponse({ ok: false, error: 'Unknown request type' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : 'Scan failed' });
    }
  }
);

function pageChanged(): void {
  clearHighlights();
  const event: PageChangedEvent = { type: 'page-changed', documentId, pageUrl: location.href };
  // a closed panel has no listener; navigation must keep working in that case.
  void chrome.runtime.sendMessage(event).catch(() => {});
}

window.addEventListener('pagehide', pageChanged);
window.addEventListener('popstate', pageChanged);
window.addEventListener('hashchange', pageChanged);
const navigation = (window as Window & { navigation?: EventTarget }).navigation;
navigation?.addEventListener('currententrychange', pageChanged);
