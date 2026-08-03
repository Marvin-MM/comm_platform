import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { InvitationCode, InviteRole } from "../entities/InvitationCode";
import type { DirectInvitation } from "../entities/DirectInvitation";

export interface InvitationRepository {
  saveCode(code: InvitationCode, tx?: Transaction): Promise<void>;
  findCodeById(orgId: string, id: string, tx?: Transaction): Promise<InvitationCode | null>;
  findCodeByHash(codeHash: string, tx?: Transaction): Promise<InvitationCode | null>;
  listCodes(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<InvitationCode>; nextCursor: string | null }>;
  redeemCode(input: {
    codeHash: string;
    userId: string;
    membershipId: string;
    now: Date;
  }, tx: Transaction): Promise<{
    orgId: string;
    membershipId: string;
    role: InviteRole;
    alreadyMember: boolean;
  } | null>;

  saveDirect(invite: DirectInvitation, tx?: Transaction): Promise<void>;
  findDirectByTokenHash(tokenHash: string, tx?: Transaction): Promise<DirectInvitation | null>;
  /**
   * Atomic token consumption. Returns the accepted invitation iff this call
   * changed it from pending to accepted.
   */
  tryAcceptDirectByTokenHash(
    tokenHash: string,
    userId: string,
    membershipId: string,
    now: Date,
    tx: Transaction,
  ): Promise<{
    invite: DirectInvitation;
    membershipId: string;
    alreadyMember: boolean;
  } | null>;
  findDirectById(orgId: string, id: string, tx?: Transaction): Promise<DirectInvitation | null>;
  listDirectPending(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<DirectInvitation>; nextCursor: string | null }>;

  publicValidity(
    codeHash: string,
  ): Promise<{ valid: boolean; orgName: string } | null>;
}
