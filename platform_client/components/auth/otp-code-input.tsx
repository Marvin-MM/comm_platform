"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useId } from "react";

type OtpCodeInputProps = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
};

/**
 * Single accessible 6-digit OTP field (may be styled segmented).
 * autocomplete=one-time-code for mobile autofill.
 */
export function OtpCodeInput({
  value,
  onChange,
  label = "Verification code",
  error,
  disabled,
  autoFocus,
  className,
}: OtpCodeInputProps) {
  const id = useId();
  const digits = value.replace(/\D/g, "").slice(0, 6);

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        value={digits}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="font-mono text-lg tracking-[0.4em] tabular-nums"
        placeholder="000000"
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(next);
        }}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text");
          onChange(text.replace(/\D/g, "").slice(0, 6));
        }}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Enter the 6-digit code. Leading zeros are preserved.
        </p>
      )}
    </div>
  );
}
