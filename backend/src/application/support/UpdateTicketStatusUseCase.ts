import type { SupportTicketRepository } from "../../domain/support/ports/SupportTicketRepository";
import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type {
  TicketPriority,
  TicketStatus,
} from "../../domain/support/entities/SupportTicket";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  InvariantViolationError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

/**
 * Superadmin/support staff: update ticket status and optional internal notes.
 */
export class UpdateTicketStatusUseCase {
  constructor(
    private readonly tickets: SupportTicketRepository,
    private readonly users: UserRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  /**
   * Every field is optional so triage can change one thing at a time (§28.3).
   *
   * `assignedToUserId` distinguishes `undefined` (leave the assignee alone) from `null`
   * (unassign). Collapsing the two would make it impossible to change only a priority without
   * silently dropping the assignee.
   */
  async execute(input: {
    actorUserId: string | null;
    ticketId: string;
    status?: TicketStatus | null;
    internalNotes?: string | null;
    priority?: TicketPriority | null;
    assignedToUserId?: string | null;
  }): Promise<Result<{ ticketId: string; status: TicketStatus }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: null,
        isSuperadmin: false,
      },
      async (tx) => {
        const actor = await this.users.findById(input.actorUserId!, tx);
        if (
          !capabilityPolicy.allows("support:tickets:manage", {
            platformRole: actor?.platformRole ?? "USER",
          })
        ) {
          return err(new ForbiddenError("Support ticket management required"));
        }
        const ticket = await this.tickets.findById(input.ticketId, tx);
        if (!ticket) return err(new NotFoundError("Ticket not found"));

        const nextStatus = input.status ?? ticket.status;
        if (ticket.status !== nextStatus && !ticket.canTransitionTo(nextStatus)) {
          return err(
            new InvariantViolationError(
              `Illegal ticket transition ${ticket.status} → ${nextStatus}`,
            ),
          );
        }

        if (input.assignedToUserId) {
          // Assigning to someone who cannot work the queue would produce a ticket nobody sees
          // in their list — silently unassigned in practice.
          const assignee = await this.users.findById(input.assignedToUserId, tx);
          if (!assignee) return err(new NotFoundError("Assignee not found"));
          if (
            !capabilityPolicy.allows("support:tickets:manage", {
              platformRole: assignee.platformRole,
            })
          ) {
            return err(
              new InvariantViolationError(
                "Tickets can only be assigned to support staff",
              ),
            );
          }
        }

        const notes =
          input.internalNotes !== undefined
            ? input.internalNotes
            : ticket.internalNotes;

        let updated = ticket.withStatus(nextStatus, notes, now);
        if (input.priority) updated = updated.withPriority(input.priority, now);
        if (input.assignedToUserId !== undefined) {
          updated = updated.withAssignee(input.assignedToUserId, now);
        }

        await this.tickets.save(updated, tx);
        return ok({ ticketId: ticket.id, status: nextStatus });
      },
    );
  }
}
