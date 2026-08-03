"use client";

import { Surface, FieldStack } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { useUpdateProfileMutation } from "@/lib/graphql/generated/hooks";
import { updateProfileSchema } from "@/lib/validation/domain";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { SessionUser } from "@/lib/auth/session";

/**
 * The form's own shape, which is not the mutation's shape.
 *
 * `skills` is a list on the wire but a comma-separated text field on screen. The previous
 * version registered it as `z.array(string)` and then bound it to an `<Input>` with a manual
 * `onChange` + `setValue` and a `defaultValue` living outside react-hook-form — so the
 * resolver and the DOM disagreed about the field's type, and the submit handler papered over
 * it with `values.skills as unknown as string`. That cast was the only type escape hatch in
 * the entire codebase, and it was hiding a real bug: the field was uncontrolled, so
 * `form.reset()` and the dirty-state tracking never saw it.
 *
 * Modelling the text as text and converting once, on submit, removes the mismatch instead of
 * casting around it.
 */
const formSchema = updateProfileSchema
  .omit({ skills: true })
  .extend({ skillsText: z.string().max(500, "Keep skills under 500 characters") });

type FormValues = z.infer<typeof formSchema>;

/** Split, trim, drop blanks, and de-duplicate case-insensitively while keeping first casing. */
function parseSkills(text: string): string[] {
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const raw of text.split(",")) {
    const skill = raw.trim();
    if (!skill) continue;
    const key = skill.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(skill);
  }
  return skills;
}

export function ProfileForm({ user }: { user: SessionUser }) {
  const router = useRouter();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      displayName: user.displayName,
      bio: user.bio ?? "",
      skillsText: user.skills.join(", "),
      linkedInUrl: user.linkedInUrl ?? "",
      githubUrl: user.githubUrl ?? "",
      twitterUrl: user.twitterUrl ?? "",
    },
  });

  const mut = useUpdateProfileMutation({
    onSuccess: (_data, variables) => {
      // Reset to what was actually saved, so the form is no longer dirty and the
      // unsaved-changes guard stops firing.
      form.reset({
        displayName: variables.displayName ?? user.displayName,
        bio: variables.bio ?? "",
        // `skills` is typed as a list-or-single value by codegen's input mapping; normalise
        // before joining so a single-skill save does not throw.
        skillsText: [variables.skills ?? []].flat().join(", "),
        linkedInUrl: variables.linkedInUrl ?? "",
        githubUrl: variables.githubUrl ?? "",
        twitterUrl: variables.twitterUrl ?? "",
      });
      toast.success("Profile updated");
      router.refresh();
    },
    onError: (err: unknown) => {
      const mapped = mapGraphqlErrorDetailed(err);
      // Server field errors land on their fields rather than in a toast the user has to
      // match back to an input by hand.
      let attached = false;
      for (const [path, message] of Object.entries(mapped.fieldErrors)) {
        if (path in form.getValues()) {
          form.setError(path as keyof FormValues, { message });
          attached = true;
        }
      }
      if (!attached) toast.error(mapped.message);
    },
  });

  const errors = form.formState.errors;

  return (
    <Surface>
      <form
        onSubmit={form.handleSubmit((values) =>
          mut.mutateAsync({
            displayName: values.displayName,
            bio: values.bio || null,
            skills: parseSkills(values.skillsText),
            linkedInUrl: values.linkedInUrl || null,
            githubUrl: values.githubUrl || null,
            twitterUrl: values.twitterUrl || null,
          }),
        )}
        noValidate
      >
        <FieldStack>
          <Field
            id="displayName"
            label="Display name"
            error={errors.displayName?.message}
          >
            <Input
              id="displayName"
              autoComplete="name"
              aria-invalid={errors.displayName ? true : undefined}
              {...form.register("displayName")}
            />
          </Field>

          <Field id="bio" label="Bio" error={errors.bio?.message}>
            <Textarea id="bio" rows={4} {...form.register("bio")} />
          </Field>

          <Field
            id="skillsText"
            label="Skills"
            description="Separate with commas — they help teams find you during matchmaking."
            error={errors.skillsText?.message}
          >
            <Input
              id="skillsText"
              placeholder="React, PostgreSQL, product design"
              {...form.register("skillsText")}
            />
          </Field>

          <Field id="githubUrl" label="GitHub URL" error={errors.githubUrl?.message}>
            <Input
              id="githubUrl"
              type="url"
              inputMode="url"
              {...form.register("githubUrl")}
            />
          </Field>

          <Field id="linkedInUrl" label="LinkedIn URL" error={errors.linkedInUrl?.message}>
            <Input
              id="linkedInUrl"
              type="url"
              inputMode="url"
              {...form.register("linkedInUrl")}
            />
          </Field>

          <Field id="twitterUrl" label="Twitter / X URL" error={errors.twitterUrl?.message}>
            <Input
              id="twitterUrl"
              type="url"
              inputMode="url"
              {...form.register("twitterUrl")}
            />
          </Field>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={mut.isPending || !form.formState.isDirty}>
              {mut.isPending ? "Saving…" : "Save profile"}
            </Button>
            {form.formState.isDirty && !mut.isPending && (
              <span className="text-caption text-muted-foreground">Unsaved changes</span>
            )}
          </div>
        </FieldStack>
      </form>
    </Surface>
  );
}

/** Label, optional description and error, wired together with the right ARIA relationships. */
function Field({
  id,
  label,
  description,
  error,
  children,
}: {
  id: string;
  label: string;
  description?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {description && (
        <p id={`${id}-description`} className="text-caption text-muted-foreground">
          {description}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-caption text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
