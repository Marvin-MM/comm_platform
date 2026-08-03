export type RegistrationFieldType =
  | "TEXT"
  | "TEXTAREA"
  | "SELECT"
  | "MULTI_SELECT"
  | "BOOLEAN";

export interface RegistrationFieldDefinition {
  readonly key: string;
  readonly label: string;
  readonly type: RegistrationFieldType;
  readonly required: boolean;
  readonly options?: ReadonlyArray<string>;
  readonly maximumLength?: number;
}

export interface RegistrationFormDefinition {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly versionNumber: number;
  readonly status: "ACTIVE" | "RETIRED";
  readonly fields: ReadonlyArray<RegistrationFieldDefinition>;
  readonly eligibilityNotice: string | null;
  readonly createdByUserId: string;
  readonly activatedAt: Date;
  readonly retiredAt: Date | null;
  readonly createdAt: Date;
}

export interface ChallengeTermsDefinition {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly versionNumber: number;
  readonly status: "ACTIVE" | "RETIRED";
  readonly title: string;
  readonly content: string;
  readonly createdByUserId: string;
  readonly activatedAt: Date;
  readonly retiredAt: Date | null;
  readonly createdAt: Date;
}

export interface RegistrationConfiguration {
  readonly form: RegistrationFormDefinition;
  readonly terms: ChallengeTermsDefinition;
}

const FIELD_KEY = /^[a-z][a-zA-Z0-9_]{0,63}$/;

export function validateRegistrationFields(
  fields: ReadonlyArray<RegistrationFieldDefinition>,
): ReadonlyArray<string> {
  const issues: string[] = [];
  const keys = new Set<string>();
  if (fields.length > 50) issues.push("A registration form may contain at most 50 fields");

  for (const field of fields) {
    if (!FIELD_KEY.test(field.key)) issues.push(`Invalid field key: ${field.key}`);
    if (keys.has(field.key)) issues.push(`Duplicate field key: ${field.key}`);
    keys.add(field.key);
    if (field.label.trim().length < 1 || field.label.length > 200) {
      issues.push(`Field ${field.key} must have a label of 1 to 200 characters`);
    }
    if (
      field.maximumLength !== undefined &&
      (!Number.isInteger(field.maximumLength) ||
        field.maximumLength < 1 ||
        field.maximumLength > 10_000)
    ) {
      issues.push(`Field ${field.key} has an invalid maximumLength`);
    }
    const options = field.options ?? [];
    const optionField = field.type === "SELECT" || field.type === "MULTI_SELECT";
    if (optionField && (options.length < 1 || options.length > 100)) {
      issues.push(`Field ${field.key} must define between 1 and 100 options`);
    }
    if (!optionField && options.length > 0) {
      issues.push(`Field ${field.key} cannot define options`);
    }
    if (new Set(options).size !== options.length) {
      issues.push(`Field ${field.key} contains duplicate options`);
    }
    if (options.some((option) => option.length < 1 || option.length > 200)) {
      issues.push(`Field ${field.key} contains an invalid option`);
    }
  }
  return issues;
}

export function validateRegistrationAnswers(
  fields: ReadonlyArray<RegistrationFieldDefinition>,
  answers: Readonly<Record<string, unknown>>,
):
  | { readonly ok: true; readonly value: Readonly<Record<string, unknown>> }
  | { readonly ok: false; readonly issues: ReadonlyArray<string> } {
  const issues: string[] = [];
  const definitions = new Map(fields.map((field) => [field.key, field]));
  const normalized: Record<string, unknown> = {};

  for (const key of Object.keys(answers)) {
    if (!definitions.has(key)) issues.push(`Unknown registration field: ${key}`);
  }

  for (const field of fields) {
    const value = answers[field.key];
    const absent =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);
    if (absent) {
      if (field.required) issues.push(`Field ${field.key} is required`);
      continue;
    }

    if (field.type === "BOOLEAN") {
      if (typeof value !== "boolean") {
        issues.push(`Field ${field.key} must be a boolean`);
      } else {
        normalized[field.key] = value;
      }
      continue;
    }

    if (field.type === "MULTI_SELECT") {
      const allowed = new Set(field.options ?? []);
      if (
        !Array.isArray(value) ||
        value.length > allowed.size ||
        !value.every((item) => typeof item === "string" && allowed.has(item))
      ) {
        issues.push(`Field ${field.key} contains an invalid selection`);
      } else {
        normalized[field.key] = [...new Set(value)];
      }
      continue;
    }

    if (typeof value !== "string") {
      issues.push(`Field ${field.key} must be text`);
      continue;
    }
    const maximumLength = field.maximumLength ?? 2_000;
    if (value.length > maximumLength) {
      issues.push(`Field ${field.key} exceeds ${maximumLength} characters`);
    } else if (
      field.type === "SELECT" &&
      !(field.options ?? []).includes(value)
    ) {
      issues.push(`Field ${field.key} contains an invalid selection`);
    } else {
      normalized[field.key] = value;
    }
  }

  return issues.length > 0
    ? { ok: false, issues }
    : { ok: true, value: normalized };
}
