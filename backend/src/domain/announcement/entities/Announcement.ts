export interface AnnouncementProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string | null;
  readonly authorId: string;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Announcement {
  private constructor(private props: AnnouncementProps) {}
  static create(props: AnnouncementProps): Announcement { return new Announcement(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get challengeId() { return this.props.challengeId; }
  get authorId() { return this.props.authorId; }
  get title() { return this.props.title; }
  get body() { return this.props.body; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  withContent(title: string, body: string, at: Date): Announcement {
    return new Announcement({ ...this.props, title, body, updatedAt: at });
  }
  toProps() { return this.props; }
}
