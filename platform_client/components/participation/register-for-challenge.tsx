"use client";

import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  useChallengeRegistrationConfigurationQuery,
  useMyChallengeRegistrationsQuery,
  useRegisterForChallengeMutation,
  useWithdrawChallengeRegistrationMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/shared/error-state";

/**
 * Challenge registration is separate from organization membership.
 */
export function RegisterForChallenge({
  challengeId,
  registrationMode,
  operationalPhase,
}: {
  challengeId: string;
  registrationMode: string;
  operationalPhase: string;
}) {
  const qc = useQueryClient();
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const regs = useMyChallengeRegistrationsQuery(undefined, {
    queryKey: queryKeys.myRegistrations,
  });
  const configuration = useChallengeRegistrationConfigurationQuery(
    { challengeId },
    {
      queryKey:
        queryKeys.challengeRegistrationConfiguration(challengeId),
      enabled: registrationMode !== "CLOSED",
      retry: false,
      staleTime: 60_000,
    },
  );

  const existing = regs.data?.myChallengeRegistrations.find(
    (r) => r.challengeId === challengeId,
  );

  const withdraw = useWithdrawChallengeRegistrationMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.myRegistrations });
      toast.success("Registration withdrawn");
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  });
  const register = useRegisterForChallengeMutation({
    onSuccess: async (data) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.myRegistrations }),
        qc.invalidateQueries({ queryKey: queryKeys.myWork }),
      ]);
      toast.success(
        data.registerForChallenge.status === "APPROVED"
          ? "Registration approved"
          : "Registration submitted",
      );
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  });

  if (existing && existing.status !== "WITHDRAWN") {
    return (
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <p className="text-sm">
          Registration status:{" "}
          <strong className="font-medium">{existing.status}</strong>
        </p>
        {existing.status === "SUBMITTED" ||
        existing.status === "UNDER_REVIEW" ||
        existing.status === "WAITLISTED" ||
        existing.status === "APPROVED" ? (
          <Button
            variant="outline"
            size="sm"
            disabled={withdraw.isPending}
            onClick={() => withdraw.mutate({ challengeId })}
          >
            Withdraw registration
          </Button>
        ) : null}
        {existing.status === "REJECTED" ? (
          <p className="text-sm text-muted-foreground">
            Your registration was rejected. Contact the organizer if you believe
            this is an error.
          </p>
        ) : null}
      </div>
    );
  }

  if (registrationMode === "CLOSED") {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm" role="status">
        Registration is closed for this challenge.
      </div>
    );
  }

  if (registrationMode === "INVITE_ONLY") {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm" role="status">
        Registration is invitation-only. Use the invitation sent by the
        organizer to participate.
      </div>
    );
  }

  if (
    operationalPhase !== "REGISTRATION_OPEN" &&
    operationalPhase !== "TEAM_FORMATION"
  ) {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm" role="status">
        Registration is not open during the current challenge phase.
      </div>
    );
  }

  if (configuration.isLoading) {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm" role="status">
        Loading the registration form…
      </div>
    );
  }

  if (configuration.isError || !configuration.data) {
    return (
      <ErrorState
        message={mapGraphqlError(configuration.error)}
        onRetry={() => configuration.refetch()}
      />
    );
  }

  const { form, terms } =
    configuration.data.challengeRegistrationConfiguration;

  return (
    <form
      className="rounded-xl border bg-card p-4 space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!acceptedTerms) {
          toast.error("Accept the current terms to register");
          return;
        }
        const data = new FormData(event.currentTarget);
        const answers = Object.fromEntries(
          form.fields.map((field) => {
            if (field.type === "BOOLEAN") {
              return [field.key, data.get(field.key) === "on"];
            }
            if (field.type === "MULTI_SELECT") {
              return [field.key, data.getAll(field.key).map(String)];
            }
            return [field.key, String(data.get(field.key) ?? "").trim()];
          }),
        );
        const missing = form.fields.find((field) => {
          if (!field.required) return false;
          const value = answers[field.key];
          return (
            value === false ||
            value === "" ||
            (Array.isArray(value) && value.length === 0)
          );
        });
        if (missing) {
          toast.error(`Complete the required field: ${missing.label}`);
          return;
        }
        register.mutate({
          challengeId,
          termsId: terms.id,
          formVersionId: form.id,
          answers,
        });
      }}
    >
      <div>
        <h3 className="font-semibold">Register for this challenge</h3>
        <p className="text-sm text-muted-foreground">
          Registration is not the same as joining the host organization. You
          can participate in public challenges after registering here.
        </p>
      </div>
      {form.eligibilityNotice ? (
        <div
          className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 text-sm"
          role="note"
        >
          <strong>Eligibility:</strong> {form.eligibilityNotice}
        </div>
      ) : null}
      {form.fields.map((field) => (
        <div className="space-y-2" key={field.key}>
          {field.type !== "BOOLEAN" ? (
            <Label htmlFor={`registration-${field.key}`}>
              {field.label}
              {field.required ? " *" : ""}
            </Label>
          ) : null}
          {field.type === "TEXT" ? (
            <Input
              id={`registration-${field.key}`}
              name={field.key}
              required={field.required}
              maxLength={field.maximumLength ?? undefined}
            />
          ) : field.type === "TEXTAREA" ? (
            <Textarea
              id={`registration-${field.key}`}
              name={field.key}
              required={field.required}
              maxLength={field.maximumLength ?? undefined}
              rows={4}
            />
          ) : field.type === "SELECT" ? (
            <select
              id={`registration-${field.key}`}
              name={field.key}
              required={field.required}
              defaultValue=""
              className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="" disabled>
                Select an option
              </option>
              {field.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : field.type === "MULTI_SELECT" ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                {field.label}
                {field.required ? " *" : ""}
              </legend>
              {field.options.map((option) => (
                <label
                  className="flex items-center gap-2 text-sm"
                  key={option}
                >
                  <Checkbox
                    name={field.key}
                    value={option}
                  />
                  {option}
                </label>
              ))}
            </fieldset>
          ) : (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                id={`registration-${field.key}`}
                name={field.key}
                required={field.required}
              />
              <span>
                {field.label}
                {field.required ? " *" : ""}
              </span>
            </label>
          )}
        </div>
      ))}
      <section
        className="max-h-64 overflow-y-auto rounded-lg border p-4"
        aria-labelledby="challenge-terms-title"
      >
        <h4 id="challenge-terms-title" className="font-semibold">
          {terms.title}
        </h4>
        <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
          {terms.content}
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Terms version {terms.versionNumber}, activated{" "}
          {new Date(terms.activatedAt).toLocaleDateString()}.
        </p>
      </section>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox
          checked={acceptedTerms}
          onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
          required
        />
        <span>I accept the terms shown above.</span>
      </label>
      <Button
        type="submit"
        disabled={!acceptedTerms || register.isPending}
      >
        {register.isPending ? "Submitting…" : "Submit registration"}
      </Button>
    </form>
  );
}
