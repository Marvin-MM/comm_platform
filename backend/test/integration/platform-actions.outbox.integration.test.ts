import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  createContainer,
  type AppContainer,
} from "../../src/composition-root/container";
import { User } from "../../src/domain/identity/entities/User";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { Org } from "../../src/domain/organization/entities/Org";
import { OrgMembership } from "../../src/domain/organization/entities/OrgMembership";
import { SupportTicket } from "../../src/domain/support/entities/SupportTicket";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

describe("platform actions and notification outbox", () => {
  let container: AppContainer;
  let superadminId = "";
  let ownerId = "";
  let supportId = "";
  let orgId = "";
  let ticketId = "";

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    const now = container.clock.now();
    superadminId = container.idGenerator.generate();
    ownerId = container.idGenerator.generate();
    supportId = container.idGenerator.generate();
    orgId = container.idGenerator.generate();
    ticketId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(async (tx) => {
      for (const [id, localPart, isSuperadmin] of [
        [superadminId, "platform-admin", true],
        [ownerId, "platform-owner", false],
        [supportId, "platform-support", false],
      ] as const) {
        await container.userRepository.save(
          User.create({
            id,
            email: Email.fromTrusted(`${localPart}-${Date.now()}@example.com`),
            passwordHash: null,
            displayName: localPart,
            bio: null,
            skills: [],
            avatarUrl: null,
            linkedInUrl: null,
            githubUrl: null,
            twitterUrl: null,
            emailVerifiedAt: now,
            isSuperadmin,
            platformRole: id === supportId ? "SUPPORT" : undefined,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
      }

      await container.orgRepository.save(
        Org.create({
          id: orgId,
          name: "Outbox Review Organization",
          slug: `outbox-review-${Date.now()}`,
          description: null,
          logoUrl: null,
          status: "PENDING_ACTIVATION",
          visibility: "PUBLIC",
          createdByUserId: ownerId,
          activationReason: null,
          suspendedAt: null,
          suspensionReason: null,
          closedAt: null,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
      await container.membershipRepository.save(
        OrgMembership.create({
          id: container.idGenerator.generate(),
          orgId,
          userId: ownerId,
          role: "OWNER",
          active: true,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
      await container.supportTicketRepository.save(
        SupportTicket.create({
          id: ticketId,
          userId: ownerId,
          type: "ACCOUNT",
          title: "Support role fixture",
          description: "Verify persisted support capability",
          status: "OPEN",
          internalNotes: null,
          priority: "NORMAL",
          assignedToUserId: null,
          assignedAt: null,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
    });
  });

  afterAll(async () => {
    if (container) await container.dispose();
  });

  test("persisted platform privilege gates activation and commits audit plus notifications", async () => {
    const denied = await container.activateOrg.execute({
      actorUserId: ownerId,
      orgId,
      reason: "forged caller flag is no longer accepted",
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error.code).toBe("FORBIDDEN");

    const activated = await container.activateOrg.execute({
      actorUserId: superadminId,
      orgId,
      reason: "review complete",
    });
    expect(activated.ok).toBe(true);

    const organizationAndAudit = await container.unitOfWork.run(
      { userId: superadminId, orgId, isSuperadmin: false },
      async (tx) => {
        const db = asPrismaTx(tx);
        return {
          organization: await db.organization.findUnique({ where: { id: orgId } }),
          auditCount: await db.auditLogEntry.count({
            where: { orgId, action: "ORG_ACTIVATED" },
          }),
        };
      },
    );
    const outbox = await container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) =>
        asPrismaTx(tx).outboxEvent.findMany({
            where: { aggregateId: orgId },
            select: { eventType: true, payload: true },
          }),
    );

    expect(organizationAndAudit.organization?.status).toBe("ACTIVE");
    expect(organizationAndAudit.auditCount).toBe(1);
    expect(outbox.map((row) => row.eventType).sort()).toEqual([
      "cache.invalidate",
      "email.send",
    ]);
  });

  test("direct invitation token is encrypted and absent from outbox payload", async () => {
    const invitation = await container.sendDirectInvitation.execute({
      actorUserId: ownerId,
      orgId,
      email: `direct-target-${Date.now()}@example.com`,
      role: "COMMUNITY_MEMBER",
      appUrl: "https://app.example.com",
    });
    if (!invitation.ok) throw invitation.error;

    const event = await container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) =>
        asPrismaTx(tx).outboxEvent.findFirst({
          where: {
            eventType: "email.send",
            aggregateType: "DirectInvitation",
            aggregateId: invitation.value.id,
          },
          select: { payload: true },
        }),
    );
    const payload = event?.payload as Record<string, unknown> | undefined;
    expect(Object.keys(payload ?? {}).sort()).toEqual([
      "deliverySecretId",
      "tags",
      "template",
    ]);
    expect(JSON.stringify(payload)).not.toContain("token");

    const secret = await container.emailDeliverySecretStore.loadForDelivery(
      String(payload?.deliverySecretId),
      container.clock.now(),
    );
    expect(secret?.template).toBe("DIRECT_ORGANIZATION_INVITATION");
    if (!secret || secret.template !== "DIRECT_ORGANIZATION_INVITATION") {
      throw new Error("Direct invitation delivery secret missing");
    }
    expect(secret.inviteToken.length).toBeGreaterThanOrEqual(43);
    expect(JSON.stringify(payload)).not.toContain(secret.inviteToken);
  });

  test("persisted SUPPORT role can manage tickets but cannot review organizations", async () => {
    const updated = await container.updateTicketStatus.execute({
      actorUserId: supportId,
      ticketId,
      status: "IN_PROGRESS",
      internalNotes: "triaged by support",
    });
    expect(updated.ok).toBe(true);

    const forbidden = await container.suspendOrg.execute({
      actorUserId: supportId,
      orgId,
      reason: "support is not a platform organization reviewer",
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.error.code).toBe("FORBIDDEN");
  });
});
