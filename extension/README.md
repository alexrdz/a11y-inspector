# A11y Inspector

A Chrome/Edge side panel extension with local axe-core WCAG 2.0–2.2 A/AA checks and focused accessibility inspection tools for developers and auditors.

Click the toolbar icon and the extension opens as a browser side panel that stays open while you browse. Each check gets its own tab, and clicking any result scrolls the page to that element and highlights it with a teal outline.

## Interpreting results

- **Violation**: a failure detected by an implemented automated check.
- **Warning**: a best-practice recommendation, not an automatic WCAG failure.
- **Manual review**: context or browser rendering prevents an automatic verdict.

No-findings messages do not establish WCAG conformance. Focused scans cover the top document only. The Automated audit also includes open shadow roots; neither mode traverses embedded frame contents or closed shadow roots. Results are invalidated when the active browser tab changes or the page genuinely navigates. Scroll-related history updates and existing anchor fragments preserve the current scan. Page content changes without navigation still require a re-scan.

Headings, form controls, and images use computed accessible names rather than checking only for the existence of naming attributes. Highlight targets stay stable across audit sections and rescans. Highlighting uses a separate overlay without changing target positioning and respects reduced-motion preferences.

## Checks

### Automated audit

Open **Automated audit** and press **Run automated audit**. Axe-core is bundled locally; no remote script is loaded, no additional permissions are requested, and running the audit makes no network requests. Opening a guidance link separately visits the help website.

The audit runs enabled WCAG 2.0/2.1/2.2 A/AA and best-practice rules, excluding experimental/deprecated rules that are disabled by default. Findings are grouped by rule and can be filtered by violation, best-practice warning, or manual review. Each group includes impact, applicable WCAG criteria, rule guidance, element selectors, safely displayed HTML snippets, remediation details, and highlight buttons where a live target is available. Incomplete engine results remain manual review rather than passing or failing.

Summary counts describe rule findings, not total affected elements. A rule can have both passing and failing results on different elements. Focused tabs retain their own independent results; their findings are not merged or deduplicated with axe results.

### Headings

Lists every visible heading in document order, indented to show structure, with a level chip (h1–h6) and summary badges at the top. Flags:

- Empty headings (WCAG 2.4.6)
- Skipped levels, e.g. h2 → h4 (manual review of WCAG 1.3.1)
- More than one h1 on the page (best-practice warning, not an automatic WCAG failure)
- Headings whose names come from image alternatives (manual review)

### Contrast

Measures text in the viewport and lists detected WCAG 2.1 AA contrast failures (4.5:1 for normal text, 3:1 for large text — 18pt, or 14pt bold), sorted worst-first. Each result shows the computed foreground and background colors, the actual ratio, the required ratio, and the font size/weight used to classify the text as large or normal. Background resolution samples the hit-test stack behind each text run, including positioned sibling backgrounds and the root element, and composites transparent layers in paint order.

Text whose background cannot be measured reliably is counted separately for manual review, not reported as passing or as white-on-white. This includes offscreen text, images, gradients, generated background layers, non-hit-testable decorative layers, unsupported color formats, and opacity/blending effects. Scroll to offscreen text and re-scan to measure it.

### Images

Lists every visible `<img>` and classifies it as content (meaningful alt), decorative (empty alt), or missing alt. Flags:

- Images with no text alternative (WCAG 1.1.1)
- Text alternatives that look like file names (manual review of WCAG 1.1.1)
- Generic text alternatives like "image" or "photo" (manual review of WCAG 1.1.1)
- Very long alt text (over 150 characters; a warning, not a WCAG character limit)

### Forms

Scans native inputs, selects, textareas, buttons, and labels. Hidden or assistive-technology-excluded controls are skipped; disabled controls can still be reviewed for naming. Flags:

- Fields with no associated label — no `<label>`, `aria-label`, `aria-labelledby`, or `title` (WCAG 4.1.2)
- Fields where a placeholder is the only label (WCAG 3.3.2)
- Possible personal-data fields missing an `autocomplete` attribute (manual review of WCAG 1.3.5)
- Buttons with no accessible name, including image buttons without alt text (WCAG 4.1.2 / 1.1.1)
- Labels not associated with a labelable control (warning)
- Forms with fields but no associated submit control, including external controls (manual review)

