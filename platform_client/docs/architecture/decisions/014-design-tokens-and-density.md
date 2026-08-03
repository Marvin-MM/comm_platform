# ADR 014 — Design tokens and the density system

## Context

The previous remediation reported that "semantic colour, type, radius, focus, motion and
density tokens remain centralized". Three of those did not exist:

- `--font-heading` was `var(--font-sans)`. All 60 `font-heading` usages were inert.
- There were no motion tokens at all — only a `prefers-reduced-motion` kill switch.
- The four density classes set `--page-gutter`, `--section-gap` and `--card-pad`, and a
  repository-wide search found **no other file reading any of them**. The classes appeared on
  2 of 48 pages and changed nothing visually.

A page needing a warning tone wrote `border-amber-500/30 bg-amber-500/10` inline, because no
warning token existed.

## Decision

Real tokens, and density as a mechanism rather than four unused class names.

- **Type scale named by role** (`display`, `page-title`, `section-title`, `card-title`, `body`,
  `supporting`, `label`, `caption`), each with its line height bound to it — a size without its
  leading is not a scale. `--font-heading` now points at a genuinely distinct face.
- **Semantic status roles** (`neutral`/`info`/`success`/`warning`/`danger`), each with a
  surface, a foreground and a border, defined for both themes. Status is a product concept, not
  a palette entry.
- **Four elevation levels**, defaulting to flat-with-a-border. A card is a grouping device;
  making it float by default produces a page of competing shadows where nothing reads as more
  important than anything else.
- **Three motion durations**, neutralised *as tokens* under reduced motion — so anything
  reading a duration to drive a JS animation is flattened too, not just CSS transitions.
- **Density is applied on layouts, not pages.** `components/design-system/layout.tsx` consumes
  the tokens, and each area's layout picks a density: public spacious, workspace standard,
  admin compact, judge focused. A new page inherits it and cannot forget it — which is exactly
  what made the per-page approach reach 2 of 48 screens.

## Accessibility implications

Colour is never the sole indicator: every status renders a label. The status maps are typed
`Record<Enum, …>` against the generated schema unions, so a new backend enum member becomes a
compile error rather than a silent grey fallback badge.

A bare **`d`** keypress previously toggled the theme application-wide — a single-character
shortcut on `window`, with no visible control and no opt-out, that fired while dialogs and
Radix listboxes had focus. That is a WCAG 2.2 SC 2.1.4 failure and has been replaced with a
real control in the header.

## Migration impact

12 unused `components/ui` primitives were removed, including a ~600-line `sidebar.tsx` carrying
a hydration-unsafe `Math.random()`. `audit-log-table.tsx` now uses `ui/table` instead of a
hand-rolled `<table>` with different padding.
