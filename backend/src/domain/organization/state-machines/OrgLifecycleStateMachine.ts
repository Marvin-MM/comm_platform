import { err, ok, type Result } from "../../shared-kernel/result/Result";
import { InvariantViolationError } from "../../shared-kernel/errors/DomainError";
import type { OrgStatus } from "../entities/Org";

const TRANSITIONS: Readonly<Record<OrgStatus, ReadonlyArray<OrgStatus>>> = {
  // Closure is reachable from any non-terminal state: a workspace may be retired before it
  // is ever activated, while active, or while suspended.
  PENDING_ACTIVATION: ["ACTIVE", "REJECTED", "CLOSED"],
  ACTIVE: ["SUSPENDED", "CLOSED"],
  SUSPENDED: ["ACTIVE", "CLOSED"],
  REJECTED: [],
  // Terminal. Reopening would resurrect access grants that closure deliberately revoked.
  CLOSED: [],
};

export class OrgLifecycleStateMachine {
  canTransition(from: OrgStatus, to: OrgStatus): boolean {
    return TRANSITIONS[from].includes(to);
  }

  transition(from: OrgStatus, to: OrgStatus): Result<OrgStatus, InvariantViolationError> {
    if (from === to) {
      // Idempotent no-op for activation-style retries handled at use-case level
      return ok(from);
    }
    if (!this.canTransition(from, to)) {
      return err(
        new InvariantViolationError(
          `Illegal org status transition ${from} → ${to}`,
          { from, to },
        ),
      );
    }
    return ok(to);
  }

  legalTargets(from: OrgStatus): ReadonlyArray<OrgStatus> {
    return TRANSITIONS[from];
  }
}
