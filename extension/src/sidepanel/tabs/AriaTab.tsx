import type { AriaItemInfo, AriaScanResult } from '@/shared/messages';
import { FindingList, FindingSummary } from '../components/Findings';

interface Props {
  result: AriaScanResult;
  onHighlight: (id: string) => void;
}

export function AriaTab({ result, onHighlight }: Props) {
  const { items, summary } = result;

  return (
    <div className="px-3 py-3">
      <FindingSummary summary={summary} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {summary.roleElements} element{summary.roleElements === 1 ? '' : 's'} with role
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {summary.ariaElements} with aria-*
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
            summary.violationCount > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {summary.issueCount} finding{summary.issueCount === 1 ? '' : 's'}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="py-10 text-center text-sm font-medium text-green-700">
          No findings from the implemented ARIA checks. Roles and widget behavior still need manual review.
        </p>
      ) : (
        <ul className="space-y-1.5" role="list">
          {items.map((item) => (
            <AriaItem key={item.id} item={item} onHighlight={onHighlight} />
          ))}
        </ul>
      )}
    </div>
  );
}

function AriaItem({
  item,
  onHighlight,
}: {
  item: AriaItemInfo;
  onHighlight: (id: string) => void;
}) {
  return (
    <li>
      <button
        onClick={() => onHighlight(item.id)}
        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-all hover:border-teal-400 hover:shadow-sm ${
          item.issues.some((issue) => issue.outcome === 'violation') ? 'border-red-200 bg-red-50/60' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-2">
          {item.role && (
            <span className="shrink-0 rounded bg-teal-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-800">
              {item.role}
            </span>
          )}
          <span className="truncate font-mono text-xs text-slate-800">
            {item.tag}
          </span>
          <span className="ml-auto shrink-0 text-[10px] text-slate-400">
            {item.issues.length} finding{item.issues.length === 1 ? '' : 's'}
          </span>
        </div>

      </button>
      <FindingList findings={item.issues} />
    </li>
  );
}
