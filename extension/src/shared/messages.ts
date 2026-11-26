import type { Finding, FindingCounts } from './findings';

export interface AutomatedNode {
  id: string | null;
  selector: string;
  html: string;
  summary: string;
}

export interface AutomatedFinding extends Finding {
  ruleId: string;
  help: string;
  helpUrl: string;
  impact: 'minor' | 'moderate' | 'serious' | 'critical' | null;
  tags: string[];
  nodes: AutomatedNode[];
  error?: string;
}

export interface AutomatedScanResult {
  engineVersion: string;
  scannedAt: string;
  findings: AutomatedFinding[];
  summary: FindingCounts & {
    passedRuleCount: number;
    inapplicableRuleCount: number;
  };
}

export type HeadingIssueType =
  | 'empty'
  | 'skipped-level'
  | 'multiple-h1'
  | 'image-only-alt';

export interface HeadingIssue extends Finding {
  type: HeadingIssueType;
}

export interface HeadingInfo {
  id: string;
  level: number;
  text: string;
  issues: HeadingIssue[];
  index: number;
}

export interface ContrastIssue {
  id: string;
  text: string;
  tagName: string;
  fontSizePx: number;
  fontWeight: number;
  isLargeText: boolean;
  foreground: string;
  background: string;
  ratio: number;
  requiredRatio: number;
}

export interface HeadingScanResult {
  headings: HeadingInfo[];
  summary: FindingCounts & {
    total: number;
    levelCounts: Record<number, number>;
  };
}

export interface ContrastScanResult {
  issues: ContrastIssue[];
  checkedCount: number;
  manualReviewCount: number;
}

export type ImageIssueType =
  | 'missing-alt'
  | 'filename-alt'
  | 'generic-alt'
  | 'long-alt';

export interface ImageIssue extends Finding {
  type: ImageIssueType;
}

export type ImageKind = 'content' | 'decorative' | 'missing-alt';

export interface ImageInfo {
  id: string;
  src: string;
  alt: string | null;
  accessibleName: string;
  kind: ImageKind;
  width: number;
  height: number;
  issues: ImageIssue[];
}

export interface ImageScanResult {
  images: ImageInfo[];
  summary: FindingCounts & {
    total: number;
    content: number;
    decorative: number;
    missingAlt: number;
  };
}

export type FormIssueType =
  | 'missing-label'
  | 'placeholder-only'
  | 'orphan-label'
  | 'no-submit'
  | 'unlabeled-button'
  | 'missing-autocomplete'
  | 'image-button-no-alt';

export interface FormIssue extends Finding {
  type: FormIssueType;
}

export type FormItemKind = 'field' | 'button' | 'label' | 'form';

export interface FormItemInfo {
  id: string;
  kind: FormItemKind;
  tag: string;
  name: string;
  inputType?: string;
  issues: FormIssue[];
}

export interface FormScanResult {
  items: FormItemInfo[];
  summary: FindingCounts & {
    total: number;
    missingLabels: number;
    unlabeledButtons: number;
  };
}

export type AriaIssueType =
  | 'invalid-role'
  | 'unknown-attr'
  | 'broken-reference'
  | 'hidden-focusable'
  | 'invalid-value'
  | 'redundant-role';

export interface AriaIssue extends Finding {
  type: AriaIssueType;
}

export interface AriaItemInfo {
  id: string;
  tag: string;
  role: string | null;
  issues: AriaIssue[];
}

export interface AriaScanResult {
  items: AriaItemInfo[];
  summary: FindingCounts & {
    total: number;
    ariaElements: number;
    roleElements: number;
  };
}

export type ScanResponse = (
  | { ok: true; type: 'headings'; data: HeadingScanResult }
  | { ok: true; type: 'contrast'; data: ContrastScanResult }
  | { ok: true; type: 'images'; data: ImageScanResult }
  | { ok: true; type: 'forms'; data: FormScanResult }
  | { ok: true; type: 'aria'; data: AriaScanResult }
  | { ok: true; type: 'automated'; data: AutomatedScanResult }
  | { ok: true; type: 'highlight'; data: { applied: boolean } }
) & PageIdentity | { ok: false; error: string };

export interface PageIdentity {
  documentId: string;
  // preserve this route identity across scroll-only anchor updates.
  pageUrl: string;
}

export interface PageChangedEvent extends PageIdentity {
  type: 'page-changed';
}

export interface ScanRequest {
  type: 'headings' | 'contrast' | 'images' | 'forms' | 'aria' | 'automated';
}

export interface HighlightRequest extends PageIdentity {
  type: 'highlight';
  id: string;
}

export type ContentRequest = ScanRequest | HighlightRequest;

