import { describe, expect, test } from "bun:test";
import {
  validateRegistrationAnswers,
  validateRegistrationFields,
  type RegistrationFieldDefinition,
} from "../../../../src/domain/participation/services/RegistrationDefinition";

const fields: RegistrationFieldDefinition[] = [
  {
    key: "motivation",
    label: "Motivation",
    type: "TEXTAREA",
    required: true,
    maximumLength: 100,
  },
  {
    key: "track",
    label: "Track",
    type: "SELECT",
    required: true,
    options: ["Climate", "Health"],
  },
  {
    key: "skills",
    label: "Skills",
    type: "MULTI_SELECT",
    required: false,
    options: ["Design", "Engineering"],
  },
  {
    key: "eligible",
    label: "Eligibility",
    type: "BOOLEAN",
    required: true,
  },
];

describe("authoritative registration definition", () => {
  test("accepts typed answers and normalizes duplicate multi-select values", () => {
    expect(validateRegistrationFields(fields)).toEqual([]);
    const result = validateRegistrationAnswers(fields, {
      motivation: "Build something useful",
      track: "Climate",
      skills: ["Design", "Design"],
      eligible: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.skills).toEqual(["Design"]);
  });

  test("rejects unknown, missing, and out-of-option answers", () => {
    const result = validateRegistrationAnswers(fields, {
      unexpected: "not allowed",
      track: "Unknown",
      eligible: "yes",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toContain("Unknown registration field: unexpected");
      expect(result.issues).toContain("Field motivation is required");
      expect(result.issues).toContain("Field track contains an invalid selection");
      expect(result.issues).toContain("Field eligible must be a boolean");
    }
  });

  test("rejects duplicate field keys and malformed option definitions", () => {
    const issues = validateRegistrationFields([
      fields[0]!,
      { ...fields[0]!, type: "SELECT", options: [] },
    ]);
    expect(issues).toContain("Duplicate field key: motivation");
    expect(issues).toContain(
      "Field motivation must define between 1 and 100 options",
    );
  });
});
