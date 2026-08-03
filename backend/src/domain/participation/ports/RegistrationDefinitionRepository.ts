import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type {
  ChallengeTermsDefinition,
  RegistrationConfiguration,
  RegistrationFieldDefinition,
  RegistrationFormDefinition,
} from "../services/RegistrationDefinition";

export interface RegistrationDefinitionRepository {
  findActive(
    challengeId: string,
    tx?: Transaction,
  ): Promise<RegistrationConfiguration | null>;
  findFormById(
    challengeId: string,
    formId: string,
    tx?: Transaction,
  ): Promise<RegistrationFormDefinition | null>;
  findTermsById(
    challengeId: string,
    termsId: string,
    tx?: Transaction,
  ): Promise<ChallengeTermsDefinition | null>;
  replaceActive(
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
  ): Promise<RegistrationConfiguration>;
}
