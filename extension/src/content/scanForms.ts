import type { FormItemInfo, FormIssue, FormScanResult } from '@/shared/messages';
import { computeAccessibleName } from 'dom-accessibility-api';
import { countFindings } from '@/shared/findings';
import { ensureId, isRendered, isATExcluded } from './elements';

const AUTOCOMPLETE_KEYWORDS = [
  'name',
  'fname',
  'lname',
  'fullname',
  'email',
  'phone',
  'tel',
  'mobile',
  'address',
  'street',
  'city',
  'state',
  'province',
  'zip',
  'postal',
  'country',
  'organization',
  'company',
  'bday',
  'birthday',
];

function describe(el: Element): string {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return el.placeholder || el.name || el.id || '(unlabeled field)';
  }
  if (el instanceof HTMLSelectElement) return el.name || el.id || '(select)';
  if (el instanceof HTMLButtonElement) return (el.textContent ?? '').trim() || el.name || '(button)';
  if (el instanceof HTMLLabelElement) return (el.textContent ?? '').trim() || '(empty label)';
  return el.id || el.tagName.toLowerCase();
}

function shouldScan(el: Element): boolean {
  return isRendered(el) && !isATExcluded(el);
}

function isPersonalDataField(el: HTMLInputElement): boolean {
  const haystack = [el.name, el.id, el.placeholder, el.getAttribute('autocomplete')]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return AUTOCOMPLETE_KEYWORDS.some((kw) => haystack.includes(kw));
}

const SKIPPED_INPUT_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image']);

function scanField(el: Element, items: FormItemInfo[]): void {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) return;
  const input = el;
  const type = (input.type || 'text').toLowerCase();
  if (SKIPPED_INPUT_TYPES.has(type)) return;
  if (!shouldScan(el)) return;

  const issues: FormIssue[] = [];
  const hasLabel = computeAccessibleName(el).trim() !== '';
  const placeholder = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
    ? (el.placeholder ?? '')
    : '';

  if (!hasLabel) {
    if (placeholder.trim() !== '') {
      issues.push({
        type: 'placeholder-only',
        outcome: 'violation',
        message: 'Placeholder is the only label — placeholders disappear when typing',
        wcagRef: 'WCAG 3.3.2',
      });
    } else {
      issues.push({
        type: 'missing-label',
        outcome: 'violation',
        message: 'Field has no accessible name',
        wcagRef: 'WCAG 4.1.2',
      });
    }
  }

  if (
    input instanceof HTMLInputElement &&
    !input.readOnly &&
    !input.disabled &&
    !input.hasAttribute('autocomplete') &&
    (['text', 'email', 'tel'].includes(type) || type === '') &&
    isPersonalDataField(input)
  ) {
    issues.push({
      type: 'missing-autocomplete',
      outcome: 'manual-review',
      message: 'Possible personal-data field without autocomplete — verify its purpose',
      wcagRef: 'WCAG 1.3.5',
    });
  }

  if (issues.length === 0) return;
  items.push({
    id: ensureId(el),
    kind: 'field',
    tag: el.tagName.toLowerCase(),
    name: describe(el),
    inputType: type,
    issues,
  });
}

function scanButton(el: Element, items: FormItemInfo[]): void {
  const isImage = el instanceof HTMLInputElement && el.type === 'image';
  const isButtonLike =
    el instanceof HTMLButtonElement ||
    (el instanceof HTMLInputElement && ['submit', 'button', 'reset', 'image'].includes(el.type));
  if (!isButtonLike || !shouldScan(el)) return;

  if (computeAccessibleName(el).trim() === '') {
    items.push({
      id: ensureId(el),
      kind: 'button',
      tag: el.tagName.toLowerCase(),
      name: isImage ? '(image button)' : '(empty button)',
      issues: [
        isImage
          ? { type: 'image-button-no-alt', outcome: 'violation', message: 'Image button has no accessible name', wcagRef: 'WCAG 1.1.1' }
          : { type: 'unlabeled-button', outcome: 'violation', message: 'Button has no accessible name', wcagRef: 'WCAG 4.1.2' },
      ],
    });
  }
}

function scanLabel(el: Element, items: FormItemInfo[]): void {
  const label = el as HTMLLabelElement;
  if (!shouldScan(el)) return;
  if (!label.control) {
    items.push({
      id: ensureId(el),
      kind: 'label',
      tag: 'label',
      name: describe(el),
      issues: [
        {
          type: 'orphan-label',
          outcome: 'warning',
          message: 'Label is not associated with a labelable control',
        },
      ],
    });
  }
}

function scanFormSubmit(el: Element, items: FormItemInfo[]): void {
  const form = el as HTMLFormElement;
  if (!shouldScan(el)) return;
  const controls = Array.from(form.elements);
  const hasFields = controls.some((control) =>
    control.matches('input:not([type=hidden]), select, textarea') && shouldScan(control)
  );
  const hasSubmit = controls.some((control) =>
    (control instanceof HTMLButtonElement && control.type === 'submit') ||
    (control instanceof HTMLInputElement && control.type === 'submit')
  ) || Array.from(document.querySelectorAll('input[type="image"]')).some((control) =>
    (control as HTMLInputElement).form === form
  );
  if (hasFields && !hasSubmit) {
    items.push({
      id: ensureId(el),
      kind: 'form',
      tag: 'form',
      name: form.getAttribute('name') || form.id || '(form)',
      issues: [
        {
          type: 'no-submit',
          outcome: 'manual-review',
          message: 'No associated submit control — verify that the form is operable without a mouse',
        },
      ],
    });
  }
}

export function scanForms(): FormScanResult {
  const items: FormItemInfo[] = [];
  let missingLabels = 0;
  let unlabeledButtons = 0;

  document.querySelectorAll('input, select, textarea').forEach((el) => scanField(el, items));
  document.querySelectorAll('button, input[type="submit"], input[type="button"], input[type="reset"], input[type="image"]').forEach((el) => scanButton(el, items));
  document.querySelectorAll('label').forEach((el) => scanLabel(el, items));
  document.querySelectorAll('form').forEach((el) => scanFormSubmit(el, items));

  items.forEach((item) => {
    item.issues.forEach((issue) => {
      if (issue.type === 'missing-label' || issue.type === 'placeholder-only') missingLabels += 1;
      if (issue.type === 'unlabeled-button' || issue.type === 'image-button-no-alt') unlabeledButtons += 1;
    });
  });

  return {
    items,
    summary: { total: items.length, ...countFindings(items.flatMap((item) => item.issues)), missingLabels, unlabeledButtons },
  };
}
