import type { HeadingInfo, HeadingScanResult } from '@/shared/messages';
import { FindingList, FindingSummary } from '../components/Findings';

interface Props {
  result: HeadingScanResult;
  onHighlight: (id: string) => void;
}

const LEVEL_COLORS: Record<number, string> = {
  1: 'bg-teal-600',
  2: 'bg-teal-500',
  3: 'bg-teal-400',
  4: 'bg-teal-300',
  5: 'bg-teal-200',
  6: 'bg-teal-100',
};

export function HeadingsTab({ result, onHighlight }: Props) {
  const { headings, summary } = result;

  if (headings.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-slate-500">
        No headings found on this page.
      </p>
    );
  }

  return (
    <div className="px-3 py-3">
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Badge
          label={`${summary.total} heading${summary.total === 1 ? '' : 's'}`}
          tone={summary.issueCount === 0 ? 'ok' : 'neutral'}
        />
        <Badge
          label={`${summary.issueCount} finding${summary.issueCount === 1 ? '' : 's'}`}
          tone={summary.violationCount > 0 ? 'error' : 'neutral'}
        />
        {([1, 2, 3, 4, 5, 6] as const)
          .filter((l) => summary.levelCounts[l] > 0)
          .map((l) => (
            <Badge key={l} label={`${summary.levelCounts[l]} × h${l}`} tone="neutral" />
          ))}
      </div>
      <FindingSummary summary={summary} />

      <ul className="space-y-1" role="list">
        {headings.map((h) => (
          <HeadingItem key={h.id} heading={h} onHighlight={onHighlight} />
        ))}
      </ul>
    </div>
  );
}

function HeadingItem({ heading, onHighlight }: { heading: HeadingInfo; onHighlight: (id: string) => void }) {
  const hasIssues = heading.issues.length > 0;
  return (
    <li className="heading-item" data-level={heading.level}>
      <button
        onClick={() => onHighlight(heading.id)}
        className={`group w-full rounded-lg border px-3 py-2 text-left transition-all hover:border-teal-400 hover:shadow-sm ${
          heading.issues.some((issue) => issue.outcome === 'violation') ? 'border-red-200 bg-red-50/60' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-slate-800 ${LEVEL_COLORS[heading.level]}`}
            title={`Level ${heading.level}`}
          >
            {heading.level}
          </span>
          <span className="truncate text-sm text-slate-800">{heading.text}</span>
          {hasIssues && (
            <span className="ml-auto shrink-0">
              <IssueDot count={heading.issues.length} />
            </span>
          )}
        </div>
      </button>
      <FindingList findings={heading.issues} />
    </li>
  );
}

function IssueDot({ count }: { count: number }) {
  return (
    <span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-slate-200 px-1 text-[9px] font-bold text-slate-800">
      {count}
    </span>
  );
}

function Badge({ label, tone }: { label: string; tone: 'ok' | 'error' | 'neutral' }) {
  const tones = {
    ok: 'bg-green-100 text-green-800',
    error: 'bg-red-100 text-red-700',
    neutral: 'bg-slate-100 text-slate-600',
  };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{label}</span>;
}
