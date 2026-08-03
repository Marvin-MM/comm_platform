# ADR 007: Design system and density

## Context

The application used accessible primitives but retained scaffold-like, card-heavy visual patterns and declared density tokens inconsistently.

## Decision

Use semantic CSS color, type, radius, focus, motion, and density tokens. Keep Radix/shadcn as primitives; compose domain components for status, forms, confirmations, empty/error/loading states, tables, and responsive cards. Public, workspace, admin, and judge surfaces use distinct density classes.

## Alternatives rejected

- Forking primitive internals: increases accessibility and upgrade risk.
- One global density: harms both public discovery and admin/judge data work.
- Decorative motion/shadows everywhere: obscures hierarchy.

## Security implications

Confirmation components state consequences for security-sensitive and immutable actions.

## Accessibility implications

Visible focus, text state labels, reduced motion, contrast-safe semantic roles, and touch-size controls are mandatory.

## Deployment implications

System/self-hostable font stacks avoid build-time network fetches.

## Migration impact

Existing components migrate incrementally; one-off styles should be consolidated when touched.

## Testing strategy

Use axe, keyboard assertions, reduced-motion checks, small-mobile/tablet/desktop visual baselines, and contrast review.
