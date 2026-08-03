import { GraphQLError, type ValidationRule } from "graphql";

export type IntrospectionPolicy = "auto" | "on" | "off";

/**
 * Whether introspection is permitted for this deployment (§11).
 *
 * `auto` means "enabled outside production": local development and CI want it, a public
 * deployment generally should not advertise its full schema. `on` and `off` are explicit
 * overrides; production configuration additionally requires the persisted-operation
 * allow-list before `on` is accepted, so turning it on is a deliberate, paired decision.
 */
export function introspectionEnabled(
  policy: IntrospectionPolicy,
  nodeEnv: string,
): boolean {
  if (policy === "on") return true;
  if (policy === "off") return false;
  return nodeEnv !== "production";
}

const INTROSPECTION_FIELDS = new Set(["__schema", "__type"]);

/**
 * Rejects introspection fields at validation time.
 *
 * Applied as a validation rule rather than by stripping the result, so a disallowed query is
 * refused before execution and the client gets a clear error instead of a silently empty
 * schema. `__typename` stays available — it is required for normal client cache behaviour and
 * reveals nothing beyond the type of a value the caller is already authorized to read.
 */
export function createIntrospectionRule(): ValidationRule {
  return (context) => ({
    Field(node) {
      if (!INTROSPECTION_FIELDS.has(node.name.value)) return;
      context.reportError(
        new GraphQLError("GraphQL introspection is disabled", {
          nodes: [node],
          extensions: { code: "INTROSPECTION_DISABLED" },
        }),
      );
    },
  });
}
