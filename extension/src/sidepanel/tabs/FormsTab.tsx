import type { FormItemInfo, FormScanResult } from '@/shared/messages';
import { FindingList, FindingSummary } from '../components/Findings';

interface Props {
  result: FormScanResult;
  onHighlight: (id: string) => void;
}

const KIND_LABEL: Record<FormItemInfo['kind'], string> = {
  field: 'Field',
  button: 'Button',
  label: 'Label',
  form: 'Form',
};

export function FormsTab({ result, onHighlight }: Props) {
  const { items, summary } = result;

  if (items.length === 0) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-sm font-medium text-slate-700">No findings from the implemented form checks.</p>
        <p className="mt-1 text-xs text-slate-500">
          This is not a complete assessment of form accessibility.
        </p>
      </div>
    );
  }

  return (
    <div className="px-3 py-3">
      <FindingSummary summary={summary} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          {summary.issueCount} finding{summary.issueCount === 1 ? '' : 's'}
        </span>
        {summary.missingLabels > 0 && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {summary.missingLabels} unlabeled field{summary.missingLabels === 1 ? '' : 's'}
          </span>
        )}
        {summary.unlabeledButtons > 0 && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {summary.unlabeledButtons} unlabeled button{summary.unlabeledButtons === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <ul className="space-y-1.5" role="list">
        {items.map((item) => (
          <FormItem key={item.id} item={item} onHighlight={onHighlight} />
        ))}
      </ul>
    </div>
  );
}

function FormItem({
  item,
  onHighlight,
}: {
  item: FormItemInfo;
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
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
            {KIND_LABEL[item.kind]}
          </span>
          <span className="truncate text-sm text-slate-800">{item.name}</span>
          {item.inputType && (
            <span className="ml-auto shrink-0 text-[10px] text-slate-500">{item.inputType}</span>
          )}
        </div>

      </button>
      <FindingList findings={item.issues} />
    </li>
  );
}
