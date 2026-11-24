import type { ContrastIssue, ContrastScanResult } from '@/shared/messages';

interface Props {
  result: ContrastScanResult;
  onHighlight: (id: string) => void;
}

export function ContrastTab({ result, onHighlight }: Props) {
  const { issues, checkedCount, manualReviewCount = 0 } = result;
  const reviewNotice = manualReviewCount > 0 ? (
    <p className="contrast-notice text-slate-600">
      {manualReviewCount} text element{manualReviewCount === 1 ? ' needs' : 's need'} manual review:
      complex backgrounds, decorative layers, unsupported colors, or offscreen text could not be
      measured reliably. Scroll to offscreen text and re-scan to check it.
    </p>
  ) : null;

  if (issues.length === 0) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="contrast-summary font-medium text-slate-700">No contrast failures found in {checkedCount} measured text elements.</p>
        {reviewNotice}
      </div>
    );
  }

  return (
    <div className="px-3 py-3">
      {reviewNotice}
      <div className="mb-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">
          {issues.length} failing element{issues.length === 1 ? '' : 's'}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {checkedCount} checked
        </span>
      </div>

      <ul className="space-y-1.5" role="list">
        {issues.map((issue) => (
          <ContrastItem key={issue.id} issue={issue} onHighlight={onHighlight} />
        ))}
      </ul>
    </div>
  );
}

function ContrastItem({ issue, onHighlight }: { issue: ContrastIssue; onHighlight: (id: string) => void }) {
  return (
    <li>
      <button
        onClick={() => onHighlight(issue.id)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-teal-400 hover:shadow-sm"
      >
        <p className="truncate text-sm text-slate-800">{issue.text || `(${issue.tagName})`}</p>

        <div className="mt-2 flex items-center gap-2">
          <div className="flex items-center gap-1">
            <Swatch color={issue.foreground} label="Text color" />
            <span className="text-[10px] text-slate-400">on</span>
            <Swatch color={issue.background} label="Background color" />
          </div>
          <span className="ml-auto flex items-center gap-1.5">
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                issue.ratio < issue.requiredRatio * 0.75
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {issue.ratio.toFixed(2)}:1
            </span>
            <span className="text-[10px] text-slate-500">needs {issue.requiredRatio}:1</span>
          </span>
        </div>

        <p className="mt-1.5 text-[10px] text-slate-500">
          {issue.isLargeText ? 'Large text' : 'Normal text'} · {issue.fontSizePx}px / {issue.fontWeight}
          {' · '}
          {issue.tagName}
        </p>
      </button>
    </li>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      role="img"
      className="inline-block h-4 w-4 rounded border border-slate-300"
      aria-label={`${label}: ${color}`}
    >
      <title>{label}: {color}</title>
      <rect width="16" height="16" fill={color} />
    </svg>
  );
}
