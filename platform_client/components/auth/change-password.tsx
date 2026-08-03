"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";

import { Surface, FieldStack } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { broadcastSession } from "@/lib/auth/session-events";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { passwordSchema } from "@/lib/validation/auth";
import { useChangePasswordMutation } from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { PasswordField } from "@/components/auth/password-field";

/**
 * Change password while signed in (§18.6).
 *
 * The confirmation field is validated here rather than server-side because it is not a server
 * concept — the backend receives one new password. Everything else (length, breach status,
 * "different from current") is the server's call, and its verdict is mapped onto the field it
 * concerns rather than shown as a banner.
 */
const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    message: "Choose a password different from your current one",
    path: ["newPassword"],
  });

type Values = z.infer<typeof schema>;

export function ChangePassword() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const changePassword = useChangePasswordMutation({
    onSuccess: async () => {
      form.reset();
      // The server rotates this session and revokes every other one. Say so, because the user
      // is about to find their other devices signed out and should know why.
      toast.success("Password changed. All other devices were signed out.");
      broadcastSession({ type: "security-change" });
      await queryClient.invalidateQueries();
      router.refresh();
    },
    onError: (error: unknown) => {
      const mapped = mapGraphqlErrorDetailed(error);

      // A wrong current password belongs on that field, not in a toast the user has to
      // connect back to an input themselves.
      if (mapped.code === "UNAUTHENTICATED" || mapped.code === "RECENT_AUTH_REQUIRED") {
        form.setError("currentPassword", {
          message: "That password is not correct.",
        });
        return;
      }
      if (
        mapped.code === "PASSWORD_COMPROMISED" ||
        mapped.code === "PASSWORD_UNCHANGED" ||
        mapped.code === "VALIDATION_FAILED"
      ) {
        form.setError("newPassword", { message: mapped.message });
        return;
      }
      // Server-supplied field errors win over any local guess about where they belong.
      for (const [path, message] of Object.entries(mapped.fieldErrors)) {
        form.setError(path as keyof Values, { message });
      }
      if (Object.keys(mapped.fieldErrors).length === 0) {
        form.setError("root", { message: mapped.message });
      }
    },
  });

  const rootError = form.formState.errors.root?.message;

  return (
    <Surface className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-section-title">Password</h2>
        <p className="text-supporting text-muted-foreground">
          Changing your password signs you out everywhere else.
        </p>
      </div>

      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          changePassword.mutateAsync({
            currentPassword: values.currentPassword,
            newPassword: values.newPassword,
          }),
        )}
      >
        <FieldStack>
          {rootError && (
            <p
              role="alert"
              className="rounded-lg border border-status-danger-border bg-status-danger-surface px-3 py-2 text-supporting text-status-danger-foreground"
            >
              {rootError}
            </p>
          )}

          <PasswordField
            label="Current password"
            autoComplete="current-password"
            error={form.formState.errors.currentPassword?.message}
            {...form.register("currentPassword")}
          />
          <PasswordField
            label="New password"
            autoComplete="new-password"
            description="At least 10 characters. Avoid anything you have used on another site."
            error={form.formState.errors.newPassword?.message}
            {...form.register("newPassword")}
          />
          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            error={form.formState.errors.confirmPassword?.message}
            {...form.register("confirmPassword")}
          />

          <div>
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? "Changing…" : "Change password"}
            </Button>
          </div>
        </FieldStack>
      </form>
    </Surface>
  );
}
