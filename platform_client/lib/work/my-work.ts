import "server-only";

import {
  assertData,
  authenticatedServerGraphql,
} from "@/lib/backend/server-executor";

/**
 * The `myWork` aggregate, fetched once and shared by every area that derives from it.
 *
 * My Work, Participate and Judge are three views of the same answer to "what is on my plate".
 * Fetching it three times would triple the cost of a single dashboard load for no benefit, and
 * would let the three views disagree with each other within one navigation.
 */
const MY_WORK_QUERY = /* GraphQL */ `
  query MyWorkAreas {
    myWork {
      registrations {
        id
        orgId
        challengeId
        challengeTitle
        status
        updatedAt
      }
      teams {
        id
        orgId
        challengeId
        challengeTitle
        name
        role
        status
      }
      submissions {
        id
        orgId
        challengeId
        teamId
        title
        status
        revisionNumber
        submittedAt
      }
      invitations {
        id
        orgId
        teamId
        teamName
        status
        expiresAt
      }
      judgingAssignments {
        id
        orgId
        challengeId
        challengeTitle
        submissionId
        status
        conflictStatus
      }
      deadlines {
        challengeId
        orgId
        challengeTitle
        registrationClosesAt
        submissionDeadline
        endsAt
        scheduleVersion
      }
      announcements {
        id
        orgId
        challengeId
        title
        createdAt
      }
    }
  }
`;

import type { MyWork } from "./my-work-types";

// Re-exported so a server component can take the fetch and the derivations from one import.
// `derivations.ts` stays free of `server-only` on its own so it remains unit-testable.
export * from "./my-work-types";
export * from "./derivations";

export async function fetchMyWork(): Promise<MyWork> {
  const response = await authenticatedServerGraphql<{ myWork: MyWork }>(
    MY_WORK_QUERY,
    {},
  );
  return assertData(response, "my work").myWork;
}

