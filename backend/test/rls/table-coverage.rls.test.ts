import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  createPrismaClient,
  disconnectPrisma,
} from "../../src/infrastructure/persistence/prisma/client";
import { loadConfig, resetConfigCache } from "../../src/shared/config/env";
import { ensureTestInfra } from "../helpers/ensureInfra";

const TABLE_SCOPES = {
  announcements: "public-or-challenge",
  audit_log_entries: "organization-or-platform",
  challenge_participants: "challenge",
  challenge_registrations: "challenge-user",
  challenge_terms_versions: "public-or-challenge",
  challenge_rounds: "challenge",
  challenge_faqs: "public-or-challenge",
  challenge_prizes: "public-or-challenge",
  challenge_tracks: "challenge",
  challenges: "public-or-challenge",
  criterion_scores: "assigned-judge",
  direct_invitations: "organization",
  email_delivery_events: "system-or-support-append",
  email_delivery_secrets: "system-private",
  invitation_codes: "organization",
  judge_assignments: "challenge-judge",
  judging_policies: "challenge-judge",
  leaderboard_entries: "public-or-challenge",
  matchmaking_posts: "challenge",
  media_upload_intents: "user-private",
  notifications: "user-private",
  oauth_accounts: "user-private",
  org_analytics_rollups: "organization-admin",
  org_memberships: "cross-organization-user",
  org_quota_overrides: "organization-admin",
  organizations: "public-or-organization",
  outbox_events: "system-append",
  password_reset_grants: "user-private",
  reserved_slugs: "public-reference",
  saved_challenges: "user-private",
  result_snapshot_entries: "public-or-challenge",
  result_snapshots: "public-or-challenge",
  registration_form_versions: "public-or-challenge",
  rubric_criteria: "challenge-judge",
  rubrics: "challenge-judge",
  scorecards: "assigned-judge",
  scores: "assigned-judge-legacy",
  security_events: "user-or-platform",
  submission_assets: "challenge-team",
  submission_revisions: "challenge-team-append",
  submissions: "challenge-team",
  support_tickets: "user-or-support",
  team_invitations: "challenge-team",
  team_join_requests: "challenge-team",
  team_memberships: "challenge-team",
  teams: "challenge",
  users: "user-private",
  verification_challenges: "user-private",
} as const;

