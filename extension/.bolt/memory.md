# Project memory

## Product intent & audience

- Chrome/Edge side panel extension for accessibility checking ("A11y Inspector").
- Modular, tabbed layout; v1 ships Headings and Contrast tabs, designed to grow with future a11y checks (focus order, ARIA labels, etc.).
- Audience: developers/auditors verifying page accessibility against WCAG 2.1 AA.

## Brand personality & voice

- Developer-tool tone: precise, technical, concise.
- WCAG references cited alongside issues (e.g., specific success criteria).

## Visual design & UX direction

- Side panel UI, tabbed navigation between checks.
- Headings tab: document-order list, indented by level, colored level chips (h1–h6); summary badges at top; problem items shown as red cards with issue + WCAG reference.
- Contrast tab: list of failing visible-text elements sorted worst-first; shows actual colors, computed ratio, required ratio (4.5:1 normal, 3:1 large).
- Click any item → page scrolls to element and highlights with teal outline.
- Lucide React icons used throughout (per `.bolt/prompt`); Tailwind CSS for styling.

## Decisions, constraints & rationale

- Chrome/Edge only — Manifest V3 side panel API; no Firefox/Safari support targeted.
- WCAG 2.1 AA is the compliance standard (4.5:1 / 3:1 contrast thresholds).
- Results are ephemeral: no persistence, no data leaves the page.
- Architecture: React side panel (built by Vite) + content script (page scanning) + background worker (opens panel on toolbar click) + manifest.
- Message protocol pattern established between content script and side panel; new checks = new tab entry + new scan function reusing the same protocol.
- Build outputs to `dist/`; load unpacked via extensions Developer mode.
- Chrome type definitions added for `chrome.*` APIs.

## Open questions & assumptions

- Live browser testing not yet performed (no browser in build env); click-to-highlight and scanning behaviors need a smoke test.
- Assuming side panel API availability on target Chrome/Edge versions.
- Future tab additions (focus order, ARIA labels) not yet scoped or prioritized.