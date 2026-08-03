/** Shapes returned by the `myWork` aggregate. Extracted so the pure derivations in
 *  `derivations.ts` can use them without importing the server-only fetch module. */
export type MyWorkRegistration = {
  id: string;
  orgId: string;
  challengeId: string;
  challengeTitle: string;
  status: string;
  updatedAt: string;
};

export type MyWorkTeam = {
  id: string;
  orgId: string;
  challengeId: string;
  challengeTitle: string;
  name: string;
  role: string;
  status: string;
};

export type MyWorkSubmission = {
  id: string;
  orgId: string;
  challengeId: string;
  teamId: string;
  title: string;
  status: string;
  revisionNumber: number;
  submittedAt: string | null;
};

export type MyWorkInvitation = {
  id: string;
  orgId: string;
  teamId: string;
  teamName: string;
  status: string;
  expiresAt: string | null;
};

export type MyWorkJudgingAssignment = {
  id: string;
  orgId: string;
  challengeId: string;
  challengeTitle: string;
  submissionId: string | null;
  status: string;
  conflictStatus: string;
};

export type MyWorkDeadline = {
  challengeId: string;
  orgId: string;
  challengeTitle: string;
  registrationClosesAt: string | null;
  submissionDeadline: string | null;
  endsAt: string | null;
  scheduleVersion: number;
};

export type MyWorkAnnouncement = {
  id: string;
  orgId: string;
  challengeId: string | null;
  title: string;
  createdAt: string;
};

export type MyWork = {
  registrations: MyWorkRegistration[];
  teams: MyWorkTeam[];
  submissions: MyWorkSubmission[];
  invitations: MyWorkInvitation[];
  judgingAssignments: MyWorkJudgingAssignment[];
  deadlines: MyWorkDeadline[];
  announcements: MyWorkAnnouncement[];
};

