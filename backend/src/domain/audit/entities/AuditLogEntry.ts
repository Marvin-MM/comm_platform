export interface AuditLogEntryProps {
  readonly id: string;
  readonly orgId: string | null;
  readonly actorUserId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly diff: Readonly<Record<string, unknown>>;
  readonly createdAt: Date;
}

export class AuditLogEntry {
  private constructor(private props: AuditLogEntryProps) {}

  static create(props: AuditLogEntryProps): AuditLogEntry {
    return new AuditLogEntry(props);
  }

  get id(): string {
    return this.props.id;
  }
  get orgId(): string | null {
    return this.props.orgId;
  }
  get actorUserId(): string | null {
    return this.props.actorUserId;
  }
  get action(): string {
    return this.props.action;
  }
  get entityType(): string {
    return this.props.entityType;
  }
  get entityId(): string {
    return this.props.entityId;
  }
  get diff(): Readonly<Record<string, unknown>> {
    return this.props.diff;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }

  toProps(): AuditLogEntryProps {
    return this.props;
  }
}
