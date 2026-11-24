import type { Finding, FindingCounts } from '@/shared/findings';

const labels = {
  violation: 'Violation',
  warning: 'Warning',
  'manual-review': 'Manual review',
};

export function FindingList({ findings }: { findings: Finding[] }) {
  if (!findings.length) return null;
  return (
    <ul className="finding-list">
      {findings.map((finding, index) => (
        <li key={index} className="finding" data-outcome={finding.outcome}>
          <span className="finding__label">{labels[finding.outcome]}</span>
          {finding.wcagRef && <span className="finding__reference">{finding.wcagRef}</span>}
          <span>{finding.message}</span>
        </li>
      ))}
    </ul>
  );
}

export function FindingSummary({ summary }: { summary: FindingCounts }) {
  return (
    <p className="finding-summary">
      {summary.violationCount} violation{summary.violationCount === 1 ? '' : 's'}
      {' · '}{summary.warningCount} warning{summary.warningCount === 1 ? '' : 's'}
      {' · '}{summary.manualReviewCount} need manual review
    </p>
  );
}
