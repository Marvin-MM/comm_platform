import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type {
  JudgeAssignmentRepository,
  JudgingPolicyRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { Transaction } from "../../domain/shared-kernel/ports/UnitOfWork";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

/**
 * Decides whether a given viewer must see a challenge's submissions anonymously (§25.2).
 *
 * Three things have to be true at once, and getting any of them wrong produces a blind that
 * is not blind:
 *
 *  1. **The active policy says so.** The draft does not count — a rule that has not been
 *     activated is not in force, and reading the draft would let an organizer change what
 *     judges can see without leaving a version behind.
 *  2. **The viewer is judging, not organizing.** An organizer has to be able to see who
 *     submitted what in order to run the event at all: chase a missing submission, resolve a
 *     conflict, disqualify an entry. Blinding them would not protect anyone, because they
 *     already hold every other view of the same data.
 *  3. **The viewer is not both.** An organizer who is also assigned as a judge keeps their
 *     organizer view. Pretending otherwise would give a false assurance: they can read the
 *     identity through the admin screens either way, so hiding it only in one place would
 *     misrepresent the guarantee.
 *
 * Redaction itself happens in the read path on the server. Returning identity to the client
 * and asking it not to render it is not a blind — the payload is in the network tab.
 */
export class BlindJudgingPolicy {
  constructor(
    private readonly policies: JudgingPolicyRepository,
    private readonly memberships: MembershipRepository,
    private readonly assignments: JudgeAssignmentRepository,
  ) {}

  async appliesTo(
    input: {
      readonly viewerUserId: string | null;
      readonly orgId: string;
      readonly challengeId: string;
    },
    tx: Transaction,
  ): Promise<boolean> {
    if (!input.viewerUserId) {
      // An anonymous caller cannot reach a judge-facing projection at all; RLS refuses first.
      // Returning false here would be reached only if that changed, so fail closed instead.
      return true;
    }

    const membership = await this.memberships.findByOrgAndUser(
      input.orgId,
      input.viewerUserId,
      tx,
    );
    if (capabilityPolicy.allows("challenge:manage", { orgMembership: membership })) {
      return false;
    }

    const assigned = await this.assignments.listForJudge(
      input.challengeId,
      input.viewerUserId,
      tx,
    );
    // Someone who is neither organizer nor judge is not reading this projection through a
    // judging path at all, so there is nothing to blind.
    if (assigned.length === 0) return false;

    return this.policies.anyActiveBlindJudging(input.orgId, input.challengeId, tx);
  }
}
