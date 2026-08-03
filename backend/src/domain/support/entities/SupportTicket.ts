export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

/** Queue ordering for support work (§28.3). Mirrors the CHECK constraint on the column. */
export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export const TICKET_PRIORITIES: ReadonlyArray<TicketPriority> = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
];

export interface SupportTicketProps {
  readonly id: string;
  readonly userId: string;
  readonly type: string;
  readonly title: string;
  readonly description: string;
  readonly status: TicketStatus;
  /**
   * Staff-only. The requester's own view of a ticket must never select this column — §28.3
   * requires the user-visible conversation and the internal notes to stay separate, and the
   * separation is enforced by two different projections rather than by remembering to omit a
   * field at each call site.
   */
  readonly internalNotes: string | null;
  readonly priority: TicketPriority;
  readonly assignedToUserId: string | null;
  readonly assignedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ["IN_PROGRESS", "CLOSED"],
  IN_PROGRESS: ["RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
};

export class SupportTicket {
  private constructor(private props: SupportTicketProps) {}
  static create(props: SupportTicketProps): SupportTicket {
    return new SupportTicket(props);
  }
  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get type() {
    return this.props.type;
  }
  get title() {
    return this.props.title;
  }
  get description() {
    return this.props.description;
  }
  get status() {
    return this.props.status;
  }
  get internalNotes() {
    return this.props.internalNotes;
  }
  get priority(): TicketPriority {
    return this.props.priority;
  }
  get assignedToUserId(): string | null {
    return this.props.assignedToUserId;
  }
  get assignedAt(): Date | null {
    return this.props.assignedAt;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }
  canTransitionTo(next: TicketStatus): boolean {
    return TRANSITIONS[this.props.status].includes(next);
  }
  withStatus(status: TicketStatus, notes: string | null, at: Date): SupportTicket {
    return new SupportTicket({ ...this.props, status, internalNotes: notes, updatedAt: at });
  }

  withPriority(priority: TicketPriority, at: Date): SupportTicket {
    return new SupportTicket({ ...this.props, priority, updatedAt: at });
  }

  /**
   * Assigns or unassigns.
   *
   * `assignedAt` moves with the assignee and is cleared on unassignment, because a database
   * CHECK requires the two to agree — and because "assigned since" is only meaningful for the
   * current assignee, not for whoever held it previously.
   */
  withAssignee(assignedToUserId: string | null, at: Date): SupportTicket {
    if (assignedToUserId === this.props.assignedToUserId) {
      // Re-assigning to the same person is not a new assignment; leave the clock alone so the
      // queue's "waiting since" does not reset on an idempotent save.
      return this;
    }
    return new SupportTicket({
      ...this.props,
      assignedToUserId,
      assignedAt: assignedToUserId ? at : null,
      updatedAt: at,
    });
  }

  toProps() {
    return this.props;
  }
}
