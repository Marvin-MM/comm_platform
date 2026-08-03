import type { RegistrationDefinitionRepository } from "../../../../domain/participation/ports/RegistrationDefinitionRepository";
import type {
  ChallengeTermsDefinition,
  RegistrationConfiguration,
  RegistrationFieldDefinition,
  RegistrationFormDefinition,
} from "../../../../domain/participation/services/RegistrationDefinition";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaRegistrationDefinitionRepository
  implements RegistrationDefinitionRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findActive(
    challengeId: string,
    tx?: Transaction,
  ): Promise<RegistrationConfiguration | null> {
    const db = this.db(tx);
    const [form, terms] = await Promise.all([
      db.registrationFormVersion.findFirst({
        where: { challengeId, status: "ACTIVE" },
      }),
      db.challengeTermsVersion.findFirst({
        where: { challengeId, status: "ACTIVE" },
      }),
    ]);
    return form && terms
      ? { form: mapForm(form), terms: mapTerms(terms) }
      : null;
  }

  async findFormById(
    challengeId: string,
    formId: string,
    tx?: Transaction,
  ): Promise<RegistrationFormDefinition | null> {
    const row = await this.db(tx).registrationFormVersion.findFirst({
      where: { id: formId, challengeId },
    });
    return row ? mapForm(row) : null;
  }

  async findTermsById(
    challengeId: string,
    termsId: string,
    tx?: Transaction,
  ): Promise<ChallengeTermsDefinition | null> {
    const row = await this.db(tx).challengeTermsVersion.findFirst({
      where: { id: termsId, challengeId },
    });
    return row ? mapTerms(row) : null;
  }

  async replaceActive(
    input: {
      readonly orgId: string;
      readonly challengeId: string;
      readonly fields: ReadonlyArray<RegistrationFieldDefinition>;
      readonly eligibilityNotice: string | null;
      readonly termsTitle: string;
      readonly termsContent: string;
      readonly actorUserId: string;
      readonly formId: string;
      readonly termsId: string;
      readonly at: Date;
    },
    tx: Transaction,
  ): Promise<RegistrationConfiguration> {
    const db = asPrismaTx(tx);
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`registration-definition:${input.challengeId}`}, 0))`;

    const [formMax, termsMax] = await Promise.all([
      db.registrationFormVersion.aggregate({
        where: { challengeId: input.challengeId },
        _max: { versionNumber: true },
      }),
      db.challengeTermsVersion.aggregate({
        where: { challengeId: input.challengeId },
        _max: { versionNumber: true },
      }),
    ]);
    await Promise.all([
      db.registrationFormVersion.updateMany({
        where: { challengeId: input.challengeId, status: "ACTIVE" },
        data: { status: "RETIRED", retiredAt: input.at },
      }),
      db.challengeTermsVersion.updateMany({
        where: { challengeId: input.challengeId, status: "ACTIVE" },
        data: { status: "RETIRED", retiredAt: input.at },
      }),
    ]);
    const [form, terms] = await Promise.all([
      db.registrationFormVersion.create({
        data: {
          id: input.formId,
          orgId: input.orgId,
          challengeId: input.challengeId,
          versionNumber: (formMax._max.versionNumber ?? 0) + 1,
          status: "ACTIVE",
          fields: input.fields as object[],
          eligibilityNotice: input.eligibilityNotice,
          createdByUserId: input.actorUserId,
          activatedAt: input.at,
          createdAt: input.at,
        },
      }),
      db.challengeTermsVersion.create({
        data: {
          id: input.termsId,
          orgId: input.orgId,
          challengeId: input.challengeId,
          versionNumber: (termsMax._max.versionNumber ?? 0) + 1,
          status: "ACTIVE",
          title: input.termsTitle,
          content: input.termsContent,
          createdByUserId: input.actorUserId,
          activatedAt: input.at,
          createdAt: input.at,
        },
      }),
    ]);
    return { form: mapForm(form), terms: mapTerms(terms) };
  }
}

function mapForm(row: {
  id: string;
  orgId: string;
  challengeId: string;
  versionNumber: number;
  status: string;
  fields: unknown;
  eligibilityNotice: string | null;
  createdByUserId: string;
  activatedAt: Date;
  retiredAt: Date | null;
  createdAt: Date;
}): RegistrationFormDefinition {
  return {
    ...row,
    status: row.status as "ACTIVE" | "RETIRED",
    fields: row.fields as RegistrationFieldDefinition[],
  };
}

function mapTerms(row: {
  id: string;
  orgId: string;
  challengeId: string;
  versionNumber: number;
  status: string;
  title: string;
  content: string;
  createdByUserId: string;
  activatedAt: Date;
  retiredAt: Date | null;
  createdAt: Date;
}): ChallengeTermsDefinition {
  return { ...row, status: row.status as "ACTIVE" | "RETIRED" };
}
