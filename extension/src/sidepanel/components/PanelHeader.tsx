import { RefreshCw } from 'lucide-react';
import type { TabId, TabDef } from '../auditTabs';

interface Props {
  tabs: TabDef[];
  activeTab: TabId;
  onChange: (tab: TabId) => void;
  issueCountFor: (tab: TabId) => number | null;
  onRefresh: () => void;
  loading: boolean;
}

export function PanelHeader({ tabs, activeTab, onChange, issueCountFor, onRefresh, loading }: Props) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="flex items-center justify-between px-3 pt-3">
        <h1 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-teal-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          A11y Inspector
        </h1>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-teal-600 disabled:opacity-40"
          aria-label="Re-scan page"
          title="Re-scan page"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="audit-tablist" role="tablist" aria-label="Audit sections">
        {tabs.map((tab) => {
          const count = issueCountFor(tab.id);
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              id={`audit-tab-${tab.id}`}
              role="tab"
              aria-controls={`audit-panel-${tab.id}`}
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(event) => {
                const index = tabs.findIndex((item) => item.id === tab.id);
                let next: number;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;
                event.preventDefault();
                onChange(tabs[next].id);
                document.getElementById(`audit-tab-${tabs[next].id}`)?.focus();
              }}
              className={`flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={tab.icon} />
              </svg>
              {tab.label}
              {count !== null && count > 0 && (
                <span className="ml-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-slate-100 px-1 text-[10px] font-semibold text-slate-700">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
