import type {
  MyWorkQuery,
  MyWorkView,
} from "../../../../application/work/MyWorkQuery";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import { asPrismaTx } from "../PrismaUnitOfWork";

/**
 * Shape returned by the single aggregate statement.
 *
 * Sections arrive as JSON, so every timestamp is an ISO **string** rather than the `Date` the
 * driver produces for a plain column. `reviveDates` restores the port's contract before the
 * value leaves this adapter.
 */
type JsonRow<T> = ReadonlyArray<Record<string, unknown>> | null;

interface MyWorkRow {
  readonly registrations: JsonRow<MyWorkView["registrations"]>;
  readonly teams: JsonRow<MyWorkView["teams"]>;
  readonly submissions: JsonRow<MyWorkView["submissions"]>;
  readonly invitations: JsonRow<MyWorkView["invitations"]>;
  readonly judging_assignments: JsonRow<MyWorkView["judgingAssignments"]>;
  readonly deadlines: JsonRow<MyWorkView["deadlines"]>;
  readonly announcements: JsonRow<MyWorkView["announcements"]>;
}

/** Timestamp fields across every section, restored from their JSON string form. */
const DATE_FIELDS = new Set([
  "updatedAt",
  "createdAt",
  "submittedAt",
  "expiresAt",
  "registrationClosesAt",
  "submissionDeadline",
  "endsAt",
]);

function reviveDates<T>(rows: JsonRow<T>): T {
  if (!rows) return [] as unknown as T;
  return rows.map((row) => {
    const revived: Record<string, unknown> = { ...row };
    for (const key of Object.keys(revived)) {
      if (!DATE_FIELDS.has(key)) continue;
      const value = revived[key];
      // Nullable timestamps stay null; anything else becomes a real Date.
      revived[key] = typeof value === "string" ? new Date(value) : value;
    }
    return revived;
  }) as unknown as T;
}

