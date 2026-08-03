import type { ParticipationRepository } from "../../../../domain/participation/ports/ParticipationRepository";
import {
  ChallengeRegistration,
  type RegistrationStatus,
} from "../../../../domain/participation/entities/ChallengeRegistration";
import {
  ChallengeParticipant,
  type ParticipantStatus,
} from "../../../../domain/participation/entities/ChallengeParticipant";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaParticipationRepository implements ParticipationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findRegistration(
    challengeId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<ChallengeRegistration | null> {
    const row = await this.db(tx).challengeRegistration.findUnique({
      where: { challengeId_userId: { challengeId, userId } },
    });
    return row ? mapReg(row) : null;
  }

  async findRegistrationById(
    orgId: string,
    registrationId: string,
    tx?: Transaction,
  ): Promise<ChallengeRegistration | null> {
    const row = await this.db(tx).challengeRegistration.findFirst({
      where: { id: registrationId, orgId },
    });
    return row ? mapReg(row) : null;
  }

  async saveRegistration(reg: ChallengeRegistration, tx?: Transaction): Promise<void> {
    const p = reg.toProps();
    await this.db(tx).challengeRegistration.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        challengeId: p.challengeId,
        userId: p.userId,
        status: p.status,
        registrationAnswers: p.registrationAnswers as object,
        answersSchemaVersion: p.answersSchemaVersion,
        eligibilityDecision: p.eligibilityDecision,
        eligibilityReason: p.eligibilityReason,
        termsVersion: p.termsVersion,
        termsId: p.termsId,
        formVersionId: p.formVersionId,
        termsAcceptedAt: p.termsAcceptedAt,
        submittedAt: p.submittedAt,
        decidedAt: p.decidedAt,
        decidedByUserId: p.decidedByUserId,
        version: p.version,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        status: p.status,
        registrationAnswers: p.registrationAnswers as object,
        answersSchemaVersion: p.answersSchemaVersion,
        eligibilityDecision: p.eligibilityDecision,
        eligibilityReason: p.eligibilityReason,
        termsVersion: p.termsVersion,
        termsId: p.termsId,
        formVersionId: p.formVersionId,
        termsAcceptedAt: p.termsAcceptedAt,
        submittedAt: p.submittedAt,
        decidedAt: p.decidedAt,
        decidedByUserId: p.decidedByUserId,
        version: p.version,
        updatedAt: p.updatedAt,
      },
    });
  }

  async listRegistrationsForChallenge(
    orgId: string,
    challengeId: string,
    status: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeRegistration>> {
    const rows = await this.db(tx).challengeRegistration.findMany({
      where: {
        orgId,
        challengeId,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return rows.map(mapReg);
  }

  async listRegistrationsForUser(
    userId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeRegistration>> {
    const rows = await this.db(tx).challengeRegistration.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return rows.map(mapReg);
  }

  async findParticipant(
    challengeId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<ChallengeParticipant | null> {
    const row = await this.db(tx).challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId, userId } },
    });
    return row ? mapParticipant(row) : null;
  }

  async saveParticipant(p: ChallengeParticipant, tx?: Transaction): Promise<void> {
    const props = p.toProps();
    await this.db(tx).challengeParticipant.upsert({
      where: { id: props.id },
      create: {
        id: props.id,
        orgId: props.orgId,
        challengeId: props.challengeId,
        userId: props.userId,
        registrationId: props.registrationId,
        status: props.status,
        joinedAt: props.joinedAt,
        disqualifiedAt: props.disqualifiedAt,
        disqualificationReason: props.disqualificationReason,
        version: props.version,
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
      },
      update: {
        status: props.status,
        disqualifiedAt: props.disqualifiedAt,
        disqualificationReason: props.disqualificationReason,
        version: props.version,
        updatedAt: props.updatedAt,
      },
    });
  }

  async listParticipants(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeParticipant>> {
    const rows = await this.db(tx).challengeParticipant.findMany({
      where: { orgId, challengeId },
      orderBy: { joinedAt: "asc" },
      take: 500,
    });
    return rows.map(mapParticipant);
  }
}

function mapReg(row: {
  id: string;
  orgId: string;
  challengeId: string;
  userId: string;
  status: string;
  registrationAnswers: unknown;
  answersSchemaVersion: number;
  eligibilityDecision: string | null;
  eligibilityReason: string | null;
  termsVersion: string | null;
  termsId: string | null;
  formVersionId: string | null;
  termsAcceptedAt: Date | null;
  submittedAt: Date | null;
  decidedAt: Date | null;
  decidedByUserId: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): ChallengeRegistration {
  return ChallengeRegistration.create({
    id: row.id,
    orgId: row.orgId,
    challengeId: row.challengeId,
    userId: row.userId,
    status: row.status as RegistrationStatus,
    registrationAnswers:
      (row.registrationAnswers as Record<string, unknown> | null) ?? {},
    answersSchemaVersion: row.answersSchemaVersion,
    eligibilityDecision: row.eligibilityDecision,
    eligibilityReason: row.eligibilityReason,
    termsVersion: row.termsVersion,
    termsId: row.termsId,
    formVersionId: row.formVersionId,
    termsAcceptedAt: row.termsAcceptedAt,
    submittedAt: row.submittedAt,
    decidedAt: row.decidedAt,
    decidedByUserId: row.decidedByUserId,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function mapParticipant(row: {
  id: string;
  orgId: string;
  challengeId: string;
  userId: string;
  registrationId: string;
  status: string;
  joinedAt: Date;
  disqualifiedAt: Date | null;
  disqualificationReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): ChallengeParticipant {
  return ChallengeParticipant.create({
    id: row.id,
    orgId: row.orgId,
    challengeId: row.challengeId,
    userId: row.userId,
    registrationId: row.registrationId,
    status: row.status as ParticipantStatus,
    joinedAt: row.joinedAt,
    disqualifiedAt: row.disqualifiedAt,
    disqualificationReason: row.disqualificationReason,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
