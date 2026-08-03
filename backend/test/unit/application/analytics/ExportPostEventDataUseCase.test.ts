import { describe, expect, test } from "bun:test";
import { ExportPostEventDataUseCase } from "../../../../src/application/analytics/ExportPostEventDataUseCase";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { EventPublisher, DomainEvent } from "../../../../src/domain/shared-kernel/ports/EventPublisher";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { Clock } from "../../../../src/domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../../../src/domain/shared-kernel/ports/IdGenerator";
import type {
  ExportJobStatusRecord,
  ExportJobStatusStore,
} from "../../../../src/application/analytics/ExportJobStatusStore";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

describe("ExportPostEventDataUseCase", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const adminId = "66666666-6666-4666-8666-666666666666";
  const memberId = "55555555-5555-4555-8555-555555555555";

  function memberships(): MembershipRepository {
    return {
      findByOrgAndUser: async (_o, u) =>
        OrgMembership.create({
          id: "m1",
          orgId,
          userId: u,
          role: u === adminId ? "OWNER" : "MEMBER",
          active: true,
          createdAt: now,
          updatedAt: now,
        }),
      findActiveByUser: async () => [],
      listByOrg: async () => ({ items: [], nextCursor: null }),
      save: async () => undefined,
      countActiveOwners: async () => 1,
      countActiveByRole: async () => 1,
    };
  }

  test("admin enqueues export and stores QUEUED status", async () => {
    const events: DomainEvent[] = [];
    const store = new Map<string, ExportJobStatusRecord>();
    const statusStore: ExportJobStatusStore = {
      set: async (r) => {
        store.set(r.exportId, r);
      },
      get: async (id) => store.get(id) ?? null,
    };
    const publisher: EventPublisher = {
      publish: async (e) => {
        events.push(e);
      },
      publishMany: async (es) => {
        events.push(...es);
      },
    };
    const uc = new ExportPostEventDataUseCase(
      memberships(),
      publisher,
      statusStore,
      new FakeUow(),
      { now: () => now } satisfies Clock,
      { generate: () => "export-1" } satisfies IdGenerator,
      3600,
    );
    const result = await uc.execute({
      actorUserId: adminId,
      orgId,
      challengeId: "22222222-2222-4222-8222-222222222222",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("QUEUED");
      expect(result.value.exportId).toBe("export-1");
    }
    expect(events).toHaveLength(1);
    expect(events[0]!.type).toBe("analytics.export");
    expect(store.get("export-1")?.status).toBe("QUEUED");
  });

  test("member forbidden", async () => {
    const uc = new ExportPostEventDataUseCase(
      memberships(),
      { publish: async () => undefined, publishMany: async () => undefined },
      { set: async () => undefined, get: async () => null },
      new FakeUow(),
      { now: () => now },
      { generate: () => "x" },
      3600,
    );
    const result = await uc.execute({ actorUserId: memberId, orgId });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
  });
});
