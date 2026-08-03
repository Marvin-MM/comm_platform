import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { OrgMembership, OrgRole } from "../entities/OrgMembership";

export interface MembershipRepository {
  findByOrgAndUser(
    orgId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<OrgMembership | null>;
  findActiveByUser(userId: string, tx?: Transaction): Promise<ReadonlyArray<OrgMembership>>;
  listByOrg(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<OrgMembership>; nextCursor: string | null }>;
  save(membership: OrgMembership, tx?: Transaction): Promise<void>;
  countActiveOwners(orgId: string, tx?: Transaction): Promise<number>;
  countActiveByRole(orgId: string, role: OrgRole, tx?: Transaction): Promise<number>;
}
