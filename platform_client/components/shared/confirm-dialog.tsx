"use client";

import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /**
   * What will happen — not "are you sure".
   *
   * §29.2: a confirmation exists to let someone decline once they understand the consequence,
   * which requires stating it. "Are you sure?" adds a click and no information.
   */
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  loading?: boolean;
  /** Disables confirmation while a required input inside `children` is incomplete. */
  confirmDisabled?: boolean;
  /** Extra content between the description and the actions — a reason field, a re-auth prompt. */
  children?: ReactNode;
  /**
   * Returns `unknown` rather than `void` so a call site can pass `mutateAsync(...)` directly.
   * A `Promise<void>` signature forces every caller to wrap it just to discard a value the
   * dialog never reads.
   */
  onConfirm: () => unknown;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading,
  confirmDisabled,
  children,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-supporting text-muted-foreground">
              {description}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {children}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            disabled={loading || confirmDisabled}
            className={
              variant === "destructive"
                ? "bg-destructive text-white hover:bg-destructive/90"
                : undefined
            }
            onClick={(e) => {
              // Prevented so the dialog stays open while the mutation runs and can show its
              // error in place; closing first would drop the user back to a page with no
              // indication of what happened.
              e.preventDefault();
              void onConfirm();
            }}
          >
            {loading ? "Working…" : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
