"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  type RegistrationFieldType,
  useChallengeRegistrationConfigurationQuery,
  useConfigureChallengeRegistrationMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type FieldDraft = {
  key: string;
  label: string;
  type: RegistrationFieldType;
  required: boolean;
  options: string;
  maximumLength: string;
};

const emptyField = (): FieldDraft => ({
  key: "",
  label: "",
  type: "TEXT",
  required: false,
  options: "",
  maximumLength: "",
});

export function RegistrationConfigurationEditor({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const hydrated = useRef<string | null>(null);
  const [fields, setFields] = useState<FieldDraft[]>([]);
  const [eligibilityNotice, setEligibilityNotice] = useState("");
  const [termsTitle, setTermsTitle] = useState("");
  const [termsContent, setTermsContent] = useState("");
  const query = useChallengeRegistrationConfigurationQuery(
    { challengeId },
    {
      queryKey:
        queryKeys.challengeRegistrationConfiguration(challengeId),
      retry: false,
    },
  );
  const configuration = query.data?.challengeRegistrationConfiguration;

  useEffect(() => {
    if (!configuration || hydrated.current === configuration.form.id) return;
    hydrated.current = configuration.form.id;
    setFields(
      configuration.form.fields.map((field) => ({
        key: field.key,
        label: field.label,
        type: field.type,
        required: field.required,
        options: field.options.join(", "),
        maximumLength: field.maximumLength
          ? String(field.maximumLength)
          : "",
      })),
    );
    setEligibilityNotice(configuration.form.eligibilityNotice ?? "");
    setTermsTitle(configuration.terms.title);
    setTermsContent(configuration.terms.content);
  }, [configuration]);

  const configure = useConfigureChallengeRegistrationMutation({
    onSuccess: async () => {
      hydrated.current = null;
      await Promise.all([
        qc.invalidateQueries({
          queryKey:
            queryKeys.challengeRegistrationConfiguration(challengeId),
        }),
        qc.invalidateQueries({
          queryKey:
            queryKeys.challengePublishReadiness(orgId, challengeId),
        }),
      ]);
      toast.success("New immutable registration form and terms activated");
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  });

  function updateField(index: number, patch: Partial<FieldDraft>) {
    setFields((current) =>
      current.map((field, fieldIndex) =>
        fieldIndex === index ? { ...field, ...patch } : field,
      ),
    );
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-5">
      <div>
        <h3 className="font-semibold">Registration form and terms</h3>
        <p className="text-sm text-muted-foreground">
          Saving activates new immutable versions. Existing registrations retain
          the exact versions they accepted.
        </p>
        {configuration ? (
          <p className="mt-1 text-xs text-muted-foreground">
            Active form v{configuration.form.versionNumber} · terms v
            {configuration.terms.versionNumber}
          </p>
        ) : query.isLoading ? (
          <p className="mt-1 text-xs text-muted-foreground">
            Loading the active configuration…
          </p>
        ) : (
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
            No active configuration. Create one before publishing.
          </p>
        )}
      </div>

      <div className="space-y-3">
        {fields.map((field, index) => (
          <fieldset
            key={`${index}-${field.key}`}
            className="grid gap-3 rounded-lg border p-4 md:grid-cols-2"
          >
            <legend className="px-1 text-sm font-medium">
              Field {index + 1}
            </legend>
            <div className="space-y-1">
              <Label htmlFor={`registration-key-${index}`}>Stable key</Label>
              <Input
                id={`registration-key-${index}`}
                value={field.key}
                pattern="[A-Za-z][A-Za-z0-9_]*"
                required
                onChange={(event) =>
                  updateField(index, { key: event.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`registration-label-${index}`}>Label</Label>
              <Input
                id={`registration-label-${index}`}
                value={field.label}
                required
                onChange={(event) =>
                  updateField(index, { label: event.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`registration-type-${index}`}>Type</Label>
              <select
                id={`registration-type-${index}`}
                className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                value={field.type}
                onChange={(event) =>
                  updateField(index, {
                    type: event.target.value as RegistrationFieldType,
                  })
                }
              >
                <option value="TEXT">Short text</option>
                <option value="TEXTAREA">Long text</option>
                <option value="SELECT">Single select</option>
                <option value="MULTI_SELECT">Multiple select</option>
                <option value="BOOLEAN">Checkbox</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`registration-max-${index}`}>
                Maximum length
              </Label>
              <Input
                id={`registration-max-${index}`}
                type="number"
                min={1}
                value={field.maximumLength}
                disabled={
                  field.type !== "TEXT" && field.type !== "TEXTAREA"
                }
                onChange={(event) =>
                  updateField(index, {
                    maximumLength: event.target.value,
                  })
                }
              />
            </div>
            {field.type === "SELECT" || field.type === "MULTI_SELECT" ? (
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor={`registration-options-${index}`}>
                  Options (comma-separated)
                </Label>
                <Input
                  id={`registration-options-${index}`}
                  value={field.options}
                  required
                  onChange={(event) =>
                    updateField(index, { options: event.target.value })
                  }
                />
              </div>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={field.required}
                onCheckedChange={(checked) =>
                  updateField(index, { required: checked === true })
                }
              />
              Required
            </label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-fit"
              onClick={() =>
                setFields((current) =>
                  current.filter((_, fieldIndex) => fieldIndex !== index),
                )
              }
            >
              Remove field
            </Button>
          </fieldset>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => setFields((current) => [...current, emptyField()])}
        >
          Add registration field
        </Button>
      </div>

      <div className="space-y-2">
        <Label htmlFor="eligibility-notice">Eligibility notice</Label>
        <Textarea
          id="eligibility-notice"
          value={eligibilityNotice}
          onChange={(event) => setEligibilityNotice(event.target.value)}
          rows={3}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="terms-title">Terms title</Label>
        <Input
          id="terms-title"
          value={termsTitle}
          onChange={(event) => setTermsTitle(event.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="terms-content">Terms content</Label>
        <Textarea
          id="terms-content"
          value={termsContent}
          onChange={(event) => setTermsContent(event.target.value)}
          rows={8}
          required
        />
      </div>
      <Button
        disabled={configure.isPending}
        onClick={() => {
          const normalized = fields.map((field) => ({
            key: field.key.trim(),
            label: field.label.trim(),
            type: field.type,
            required: field.required,
            options:
              field.type === "SELECT" || field.type === "MULTI_SELECT"
                ? field.options
                    .split(",")
                    .map((option) => option.trim())
                    .filter(Boolean)
                : null,
            maximumLength:
              (field.type === "TEXT" || field.type === "TEXTAREA") &&
              field.maximumLength
                ? Number(field.maximumLength)
                : null,
          }));
          const keys = normalized.map((field) => field.key);
          if (
            normalized.some(
              (field) =>
                !/^[A-Za-z][A-Za-z0-9_]*$/.test(field.key) ||
                !field.label ||
                ((field.type === "SELECT" ||
                  field.type === "MULTI_SELECT") &&
                  !field.options?.length),
            ) ||
            new Set(keys).size !== keys.length
          ) {
            toast.error(
              "Use unique field keys and complete every label and option list.",
            );
            return;
          }
          if (!termsTitle.trim() || !termsContent.trim()) {
            toast.error("Terms title and content are required");
            return;
          }
          configure.mutate({
            orgId,
            challengeId,
            fields: normalized,
            eligibilityNotice: eligibilityNotice.trim() || null,
            termsTitle: termsTitle.trim(),
            termsContent: termsContent.trim(),
          });
        }}
      >
        {configure.isPending
          ? "Activating versions…"
          : "Activate new registration configuration"}
      </Button>
    </section>
  );
}
