# ADR 010: Accessibility and responsive governance

## Context

Critical participation, submission, judging, and administration flows must meet WCAG 2.2 AA from small mobile through wide desktop.

## Decision

Require semantic landmarks/headings, a skip link, visible focus, labelled fields, announced mutation/connectivity state, managed dialogs/sheets, color-independent status, reduced motion, stable absolute dates, and keyboard-safe confirmations. Use responsive cards/detail drawers where tables would compress; preserve comparative tables with deliberate horizontal scrolling.

## Alternatives rejected

- Desktop sidebar scaled down: unusable on touch devices.
- Color-only badges or countdown-only deadlines: inaccessible/ambiguous.
- Per-second live-region countdowns: disruptive.

## Security implications

Focus and consequence copy reduce accidental destructive actions; hidden capability sections are UX only, never authorization.

## Accessibility implications

WCAG 2.2 AA is the acceptance target, including focus restoration and no keyboard traps.

## Deployment implications

Playwright projects cover desktop and small mobile; manual screen-reader checks remain release evidence.

## Migration impact

Existing accessible primitives are preserved; domain composition and route landmarks are remediated progressively.

## Testing strategy

Run axe/semantic/component tests, keyboard-only critical e2e, reduced-motion checks, responsive visual baselines, and documented VoiceOver/NVDA checks.
