import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Layout primitives that consume the density tokens (§14.1).
 *
 * These exist so density is a real mechanism rather than four CSS classes nothing reads.
 * Before this, `.density-public` and friends set `--page-gutter`, `--section-gap` and
 * `--card-pad`, and a repository-wide search found no other file referencing any of them —
 * the classes appeared on 2 of 48 pages and changed nothing visually.
 *
 * The rule is: a page picks a density once, and every primitive below inherits it. A component
 * that hard-codes `p-4` opts itself out of that and should be using one of these instead.
 */

export type Density = "public" | "workspace" | "admin" | "judge";

const DENSITY_CLASS: Record<Density, string> = {
  public: "density-public",
  workspace: "density-workspace",
  admin: "density-admin",
  judge: "density-judge",
};

/**
 * The outermost element of a page. Sets the density and the horizontal gutter.
 *
 * `maxWidth` is capped rather than fluid because a line of body text becomes hard to read
 * past roughly 75 characters, and an admin table is easier to scan when it does not stretch
 * across an ultrawide display.
 */
export function Page({
  density = "workspace",
  width = "standard",
  className,
  children,
}: {
  density?: Density;
  width?: "narrow" | "standard" | "wide" | "full";
  className?: string;
  children: ReactNode;
}) {
  const widthClass = {
    narrow: "max-w-2xl",
    standard: "max-w-5xl",
    wide: "max-w-7xl",
    full: "max-w-none",
  }[width];

  return (
    <div
      className={cn(
        DENSITY_CLASS[density],
        "mx-auto w-full px-(--space-page-gutter)",
        widthClass,
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Vertical rhythm between major regions of a page. */
export function PageSections({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-(--space-section-gap)", className)}>
      {children}
    </div>
  );
}

/**
 * A titled region.
 *
 * The heading level is explicit rather than inferred, because a correct document outline
 * cannot be guessed from nesting depth — and an incorrect one is the single most common
 * screen-reader complaint on a dashboard (§31).
 */
export function Section({
  title,
  description,
  actions,
  headingLevel = 2,
  className,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
  children: ReactNode;
}) {
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";

  return (
    <section className={cn("flex flex-col gap-4", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {title && (
              <Heading className="font-heading text-section-title text-foreground">
                {title}
              </Heading>
            )}
            {description && (
              <p className="text-supporting text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * A bounded surface.
 *
 * Elevation defaults to flat-with-a-border. A card is a grouping device; making it float by
 * default produces a page of competing shadows in which nothing reads as more important than
 * anything else.
 */
export function Surface({
  elevation = 0,
  tone,
  className,
  children,
}: {
  elevation?: 0 | 1 | 2 | 3;
  tone?: "info" | "success" | "warning" | "danger";
  className?: string;
  children: ReactNode;
}) {
  const shadow = ["shadow-e0", "shadow-e1", "shadow-e2", "shadow-e3"][elevation];
  const toneClass = tone
    ? {
        info: "border-status-info-border bg-status-info-surface",
        success: "border-status-success-border bg-status-success-surface",
        warning: "border-status-warning-border bg-status-warning-surface",
        danger: "border-status-danger-border bg-status-danger-surface",
      }[tone]
    : "border-border bg-card";

  return (
    <div
      className={cn(
        "rounded-xl border p-(--space-card-pad)",
        toneClass,
        shadow,
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Consistent vertical spacing between form fields, so forms do not each invent their own. */
export function FieldStack({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-(--space-field-gap)", className)}>
      {children}
    </div>
  );
}

/**
 * A page heading with optional supporting text and actions.
 *
 * Always renders an `h1`. Every page needs exactly one, and leaving it to each page produced
 * screens with none and screens with several.
 */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      {breadcrumbs}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <h1 className="font-heading text-page-title text-foreground">{title}</h1>
          {description && (
            <p className="max-w-2xl text-supporting text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}
