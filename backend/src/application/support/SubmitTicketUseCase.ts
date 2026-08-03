import type { SupportTicketRepository } from "../../domain/support/ports/SupportTicketRepository";
import { SupportTicket } from "../../domain/support/entities/SupportTicket";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class SubmitTicketUseCase {
  constructor(
    private readonly tickets: SupportTicketRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    type: string;
    title: string;
    description: string;
  }): Promise<Result<{ ticket: SupportTicket }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (input.title.trim().length < 3) {
      return err(new ValidationError("Title too short"));
    }
    if (input.description.trim().length < 10) {
      return err(new ValidationError("Description too short"));
    }
    const now = this.clock.now();
    const id = this.ids.generate();

    return this.uow.run(
      { userId: input.actorUserId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const ticket = SupportTicket.create({
          id,
          userId: input.actorUserId!,
          type: input.type,
          title: input.title.trim(),
          description: input.description.trim(),
          status: "OPEN",
          internalNotes: null,
          priority: "NORMAL",
          assignedToUserId: null,
          assignedAt: null,
          createdAt: now,
          updatedAt: now,
        });
        await this.tickets.save(ticket, tx);
        return ok({ ticket });
      },
    );
  }
}
