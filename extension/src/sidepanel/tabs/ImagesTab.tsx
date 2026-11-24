import type { ImageInfo, ImageScanResult } from '@/shared/messages';
import { FindingList, FindingSummary } from '../components/Findings';

interface Props {
  result: ImageScanResult;
  onHighlight: (id: string) => void;
}

const KIND_LABEL: Record<ImageInfo['kind'], string> = {
  content: 'Content image',
  decorative: 'Decorative',
  'missing-alt': 'Missing alt',
};

export function ImagesTab({ result, onHighlight }: Props) {
  const { images, summary } = result;

  if (images.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-slate-500">
        No images found on this page.
      </p>
    );
  }

  return (
    <div className="px-3 py-3">
      <FindingSummary summary={summary} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {summary.total} image{summary.total === 1 ? '' : 's'}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {summary.content} content
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {summary.decorative} decorative
        </span>
        {summary.missingAlt > 0 && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">
            {summary.missingAlt} missing alt
          </span>
        )}
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
            summary.violationCount > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {summary.issueCount} finding{summary.issueCount === 1 ? '' : 's'}
        </span>
      </div>

      <ul className="space-y-1.5" role="list">
        {images.map((img) => (
          <ImageItem key={img.id} image={img} onHighlight={onHighlight} />
        ))}
      </ul>
    </div>
  );
}

function ImageItem({
  image,
  onHighlight,
}: {
  image: ImageInfo;
  onHighlight: (id: string) => void;
}) {
  const hasViolations = image.issues.some((issue) => issue.outcome === 'violation');
  const missing = image.kind === 'missing-alt';

  return (
    <li>
      <button
        onClick={() => onHighlight(image.id)}
        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-all hover:border-teal-400 hover:shadow-sm ${
          hasViolations ? 'border-red-200 bg-red-50/60' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              missing
                ? 'bg-red-100 text-red-700'
                : image.kind === 'decorative'
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-teal-100 text-teal-800'
            }`}
          >
            {KIND_LABEL[image.kind]}
          </span>
          <span className="truncate text-sm text-slate-800">
            {image.kind === 'decorative' ? '(decorative)' : image.accessibleName || image.src}
          </span>
        </div>

        <p className="mt-1 truncate text-[11px] text-slate-500">
          {image.src}
          {image.width > 0 && ` · ${image.width}×${image.height}px`}
        </p>

      </button>
      <FindingList findings={image.issues} />
    </li>
  );
}