export class PrismaMyWorkQuery implements MyWorkQuery {
  /**
   * The whole dashboard in **one** round trip.
   *
   * This previously issued seven `$queryRaw` calls through `Promise.all`. Concurrent queries
   * inside a Prisma interactive transaction all contend for the single pinned connection, so
   * they queue rather than parallelise — and under load that queuing pushed the enclosing
   * transaction past its 30-second timeout even though every individual query completes in
   * milliseconds. The user saw `INTERNAL_ERROR` on their dashboard.
   *
   * Collapsing to one statement removes the class of failure rather than raising the timeout:
   * the transaction now spans a single query, so contention costs latency instead of an
   * error. Each section stays independently bounded by its own `LIMIT`, and RLS still applies
   * to every underlying table exactly as before — the CTEs change the shape of the request,
   * not what the caller is allowed to see.
   *
   * `mine` is materialised once and reused by the deadlines section: driving from the user's
   * own indexed rows avoids scanning `challenges` and evaluating its RLS policy per row,
   * which alone measured 6.9 s against a few hundred challenges.
   */
  async get(userId: string, tx: Transaction): Promise<MyWorkView> {
    const rows = await asPrismaTx(tx).$queryRaw<MyWorkRow[]>`
      WITH mine AS (
        SELECT r.challenge_id
        FROM challenge_registrations r
        WHERE r.user_id = ${userId}::uuid
        UNION
        SELECT a.challenge_id
        FROM judge_assignments a
        WHERE a.user_id = ${userId}::uuid
      ),
      registrations AS (
        SELECT r.id, r.org_id AS "orgId", r.challenge_id AS "challengeId",
               c.title AS "challengeTitle", r.status, r.updated_at AS "updatedAt"
        FROM challenge_registrations r
        JOIN challenges c ON c.id = r.challenge_id
        WHERE r.user_id = ${userId}::uuid
        ORDER BY r.updated_at DESC
        LIMIT 200
      ),
      teams AS (
        SELECT t.id, t.org_id AS "orgId", t.challenge_id AS "challengeId",
               c.title AS "challengeTitle", t.name, tm.role, tm.status
        FROM team_memberships tm
        JOIN challenge_participants p ON p.id = tm.participant_id
        JOIN teams t ON t.id = tm.team_id
        JOIN challenges c ON c.id = t.challenge_id
        WHERE p.user_id = ${userId}::uuid
          AND tm.status IN ('ACTIVE', 'INVITED')
        ORDER BY t.updated_at DESC
        LIMIT 200
      ),
      submissions AS (
        SELECT DISTINCT s.id, s.org_id AS "orgId", s.challenge_id AS "challengeId",
               s.team_id AS "teamId", s.title, s.status,
               s.current_revision_number AS "revisionNumber",
               s.submitted_at AS "submittedAt"
        FROM submissions s
        JOIN teams t ON t.id = s.team_id
        JOIN team_memberships tm ON tm.team_id = t.id
        JOIN challenge_participants p ON p.id = tm.participant_id
        WHERE p.user_id = ${userId}::uuid
          AND tm.status = 'ACTIVE'
        LIMIT 200
      ),
      invitations AS (
        SELECT i.id, i.org_id AS "orgId", i.team_id AS "teamId",
               t.name AS "teamName", i.status, i.expires_at AS "expiresAt"
        FROM team_invitations i
        JOIN teams t ON t.id = i.team_id
        WHERE i.invited_user_id = ${userId}::uuid
          AND i.status = 'PENDING'
        ORDER BY i.expires_at ASC
        LIMIT 100
      ),
      judging_assignments AS (
        SELECT a.id, a.org_id AS "orgId", a.challenge_id AS "challengeId",
               c.title AS "challengeTitle", a.submission_id AS "submissionId",
               a.status, a.conflict_status AS "conflictStatus"
        FROM judge_assignments a
        JOIN challenges c ON c.id = a.challenge_id
        WHERE a.user_id = ${userId}::uuid
        LIMIT 200
      ),
      deadlines AS (
        SELECT c.id AS "challengeId", c.org_id AS "orgId",
               c.title AS "challengeTitle",
               c.registration_closes_at AS "registrationClosesAt",
               c.submission_deadline AS "submissionDeadline",
               c.ends_at AS "endsAt", c.schedule_version AS "scheduleVersion"
        FROM challenges c
        JOIN mine m ON m.challenge_id = c.id
        ORDER BY c.submission_deadline ASC NULLS LAST
        LIMIT 200
      ),
      announcements AS (
        SELECT a.id, a.org_id AS "orgId", a.challenge_id AS "challengeId",
               a.title, a.created_at AS "createdAt"
        FROM announcements a
        WHERE a.challenge_id IS NULL
           OR a.challenge_id IN (SELECT m.challenge_id FROM mine m)
        ORDER BY a.created_at DESC
        LIMIT 100
      )
      SELECT
        (SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM registrations r)
          AS registrations,
        (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM teams t)
          AS teams,
        (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM submissions s)
          AS submissions,
        (SELECT coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) FROM invitations i)
          AS invitations,
        (SELECT coalesce(jsonb_agg(to_jsonb(j)), '[]'::jsonb) FROM judging_assignments j)
          AS judging_assignments,
        (SELECT coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) FROM deadlines d)
          AS deadlines,
        (SELECT coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) FROM announcements a)
          AS announcements
    `;

    const row = rows[0];
    return {
      registrations: reviveDates(row?.registrations ?? null),
      teams: reviveDates(row?.teams ?? null),
      submissions: reviveDates(row?.submissions ?? null),
      invitations: reviveDates(row?.invitations ?? null),
      judgingAssignments: reviveDates(row?.judging_assignments ?? null),
      deadlines: reviveDates(row?.deadlines ?? null),
      announcements: reviveDates(row?.announcements ?? null),
    };
  }
}
