export type FindingOutcome = 'violation' | 'warning' | 'manual-review';

export interface Finding {
  outcome: FindingOutcome;
  message: string;
  wcagRef?: string;
}

export interface FindingCounts {
  issueCount: number;
  violationCount: number;
  warningCount: number;
  manualReviewCount: number;
}

export function countFindings(findings: Finding[]): FindingCounts {
  return {
    issueCount: findings.length,
    violationCount: findings.filter((finding) => finding.outcome === 'violation').length,
    warningCount: findings.filter((finding) => finding.outcome === 'warning').length,
    manualReviewCount: findings.filter((finding) => finding.outcome === 'manual-review').length,
  };
}
