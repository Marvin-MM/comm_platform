"use client";

import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type PasswordFieldProps = React.ComponentPropsWithoutRef<typeof Input> & {
  label: string;
  description?: string;
  error?: string;
};

/**
 * A password input with an accessible visibility toggle (§18.1, §29.1).
 *
 * Details that matter and are easy to get wrong:
 *
 *  - The toggle is a real `<button type="button">`. Inside a form, a button without an
 *    explicit type submits it, so revealing a password would submit the form.
 *  - It is **not** `aria-hidden`. A sighted-keyboard or screen-reader user needs this control
 *    as much as anyone; the icon carries `aria-hidden` and the button carries the label.
 *  - `aria-pressed` communicates the toggle's state, so it is not announced identically in
 *    both positions.
 *  - The error is wired through `aria-describedby` and announced via `role="alert"`, rather
 *    than being red text the assistive layer never sees.
 */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField({ label, description, error, className, id, ...props }, ref) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const errorId = `${fieldId}-error`;
    const descriptionId = `${fieldId}-description`;
    const [visible, setVisible] = useState(false);

    const describedBy =
      [description ? descriptionId : null, error ? errorId : null]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div className="space-y-1.5">
        <Label htmlFor={fieldId}>{label}</Label>
        {description && (
          <p id={descriptionId} className="text-caption text-muted-foreground">
            {description}
          </p>
        )}
        <div className="relative">
          <Input
            {...props}
            id={fieldId}
            ref={ref}
            type={visible ? "text" : "password"}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn("pr-11", className)}
          />
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            aria-pressed={visible}
            aria-label={visible ? "Hide password" : "Show password"}
            // 44px target: comfortably above the WCAG 2.2 minimum without pushing the input
            // taller than the fields beside it.
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {visible ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-caption text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  },
);
