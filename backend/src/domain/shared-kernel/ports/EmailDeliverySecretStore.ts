import type { Transaction } from "./UnitOfWork";

export type EmailDeliveryTemplate =
  | "EMAIL_VERIFICATION_CODE"
  | "PASSWORD_RESET_CODE"
  | "EMAIL_CHANGE_CODE"
  | "TEAM_INVITATION"
  | "DIRECT_ORGANIZATION_INVITATION";

interface EmailDeliveryPayloadBase {
  readonly to: string;
}

export interface CodeEmailDeliverySecretPayload
  extends EmailDeliveryPayloadBase {
  readonly template:
    | "EMAIL_VERIFICATION_CODE"
    | "PASSWORD_RESET_CODE"
    | "EMAIL_CHANGE_CODE";
  readonly code: string;
  readonly challengeId: string;
  readonly expiresMinutes: number;
}

export interface TeamInvitationEmailDeliverySecretPayload
  extends EmailDeliveryPayloadBase {
  readonly template: "TEAM_INVITATION";
  readonly invitationId: string;
  readonly teamName: string;
  readonly inviteToken: string;
  readonly appUrl: string;
  readonly expiresAt: string;
}

export interface DirectOrganizationInvitationEmailDeliverySecretPayload
  extends EmailDeliveryPayloadBase {
  readonly template: "DIRECT_ORGANIZATION_INVITATION";
  readonly invitationId: string;
  readonly organizationName: string;
  readonly inviteToken: string;
  readonly appUrl: string;
  readonly expiresAt: string;
}

export type EmailDeliverySecretPayload =
  | CodeEmailDeliverySecretPayload
  | TeamInvitationEmailDeliverySecretPayload
  | DirectOrganizationInvitationEmailDeliverySecretPayload;

export interface EmailDeliverySecretStore {
  create(
    input: {
      readonly id: string;
      readonly referenceId: string;
      readonly challengeId?: string | null;
      readonly purpose: EmailDeliveryTemplate;
      readonly payload: EmailDeliverySecretPayload;
      readonly expiresAt: Date;
      readonly createdAt: Date;
    },
    tx: Transaction,
  ): Promise<void>;

  loadForDelivery(
    id: string,
    now: Date,
  ): Promise<EmailDeliverySecretPayload | null>;

  markDelivered(id: string, now: Date): Promise<void>;
}