describe("RLS table coverage", () => {
  beforeAll(async () => {
    await ensureTestInfra();
    resetConfigCache();
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  test("every classified application table forces RLS and has an explicit policy", async () => {
    const prisma = createPrismaClient(loadConfig().DATABASE_URL);
    const rows = await prisma.$queryRaw<
      Array<{
        relname: string;
        relrowsecurity: boolean;
        relforcerowsecurity: boolean;
        policy_count: bigint;
      }>
    >`
      SELECT
        c.relname,
        c.relrowsecurity,
        c.relforcerowsecurity,
        COUNT(p.policyname)::bigint AS policy_count
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_policies p
        ON p.schemaname = n.nspname
       AND p.tablename = c.relname
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
      GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity
      ORDER BY c.relname
    `;

    const metadataTables = new Set(["_prisma_migrations"]);
    const applicationRows = rows.filter((row) => !metadataTables.has(row.relname));
    expect(applicationRows.map((row) => row.relname)).toEqual(
      Object.keys(TABLE_SCOPES).sort(),
    );

    const uncovered = applicationRows
      .filter(
        (row) =>
          !row.relrowsecurity ||
          !row.relforcerowsecurity ||
          Number(row.policy_count) < 1,
      )
      .map((row) => ({
        table: row.relname,
        enabled: row.relrowsecurity,
        forced: row.relforcerowsecurity,
        policies: Number(row.policy_count),
      }));

    expect(uncovered).toEqual([]);
  });

  test("runtime role is not privileged and owns no application tables", async () => {
    const prisma = createPrismaClient(loadConfig().DATABASE_URL);
    const [role] = await prisma.$queryRaw<
      Array<{
        role_name: string;
        rolsuper: boolean;
        rolbypassrls: boolean;
        owned_tables: bigint;
      }>
    >`
      SELECT
        current_user AS role_name,
        r.rolsuper,
        r.rolbypassrls,
        COUNT(c.oid) FILTER (
          WHERE n.nspname = 'public'
            AND c.relkind = 'r'
            AND c.relname <> '_prisma_migrations'
        )::bigint AS owned_tables
      FROM pg_roles r
      LEFT JOIN pg_class c ON c.relowner = r.oid
      LEFT JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE r.rolname = current_user
      GROUP BY r.rolname, r.rolsuper, r.rolbypassrls
    `;

    expect(role?.role_name).toBe("imp_app");
    expect(role?.rolsuper).toBe(false);
    expect(role?.rolbypassrls).toBe(false);
    expect(Number(role?.owned_tables ?? -1)).toBe(0);
  });

  test("final policies never trust app.is_superadmin", async () => {
    const prisma = createPrismaClient(loadConfig().DATABASE_URL);
    const rows = await prisma.$queryRaw<
      Array<{ tablename: string; policyname: string }>
    >`
      SELECT tablename, policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND (
          COALESCE(qual, '') ILIKE '%app.is_superadmin%'
          OR COALESCE(with_check, '') ILIKE '%app.is_superadmin%'
        )
    `;
    expect(rows).toEqual([]);
  });

  test("security helper functions lock search_path and are not public", async () => {
    const prisma = createPrismaClient(loadConfig().DATABASE_URL);
    const rows = await prisma.$queryRaw<
      Array<{
        proname: string;
        proconfig: string[] | null;
        public_execute: boolean;
      }>
    >`
      SELECT
        p.proname,
        p.proconfig,
        EXISTS (
          SELECT 1
          FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl
          WHERE acl.grantee = 0
            AND acl.privilege_type = 'EXECUTE'
        ) AS public_execute
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'app_security'
      ORDER BY p.proname
    `;

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const searchPath = row.proconfig?.find((value) =>
        value.startsWith("search_path="),
      );
      expect(searchPath?.startsWith("search_path=pg_catalog")).toBe(true);
      expect(row.public_execute).toBe(false);
    }
  });

  test(
    "no context reveals no user-private, tenant-private, or worker rows",
    async () => {
      const prisma = createPrismaClient(loadConfig().DATABASE_URL);
      const privateTables = [
        "audit_log_entries",
        "challenge_participants",
        "challenge_registrations",
        "criterion_scores",
        "direct_invitations",
        "email_delivery_events",
        "email_delivery_secrets",
        "invitation_codes",
        "judge_assignments",
        "judging_policies",
        "media_upload_intents",
        "oauth_accounts",
        "org_analytics_rollups",
        "org_memberships",
        "org_quota_overrides",
        "outbox_events",
        "password_reset_grants",
        "rubric_criteria",
        "rubrics",
        "scorecards",
        "scores",
        "security_events",
        "submission_revisions",
        "support_tickets",
        "team_invitations",
        "team_join_requests",
        "team_memberships",
        "verification_challenges",
      ] as const;

      // One statement per table rather than a 26-branch UNION ALL.
      //
      // With no security context every policy predicate evaluates to false, so Postgres must
      // examine every row of every table; combining the probes into a single statement made
      // that cost superlinear (four branches took ~6s against ~4k rows, while each table
      // probed alone takes ~70ms). Separate probes keep the suite fast and name the offending
      // table when the assertion fails, instead of reporting an opaque timeout.
      const visible: string[] = [];
      for (const table of privateTables) {
        // The identifier comes only from the fixed manifest above.
        const rows = await prisma.$queryRawUnsafe<Array<{ leaked: boolean }>>(
          `SELECT EXISTS (SELECT 1 FROM "${table}") AS leaked`,
        );
        if (rows[0]?.leaked === true) {
          visible.push(table);
        }
      }

      expect(visible).toEqual([]);
    },
    60_000,
  );
});
