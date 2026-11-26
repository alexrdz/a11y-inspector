import axe from 'axe-core';
import type { Result, NodeResult } from 'axe-core';
import type { AutomatedFinding, AutomatedNode, AutomatedScanResult } from '@/shared/messages';
import type { FindingOutcome } from '@/shared/findings';
import { countFindings } from '@/shared/findings';
import { ensureId } from './elements';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const RULE_IDS = axe.getRules([...WCAG_TAGS, 'best-practice'])
  .filter((rule) => rule.enabled)
  .map((rule) => rule.ruleId);
let running = false;

function describeNode(node: NodeResult): AutomatedNode {
  const element = node.element;
  return {
    id: element instanceof Element && element.ownerDocument === document ? ensureId(element) : null,
    selector: node.target.map((part) => Array.isArray(part) ? part.join(' → ') : part).join(' → '),
    html: node.html,
    summary: node.failureSummary || Array.from(new Set(
      [...node.any, ...node.all, ...node.none].map((check) => check.message).filter(Boolean)
    )).join('\n') || 'Review this element against the rule guidance.',
  };
}

function describeRule(rule: Result, outcome: FindingOutcome, error?: string): AutomatedFinding {
  return {
    ruleId: rule.id,
    outcome,
    message: rule.description,
    help: rule.help,
    helpUrl: rule.helpUrl,
    impact: rule.impact ?? null,
    tags: rule.tags,
    nodes: rule.nodes.map(describeNode),
    error,
  };
}

export async function scanAutomated(): Promise<AutomatedScanResult> {
  if (running) throw new Error('An automated audit is already running on this page. Wait for it to finish and try again.');
  running = true;
  try {
    const result = await axe.run({ exclude: ['[data-a11y-inspector-ui]'] }, {
      runOnly: { type: 'rule', values: RULE_IDS },
      iframes: false,
      preload: false,
      elementRef: true,
      resultTypes: ['violations', 'incomplete'],
    });
    const findings = [
      ...result.violations.map((rule) => describeRule(
        rule, rule.tags.some((tag) => WCAG_TAGS.includes(tag)) ? 'violation' : 'warning'
      )),
      ...result.incomplete.map((rule) => describeRule(rule, 'manual-review', rule.error?.message)),
    ];
    return {
      engineVersion: result.testEngine.version,
      scannedAt: result.timestamp,
      findings,
      summary: {
        ...countFindings(findings),
        passedRuleCount: result.passes.length,
        inapplicableRuleCount: result.inapplicable.length,
      },
    };
  } finally {
    running = false;
  }
}
