import type {
  OrgMembershipStatus,
  OrgRole,
} from "../../domain/organization/entities/OrgMembership";
import type { ParticipantStatus } from "../../domain/participation/entities/ChallengeParticipant";

export type Capability =
  | "challenge:view"
  | "challenge:register"
  | "challenge:manage"
  | "challenge:publish"
  | "challenge:schedule"
  | "team:create"
  | "team:join"
  | "team:manage"
  | "team:lock"
  | "matchmaking:manage"
  | "submission:edit"
  | "submission:finalize"
  | "submission:override"
  | "rubric:manage"
  | "score:draft"
  | "score:finalize"
  | "results:publish"
  | "announcement:create"
  | "announcement:manage"
  | "analytics:view"
  | "organization:profile:manage"
  | "organization:members:manage"
  | "organization:roles:manage"
  | "platform:organizations:review"
  | "platform:sessions:revoke"
  | "platform:users:pseudonymize"
  | "support:tickets:manage";

export interface CapabilityFacts {
  readonly authenticated?: boolean;
  readonly orgMembership?: {
    readonly role: OrgRole;
    readonly status: OrgMembershipStatus;
  } | null;
  readonly participant?: {
    readonly status: ParticipantStatus;
  } | null;
  readonly teamMembership?: {
    readonly role: "LEAD" | "MEMBER";
    readonly status: "INVITED" | "ACTIVE" | "LEFT" | "REMOVED";
  } | null;
  readonly judgeAssignment?: {
    readonly status:
      | "ASSIGNED"
      | "ACCEPTED"
      | "DECLINED"
      | "RECUSED"
      | "COMPLETED"
      | "REVOKED";
    readonly conflictStatus:
      | "NOT_DECLARED"
      | "NO_CONFLICT"
      | "CONFLICT_DECLARED";
  } | null;
  readonly ownsResource?: boolean;
  readonly publicResource?: boolean;
  readonly platformRole?: "USER" | "SUPPORT" | "SUPERADMIN" | null;
}

const ORG_ADMIN_ROLES: ReadonlySet<OrgRole> = new Set(["OWNER", "ADMIN"]);
const ORG_STAFF_ROLES: ReadonlySet<OrgRole> = new Set([
  "OWNER",
  "ADMIN",
  "STAFF",
]);

function hasActiveOrgRole(
  facts: CapabilityFacts,
  roles: ReadonlySet<OrgRole>,
): boolean {
  return (
    facts.orgMembership?.status === "ACTIVE" &&
    roles.has(facts.orgMembership.role)
  );
}

function isActiveParticipant(facts: CapabilityFacts): boolean {
  return facts.participant?.status === "ACTIVE";
}

function isActiveTeamMember(facts: CapabilityFacts): boolean {
  return facts.teamMembership?.status === "ACTIVE";
}

function isUsableJudgeAssignment(facts: CapabilityFacts): boolean {
  const assignment = facts.judgeAssignment;
  return (
    assignment != null &&
    (assignment.status === "ASSIGNED" || assignment.status === "ACCEPTED") &&
    assignment.conflictStatus !== "CONFLICT_DECLARED"
  );
}

/**
 * Pure policy service. Resource lookup and transaction-local RLS remain mandatory;
 * this service only answers whether already-resolved authorization facts grant a
 * named application capability.
 */
export class CapabilityPolicy {
  allows(capability: Capability, facts: CapabilityFacts): boolean {
    const orgAdmin = hasActiveOrgRole(facts, ORG_ADMIN_ROLES);
    const orgStaff = hasActiveOrgRole(facts, ORG_STAFF_ROLES);
    const platformSuperadmin = facts.platformRole === "SUPERADMIN";

    switch (capability) {
      case "challenge:view":
        return (
          facts.publicResource === true ||
          facts.authenticated === true ||
          orgStaff ||
          isActiveParticipant(facts) ||
          isUsableJudgeAssignment(facts)
        );
      case "challenge:register":
      case "team:create":
      case "team:join":
        return facts.authenticated === true && isActiveParticipant(facts);
      case "challenge:manage":
      case "challenge:publish":
      case "challenge:schedule":
      case "team:lock":
      case "rubric:manage":
      case "results:publish":
      case "organization:profile:manage":
      case "organization:members:manage":
      case "organization:roles:manage":
      case "analytics:view":
        return orgAdmin;
      case "team:manage":
        return (
          orgAdmin ||
          (isActiveTeamMember(facts) && facts.teamMembership?.role === "LEAD")
        );
      case "matchmaking:manage":
        return (
          orgAdmin ||
          isActiveParticipant(facts) ||
          facts.ownsResource === true
        );
      case "submission:edit":
      case "submission:finalize":
        return isActiveTeamMember(facts);
      case "submission:override":
        return orgAdmin;
      case "score:draft":
      case "score:finalize":
        return isUsableJudgeAssignment(facts);
      case "announcement:create":
        return orgAdmin;
      case "announcement:manage":
        return orgAdmin || facts.ownsResource === true;
      case "platform:organizations:review":
        return platformSuperadmin;
      case "platform:sessions:revoke":
        // Support staff handle account-takeover reports, so they can sign a user out.
        // The action is destructive-but-recoverable and always audited with a reason.
        return platformSuperadmin || facts.platformRole === "SUPPORT";
      case "platform:users:pseudonymize":
        // Irreversible. Superadmin only.
        return platformSuperadmin;
      case "support:tickets:manage":
        return (
          platformSuperadmin ||
          facts.platformRole === "SUPPORT"
        );
    }
  }
}

export const capabilityPolicy = new CapabilityPolicy();
