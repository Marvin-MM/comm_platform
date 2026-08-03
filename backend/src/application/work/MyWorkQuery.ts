import type { Transaction } from "../../domain/shared-kernel/ports/UnitOfWork";

export interface MyWorkView {
  readonly registrations: ReadonlyArray<{
    id: string;
    orgId: string;
    challengeId: string;
    challengeTitle: string;
    status: string;
    updatedAt: Date;
  }>;
  readonly teams: ReadonlyArray<{
    id: string;
    orgId: string;
    challengeId: string;
    challengeTitle: string;
    name: string;
    role: string;
    status: string;
  }>;
  readonly submissions: ReadonlyArray<{
    id: string;
    orgId: string;
    challengeId: string;
    teamId: string;
    title: string;
    status: string;
    revisionNumber: number;
    submittedAt: Date | null;
  }>;
  readonly invitations: ReadonlyArray<{
    id: string;
    orgId: string;
    teamId: string;
    teamName: string;
    status: string;
    expiresAt: Date;
  }>;
  readonly judgingAssignments: ReadonlyArray<{
    id: string;
    orgId: string;
    challengeId: string;
    challengeTitle: string;
    submissionId: string | null;
    status: string;
    conflictStatus: string;
  }>;
  readonly deadlines: ReadonlyArray<{
    challengeId: string;
    orgId: string;
    challengeTitle: string;
    registrationClosesAt: Date | null;
    submissionDeadline: Date | null;
    endsAt: Date | null;
    scheduleVersion: number;
  }>;
  readonly announcements: ReadonlyArray<{
    id: string;
    orgId: string;
    challengeId: string | null;
    title: string;
    createdAt: Date;
  }>;
}

export interface MyWorkQuery {
  get(userId: string, tx: Transaction): Promise<MyWorkView>;
}
