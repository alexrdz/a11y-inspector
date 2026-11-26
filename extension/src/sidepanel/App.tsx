import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AriaScanResult, ContrastScanResult, FormScanResult, HeadingScanResult,
  AutomatedScanResult, ImageScanResult, PageIdentity, ScanResponse,
} from '@/shared/messages';
import { HeadingsTab } from './tabs/HeadingsTab';
import { ContrastTab } from './tabs/ContrastTab';
import { ImagesTab } from './tabs/ImagesTab';
import { FormsTab } from './tabs/FormsTab';
import { AriaTab } from './tabs/AriaTab';
import { AutomatedTab } from './tabs/AutomatedTab';
import { PanelHeader } from './components/PanelHeader';
import { TABS } from './auditTabs';
import type { TabId } from './auditTabs';

interface Results {
  headings?: HeadingScanResult;
  contrast?: ContrastScanResult;
  images?: ImageScanResult;
  forms?: FormScanResult;
  aria?: AriaScanResult;
  automated?: AutomatedScanResult;
}

interface PageResults extends PageIdentity {
  tabId: number;
  results: Results;
}

function assertResponse(response: ScanResponse | undefined): asserts response is ScanResponse {
  if (!response || typeof response.ok !== 'boolean') throw new Error('The page returned no valid response. Try reloading it.');
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('headings');
  const [pageResults, setPageResults] = useState<PageResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const generation = useRef(0);
  const sourceTab = useRef<number>();
  const sourceWindow = useRef<number>();
  const sourceUrl = useRef<string>();

  const invalidate = useCallback(() => {
    generation.current += 1;
    setPageResults(null);
    setLoading(false);
    setError(null);
    setStatus('Page changed. Re-scan the current audit section.');
  }, []);

  const runScan = useCallback(async (type: TabId) => {
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    setStatus('Scanning page…');
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (request !== generation.current) return;
      if (tab?.id == null) throw new Error('No active tab found.');
      const tabId = tab.id;
      sourceTab.current = tabId;
      sourceWindow.current = tab.windowId;
      const response: ScanResponse | undefined = await chrome.tabs.sendMessage(tabId, { type }, { frameId: 0 });
      if (request !== generation.current) return;
      assertResponse(response);
      if (!response.ok) throw new Error(response.error);
      if (response.type !== type || !response.documentId || !response.pageUrl) {
        throw new Error('The page returned an unexpected scan response. Reload the page and try again.');
      }
      sourceUrl.current = response.pageUrl;
      setPageResults((previous) => ({
        tabId,
        documentId: response.documentId,
        pageUrl: response.pageUrl,
        results: {
          ...(previous !== null && previous.tabId === tabId && previous.documentId === response.documentId &&
              previous.pageUrl === response.pageUrl ? previous.results : {}),
          [response.type]: response.data,
        },
      }));
      setStatus(`${TABS.find((item) => item.id === type)!.label} scan complete. Automated checks do not establish WCAG conformance.`);
    } catch (err) {
      if (request === generation.current) {
        setPageResults(null);
        setStatus('');
        setError(err instanceof Error ? err.message : 'Could not reach this page. Try reloading it.');
      }
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, []);

  const highlight = useCallback(async (id: string) => {
    if (!pageResults) return;
    const request = generation.current;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (request !== generation.current) return;
      if (tab?.id !== pageResults.tabId) {
        invalidate();
        return;
      }
      const response: ScanResponse | undefined = await chrome.tabs.sendMessage(pageResults.tabId, {
        type: 'highlight', id, documentId: pageResults.documentId, pageUrl: pageResults.pageUrl,
      }, { frameId: 0 });
      if (request !== generation.current) return;
      assertResponse(response);
      if (!response.ok) throw new Error(response.error);
      if (response.type !== 'highlight' || !response.data.applied) {
        throw new Error('This element is no longer available. Re-scan the page.');
      }
      setError(null);
    } catch (err) {
      if (request === generation.current) {
        setError(err instanceof Error ? err.message : 'Could not highlight this element.');
      }
    }
  }, [pageResults, invalidate]);

  useEffect(() => {
    const onActivated = (info: chrome.tabs.OnActivatedInfo) => {
      if (info.tabId === sourceTab.current) return;
      if (sourceWindow.current === undefined || info.windowId === sourceWindow.current) {
        sourceTab.current = info.tabId;
        invalidate();
      }
    };
    const onUpdated = (tabId: number, change: chrome.tabs.OnUpdatedInfo) => {
      if (tabId !== sourceTab.current) return;
      const routeChanged = change.url !== undefined && sourceUrl.current !== undefined &&
        change.url.split('#', 1)[0] !== sourceUrl.current.split('#', 1)[0];
      if (change.status === 'loading' || routeChanged) invalidate();
    };
    const onRemoved = (tabId: number) => {
      if (tabId === sourceTab.current) invalidate();
    };
    const onPageChanged = (message: unknown, sender: chrome.runtime.MessageSender) => {
      if (typeof message === 'object' && message !== null && 'type' in message &&
          message.type === 'page-changed' && sender.frameId === 0 &&
          sender.tab?.id === sourceTab.current) invalidate();
    };
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);
    chrome.runtime.onMessage.addListener(onPageChanged);
    void runScan('headings');
    return () => {
      generation.current += 1;
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
      chrome.runtime.onMessage.removeListener(onPageChanged);
    };
  }, [runScan, invalidate]);

  const results = pageResults?.results ?? {};
  const issueCountFor = (tab: TabId): number | null => {
    const result = results[tab];
    if (!result) return null;
    return 'issues' in result ? result.issues.length : result.summary.issueCount;
  };
  const renderResult = (tab: TabId) => {
    if (tab === 'headings' && results.headings) return <HeadingsTab result={results.headings} onHighlight={highlight} />;
    if (tab === 'contrast' && results.contrast) return <ContrastTab result={results.contrast} onHighlight={highlight} />;
    if (tab === 'images' && results.images) return <ImagesTab result={results.images} onHighlight={highlight} />;
    if (tab === 'forms' && results.forms) return <FormsTab result={results.forms} onHighlight={highlight} />;
    if (tab === 'aria' && results.aria) return <AriaTab result={results.aria} onHighlight={highlight} />;
    if (tab === 'automated') return <AutomatedTab result={results.automated} onHighlight={highlight}
      onRun={() => void runScan('automated')} />;
    return <p className="panel-notice">No current scan. Press the re-scan button to check this page.</p>;
  };

  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-800">
      <PanelHeader tabs={TABS} activeTab={activeTab} onChange={setActiveTab}
        issueCountFor={issueCountFor} onRefresh={() => void runScan(activeTab)} loading={loading} />
      <p className="panel-status" role="status" aria-live="polite" aria-atomic="true">{status}</p>
      <p className="panel-coverage">
        {activeTab === 'automated'
          ? 'Automated audit: top document and open shadow roots. Frame contents and closed shadow roots are not scanned.'
          : 'Top document only; embedded frames and shadow-root content are not scanned.'}
      </p>
      <main className="flex-1 overflow-y-auto">
        {error && <p className="panel-error" role="alert">{error}</p>}
        {TABS.map((tab) => (
          <section key={tab.id} id={`audit-panel-${tab.id}`} role="tabpanel"
            aria-labelledby={`audit-tab-${tab.id}`} tabIndex={0}
            hidden={activeTab !== tab.id} aria-busy={activeTab === tab.id && loading}>
            {activeTab === tab.id && loading
              ? <p className="panel-notice">Scanning page…</p>
              : renderResult(tab.id)}
          </section>
        ))}
      </main>
    </div>
  );
}
