import type { ContentRequest, PageChangedEvent, ScanResponse } from '@/shared/messages';
import { scanHeadings } from './scanHeadings';
import { scanContrast } from './scanContrast';
import { scanImages } from './scanImages';
import { scanForms } from './scanForms';
import { scanAria } from './scanAria';
import { scanAutomated } from './scanAutomated';
import { highlightElement, clearHighlights } from './highlight';
import { pruneTargets } from './elements';
import './injectStyles';

const documentId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let navigationVersion = 0;
let lastLocation = location.href;
let pageUrl = lastLocation;

chrome.runtime.onMessage.addListener(
  (request: ContentRequest, _sender, sendResponse: (response: ScanResponse) => void) => {
    try {
      locationChanged();
      const page = { documentId, pageUrl };
      if (request.type === 'highlight') {
        if (request.documentId !== documentId || request.pageUrl !== pageUrl) {
          sendResponse({ ok: false, error: 'The page changed. Re-scan before highlighting.' });
          return;
        }
        sendResponse({ ok: true, type: 'highlight', data: { applied: highlightElement(request.id) }, ...page });
        return;
      }

      clearHighlights();
      pruneTargets();
      if (request.type === 'automated') {
        const version = navigationVersion;
        void scanAutomated().then((data) => {
          if (version !== navigationVersion || page.pageUrl !== pageUrl) {
            sendResponse({ ok: false, error: 'The page changed during the audit. Re-scan the current page.' });
          } else {
            sendResponse({ ok: true, type: 'automated', data, ...page });
          }
        }).catch((err: unknown) => {
          sendResponse({ ok: false, error: err instanceof Error ? err.message : 'Automated audit failed' });
        });
        // keep the response channel open while axe runs asynchronously.
        return true;
      }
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
  navigationVersion += 1;
  clearHighlights();
  const event: PageChangedEvent = { type: 'page-changed', documentId, pageUrl };
  // a closed panel has no listener; navigation must keep working in that case.
  void chrome.runtime.sendMessage(event).catch(() => {});
}

window.addEventListener('pagehide', pageChanged);
window.addEventListener('popstate', locationChanged);
window.addEventListener('hashchange', locationChanged);
const navigation = (window as Window & { navigation?: EventTarget }).navigation;
navigation?.addEventListener('currententrychange', locationChanged);

function locationChanged(): void {
  const nextLocation = location.href;
  if (nextLocation === lastLocation) return;
  const previousLocation = lastLocation;
  lastLocation = nextLocation;
  if (previousLocation.split('#', 1)[0] === nextLocation.split('#', 1)[0] && isAnchorFragment()) return;
  pageUrl = nextLocation;
  pageChanged();
}

function isAnchorFragment(): boolean {
  // scroll-spy updates are not route changes; unknown fragments may belong to a hash router.
  const hash = location.hash.slice(1).split(':~:text=')[0];
  if (!hash || hash.toLowerCase() === 'top') return true;
  let name: string;
  try {
    name = decodeURIComponent(hash);
  } catch {
    return false;
  }
  return document.getElementById(name) !== null ||
    Array.from(document.getElementsByName(name)).some((el) => el.tagName === 'A');
}
