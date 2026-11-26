import { useState } from 'react';
import type { AutomatedFinding, AutomatedScanResult } from '@/shared/messages';
import type { FindingOutcome } from '@/shared/findings';
import { FindingSummary } from '../components/Findings';

interface Props {
  result?: AutomatedScanResult;
  onHighlight: (id: string) => void;
  onRun: () => void;
}

const OUTCOMES: Record<FindingOutcome, string> = {
  violation: 'Violation',
  warning: 'Best-practice warning',
  'manual-review': 'Manual review',
};

export function AutomatedTab({ result, onHighlight, onRun }: Props) {
  const [filter, setFilter] = useState('all');
  const findings = result?.findings.filter((finding) => filter === 'all' || finding.outcome === filter) ?? [];

  return (
    <div className="automated-audit">
      <h2 className="automated-audit__heading">Automated audit</h2>
      <p>
        Local axe-core checks for WCAG 2.0–2.2 A/AA and best practices. Nothing is uploaded.
        Automated results are not a WCAG conformance assessment.
      </p>
      <button className="automated-audit__button" type="button" onClick={onRun}>
        {result ? 'Run automated audit again' : 'Run automated audit'}
      </button>

      {result && (
        <>
          <p className="automated-audit__meta">
            axe-core {result.engineVersion} · {new Date(result.scannedAt).toLocaleString()}
          </p>
          <FindingSummary summary={result.summary} />
          <p className="automated-audit__meta">
            Counts are rule findings, not element totals. {result.summary.passedRuleCount} rules had
            passing results; {result.summary.inapplicableRuleCount} were not applicable.
            A rule can pass on some elements and fail on others.
          </p>
          <label className="automated-audit__filter" htmlFor="automated-outcome-filter">
            Show findings
            <select id="automated-outcome-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">All findings</option>
              <option value="violation">Violations</option>
              <option value="warning">Best-practice warnings</option>
              <option value="manual-review">Manual review</option>
            </select>
          </label>
          {!result.findings.length ? (
            <p>No findings from the enabled rules. Manual accessibility testing is still required.</p>
          ) : !findings.length ? (
            <p>No findings match this filter.</p>
          ) : (
            <ul className="automated-audit__rules">
              {findings.map((finding) => (
                <RuleFinding key={`${finding.outcome}:${finding.ruleId}`} finding={finding} onHighlight={onHighlight} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function RuleFinding({ finding, onHighlight }: { finding: AutomatedFinding; onHighlight: Props['onHighlight'] }) {
  const criteria = finding.tags.filter((tag) => /^wcag\d{3,4}$/.test(tag)).map((tag) => {
    const digits = tag.slice(4);
    return `${digits[0]}.${digits[1]}.${digits.slice(2)}`;
  });

  return (
    <li className="automated-audit__rule" data-outcome={finding.outcome}>
      <h3 className="automated-audit__rule-heading">{finding.help}</h3>
      <p className="automated-audit__meta">
        <strong>{OUTCOMES[finding.outcome]}</strong>
        {' · '}Impact: {finding.impact ?? 'not rated'}
        {' · '}{finding.nodes.length} affected element{finding.nodes.length === 1 ? '' : 's'}
      </p>
      <p>{finding.message}</p>
      {criteria.length > 0 && <p className="automated-audit__meta">WCAG {criteria.join(', ')}</p>}
      <a href={finding.helpUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        Guidance for {finding.ruleId} (opens in a new tab)
      </a>
      {finding.error && <p>Rule could not complete: {finding.error}</p>}
      {finding.nodes.length === 0 && <p>Review the rule guidance; no element target was supplied by the engine.</p>}
      <ul className="automated-audit__nodes">
        {finding.nodes.map((node, index) => (
          <li key={`${node.id ?? node.selector}:${index}`} className="automated-audit__node">
            <p><code>{node.selector || '(document-level finding)'}</code></p>
            {node.id ? (
              <button type="button" className="automated-audit__button"
                aria-label={`Highlight ${finding.ruleId} element ${index + 1}`}
                onClick={() => onHighlight(node.id!)}>
                Highlight element {index + 1}
              </button>
            ) : <p>Highlight unavailable for this target.</p>}
            <details>
              <summary>Element details and suggested fix</summary>
              <pre><code>{node.html}</code></pre>
              <p className="automated-audit__fix">{node.summary}</p>
            </details>
          </li>
        ))}
      </ul>
    </li>
  );
}