### ARIA

Scans every visible element using `role` or any `aria-*` attribute and validates usage:

- Unknown or abstract roles, with support for space-separated fallback roles (WCAG 4.1.2)
- Unknown `aria-*` attributes (WCAG 4.1.2)
- Invalid values for token attributes — e.g. `aria-hidden="yes"` instead of "true"/"false" (WCAG 4.1.2)
- Broken ID references — `aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-owns`, `aria-errormessage`, `aria-activedescendant`, `aria-flowto` pointing to ids that don't exist (WCAG 4.1.2)
- `aria-hidden="true"` on containers that still contain focusable elements (WCAG 4.1.2)
- Redundant explicit roles the element already has implicitly, e.g. `role="button"` on `<button>` (warning)

## Installation

1. Build the extension:
   ```
   pnpm install
   pnpm build
   ```
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the `dist` folder.
4. Pin **A11y Inspector** to the toolbar, then click it to open the side panel.

Reload a tab that was already open before installing so the content script is injected. After rebuilding, click the reload icon on the extension card to pick up changes.

## Usage

- Click a tab to switch between checks; each tab keeps its own results.
- Click the refresh icon to re-scan the current page (useful after the page changes).
- Click any result card to scroll to and highlight that element on the page.
- Highlight failures show an error without discarding the other results.
- In Automated audit, use the run button, outcome filter, element highlight buttons, and expandable remediation details.
- Results are ephemeral — nothing is stored and no data leaves the page.

## Adding a new check

The architecture is deliberately modular. To add a check (e.g. form labels):

1. Define the result types in `src/shared/messages.ts` and add the new request type to `ScanRequest` and `ScanResponse`.
2. Create `src/content/<check>.ts` exporting a scan function. Use `ensureId` from `src/content/elements.ts` for stable highlight targets; the message handler in `src/content/index.ts` dispatches to your function and includes the document identity in its response.
3. Create a tab component in `src/sidepanel/tabs/` following the pattern in `HeadingsTab.tsx` / `ImagesTab.tsx`.
4. Add the tab definition in `src/sidepanel/auditTabs.ts` and its result type and render branch in `src/sidepanel/App.tsx`.

## Project structure

```
public/manifest.json        Extension manifest (MV3) — copied to dist/ on build
public/icons/               Toolbar and store icons
src/background/             Service worker; opens the side panel on toolbar click
src/content/                Page scanners (headings, contrast, images, forms, ARIA) + highlighting
src/shared/messages.ts      Message protocol and result types shared by both sides
src/sidepanel/              React UI: App shell, tab components, panel header
```

## Notes and limitations

- The focused Images tab lists `<img>` elements; axe adds its own non-text-content rules in Automated audit.
- The focused Contrast tab uses sampled solid colors, not a pixel-level rendering audit. Complex or uncertain backgrounds require manual review; small background details between sample points may not be detected.
- The focused Forms tab covers native controls. Automated audit adds axe rules for custom widgets with declared roles, but cannot infer arbitrary click-handler behavior.
- The locally bundled axe engine increases content-script size; Vite may report its standard large-chunk warning.
- Requires Chrome/Edge 114+ for the side panel API.

## Development

- `pnpm test` — builds the extension and runs scanner, panel, and real unpacked-extension Chromium tests; run `pnpm exec playwright install chromium` once if the browser is not installed
- `pnpm dev` — Vite dev server (side panel UI only; use `pnpm build` + reload for full extension testing)
- `pnpm build` — production build to `dist/`
- `pnpm typecheck` / `pnpm lint` — TypeScript and ESLint checks

Panel race/error tests use a test-only Chrome API fixture to control response timing. Real-engine fixtures exercise violations, warnings, incomplete results, open shadow roots, scope exclusions, concurrency, and network-free scanning. The unpacked-extension test additionally exercises the real service worker, manifest injection, asynchronous Chrome messaging, repeat audits, highlighting, scroll-only history updates, and rejection of stale document/route targets.
