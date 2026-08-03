/**
 * Live smoke for deferred productize surface:
 * tracks, updateSubmission (+ adminOverride), announcements CRUD,
 * participant-owned teams, single-use invitations, removeTeamMember, export
 * status, GraphQL SSE transport, and readiness provider flags.
 *
 * Skips: OAuth exchange (keys user-owned), Resend delivery success (key user-owned).
 * Export still asserts QUEUED + Redis status; COMPLETED may fail if Resend invalid.
 *
 * Run with API (+ worker optional) up: bun run scripts/smoke-productize.ts
 */
import "dotenv/config";
import {
  createPrismaClient,
  disconnectPrisma,
} from "../src/infrastructure/persistence/prisma/client";

const API = process.env.API_URL ?? "http://localhost:3000";
const GQL = `${API}/graphql`;
const jar = new Map<string, string>();

function storeCookies(setCookie: string[] | string | null) {
  if (!setCookie) return;
  const list = Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const c of list) {
    const nv = c.split(";")[0]!;
    const i = nv.indexOf("=");
    if (i > 0) jar.set(nv.slice(0, i), nv.slice(i + 1));
  }
}

async function gql(query: string, variables?: Record<string, unknown>) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (jar.size > 0) {
    headers.Cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    headers["x-graphql-csrf"] = "1";
    headers.Origin = process.env.APP_URL ?? API;
  }
  const res = await fetch(GQL, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  storeCookies(res.headers.getSetCookie?.() ?? res.headers.get("set-cookie"));
  return (await res.json()) as {
    data?: Record<string, unknown>;
    errors?: Array<{ message: string; extensions?: Record<string, unknown> }>;
  };
}

function must(
  res: { data?: Record<string, unknown>; errors?: Array<{ message: string }> },
  label: string,
) {
  if (res.errors?.length) {
    throw new Error(`${label}: ${res.errors.map((e) => e.message).join("; ")}`);
  }
  if (!res.data) throw new Error(`${label}: no data`);
  return res.data;
}

const suffix = Date.now();
const results: Array<{ name: string; ok: boolean; detail?: string }> = [];

async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`✓ ${name}`);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    results.push({ name, ok: false, detail });
    console.error(`✗ ${name}: ${detail}`);
  }
}

// ── Bootstrap ──────────────────────────────────────────────────────────────
const email = `prod_${suffix}@test.local`;
const reg = must(
  await gql(
    `mutation { register(email:"${email}", password:"orbital-mechanics-quiet-lantern-7741", displayName:"Prod") { user { id } } }`,
  ),
  "register",
);
const uid = ((reg.register as { user: { id: string } }).user).id;

const migrationDatabaseUrl = process.env.DATABASE_URL_MIGRATE;
if (!migrationDatabaseUrl) {
  throw new Error("DATABASE_URL_MIGRATE is required for live fixture setup");
}
const prisma = createPrismaClient(migrationDatabaseUrl);
await prisma.user.update({
  where: { id: uid },
  data: {
    emailVerifiedAt: new Date(),
    isSuperadmin: true,
    platformRole: "SUPERADMIN",
  },
});

const orgR = must(
  await gql(
    `mutation { registerOrganization(name:"Prod Org ${suffix}", slug:"prod-org-${suffix}") { id } }`,
  ),
  "registerOrganization",
);
const orgId = (orgR.registerOrganization as { id: string }).id;
must(await gql(`mutation { activateOrganization(orgId:"${orgId}") { status } }`), "activate");
must(
  await gql(`mutation { setLastUsedOrganization(orgId:"${orgId}") }`),
  "set preference",
);

const ch = must(
  await gql(
    `mutation { createChallenge(orgId:"${orgId}", title:"Prod Challenge", slug:"prod-ch-${suffix}", description:"d") { id } }`,
  ),
  "createChallenge",
);
const challengeId = (ch.createChallenge as { id: string }).id;

// ── Tracks while DRAFT (editable states: DRAFT | PUBLISHED only) ────────────

await step("health ready includes oauth/email flags", async () => {
  const res = await fetch(`${API}/health/ready`);
  if (!res.ok) throw new Error(`status ${res.status}`);
  const body = (await res.json()) as {
    status: string;
    oauth?: { google: boolean; github: boolean };
    email?: boolean;
  };
  if (body.status !== "ready") throw new Error(JSON.stringify(body));
  if (!body.oauth || typeof body.oauth.google !== "boolean") {
    throw new Error("oauth readiness missing");
  }
});

let trackId = "";
await step("createChallengeTrack + list", async () => {
  const created = must(
    await gql(`mutation {
      createChallengeTrack(orgId:"${orgId}", challengeId:"${challengeId}", name:"AI Track", description:"ML") {
        id name description
      }
    }`),
    "createChallengeTrack",
  );
  trackId = (created.createChallengeTrack as { id: string }).id;
  const list = must(
    await gql(
      `{ challengeTracks(orgId:"${orgId}", challengeId:"${challengeId}") { id name } }`,
    ),
    "challengeTracks",
  );
  const tracks = list.challengeTracks as Array<{ id: string }>;
  if (!tracks.some((t) => t.id === trackId)) throw new Error("track missing from list");
});

await step("updateChallengeTrack", async () => {
  const upd = must(
    await gql(`mutation {
      updateChallengeTrack(orgId:"${orgId}", trackId:"${trackId}", name:"AI / ML Track") {
        id name
      }
    }`),
    "updateChallengeTrack",
  );
  if ((upd.updateChallengeTrack as { name: string }).name !== "AI / ML Track") {
    throw new Error("name not updated");
  }
});

await step("deleteChallengeTrack while draft", async () => {
  const created = must(
    await gql(`mutation {
      createChallengeTrack(orgId:"${orgId}", challengeId:"${challengeId}", name:"Temp") { id }
    }`),
    "temp track",
  );
  const tid = (created.createChallengeTrack as { id: string }).id;
  const deleted = must(
    await gql(`mutation { deleteChallengeTrack(orgId:"${orgId}", trackId:"${tid}") }`),
    "delete temp track",
  );
  if (deleted.deleteChallengeTrack !== true) throw new Error("delete false");
});

// Publish with a currently open derived submission phase.
const registrationOpensAt = new Date(Date.now() - 60_000).toISOString();
/*
 * The registration window has to stay open long enough for every step between here and the
 * last participant registration to complete. Eight seconds was already tight and became a
 * flake once registration gained a compromised-password lookup; widened so the script tests
 * the workflow rather than the machine it runs on. The submission-window assertions below
 * still wait on `startsAt`, so real phase boundaries remain exercised.
 */
const registrationClosesAt = new Date(Date.now() + 45_000).toISOString();
const startsAt = new Date(Date.now() + 46_000).toISOString();
const deadline = new Date(Date.now() + 7 * 864e5).toISOString();
const endsAt = new Date(Date.now() + 10 * 864e5).toISOString();
must(
  await gql(
    `mutation($ro:DateTime!,$rc:DateTime!,$s:DateTime!,$d:DateTime!,$e:DateTime!){
      updateChallenge(orgId:"${orgId}", challengeId:"${challengeId}", description:"Full", registrationOpensAt:$ro, registrationClosesAt:$rc, startsAt:$s, submissionDeadline:$d, endsAt:$e, tags:["featured","backend"]){ id }
    }`,
    { ro: registrationOpensAt, rc: registrationClosesAt, s: startsAt, d: deadline, e: endsAt },
  ),
  "updateChallenge",
);
const scheduleState = must(
  await gql(`{
    challenge(id:"${challengeId}") { version }
    challengeRounds(orgId:"${orgId}", challengeId:"${challengeId}") {
      id version sequence name
    }
  }`),
  "challenge schedule state",
);
const challengeVersion = (scheduleState.challenge as { version: number }).version;
const primaryRound = (
  scheduleState.challengeRounds as Array<{
    id: string;
    version: number;
    sequence: number;
  }>
)[0];
if (!primaryRound) throw new Error("primary round missing");
must(
  await gql(`mutation {
    updateChallengeRound(
      orgId:"${orgId}",
      challengeId:"${challengeId}",
      roundId:"${primaryRound.id}",
      expectedChallengeVersion:${challengeVersion},
      expectedRoundVersion:${primaryRound.version},
      reason:"Align the live test round with its challenge schedule",
      round:{
        sequence:1,
        name:"Main round",
        submissionOpensAt:"${startsAt}",
        submissionClosesAt:"${deadline}",
        judgingOpensAt:"${deadline}",
        judgingClosesAt:"${endsAt}",
        plannedResultsAt:"${endsAt}"
      }
    ) { id version name }
  }`),
  "updateChallengeRound",
);
const registrationConfiguration = must(
  await gql(`mutation {
    configureChallengeRegistration(
      orgId:"${orgId}",
      challengeId:"${challengeId}",
      fields:[],
      termsTitle:"Live test terms",
      termsContent:"These terms are authoritative for this live test."
    ) {
      form { id versionNumber }
      terms { id versionNumber }
    }
  }`),
  "configureChallengeRegistration",
).configureChallengeRegistration as {
  form: { id: string };
  terms: { id: string };
};
must(
  await gql(`query {
    challengePublishReadiness(orgId:"${orgId}", challengeId:"${challengeId}") {
      ready
      issues { code }
    }
  }`),
  "challengePublishReadiness",
);
must(
  await gql(
    `mutation { publishChallenge(orgId:"${orgId}", challengeId:"${challengeId}") { administrativeStatus operationalPhase } }`,
  ),
  "publish",
);

await step("rich public challenge discovery filters", async () => {
  const discovered = must(
    await gql(`{
      publicChallenges(
        tagsAny:["backend","missing"],
        startsAfter:"${new Date(Date.now() - 864e5).toISOString()}",
        startsBefore:"${new Date(Date.now() + 864e5).toISOString()}",
        registrationOpenOnly:true
      ) {
        edges { node { id tags } }
      }
    }`),
    "publicChallenges filters",
  ).publicChallenges as {
    edges: Array<{ node: { id: string; tags: string[] } }>;
  };
  const match = discovered.edges.find((edge) => edge.node.id === challengeId);
  if (!match || !match.node.tags.includes("backend")) {
    throw new Error("filtered challenge missing");
  }
});

must(
  await gql(`mutation {
    registerForChallenge(
      challengeId:"${challengeId}",
      termsId:"${registrationConfiguration.terms.id}",
      formVersionId:"${registrationConfiguration.form.id}"
    ) {
      status participantId
    }
  }`),
  "owner participant registration",
);

// Second member for team remove flow
const memberEmail = `prod_m_${suffix}@test.local`;
const memberJar = new Map<string, string>();
async function gqlAs(
  jarMap: Map<string, string>,
  query: string,
  variables?: Record<string, unknown>,
) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (jarMap.size > 0) {
    headers.Cookie = [...jarMap.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    headers["x-graphql-csrf"] = "1";
    headers.Origin = process.env.APP_URL ?? API;
  }
  const res = await fetch(GQL, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  const sc = res.headers.getSetCookie?.() ?? res.headers.get("set-cookie");
  if (sc) {
    const list = Array.isArray(sc) ? sc : [sc];
    for (const c of list) {
      const nv = c.split(";")[0]!;
      const i = nv.indexOf("=");
      if (i > 0) jarMap.set(nv.slice(0, i), nv.slice(i + 1));
    }
  }
  return (await res.json()) as {
    data?: Record<string, unknown>;
    errors?: Array<{ message: string }>;
  };
}

const mReg = must(
  await gqlAs(
    memberJar,
    `mutation { register(email:"${memberEmail}", password:"orbital-mechanics-quiet-lantern-7741", displayName:"Mem") { user { id } } }`,
  ),
  "register member",
);
const memberId = ((mReg.register as { user: { id: string } }).user).id;
await prisma.user.update({
  where: { id: memberId },
  data: { emailVerifiedAt: new Date() },
});

must(
  await gqlAs(
    memberJar,
    `mutation {
      registerForChallenge(
        challengeId:"${challengeId}",
        termsId:"${registrationConfiguration.terms.id}",
        formVersionId:"${registrationConfiguration.form.id}"
      ) {
        status participantId
      }
    }`,
  ),
  "member participant registration",
);

let teamId = "";
let inviteTeamToken = "";
await step("create participant-owned team", async () => {
  const t = must(
    await gql(`mutation {
      createTeam(orgId:"${orgId}", challengeId:"${challengeId}", name:"Prod Team") {
        team { id }
      }
    }`),
    "createTeam",
  );
  const payload = t.createTeam as { team: { id: string } };
  teamId = payload.team.id;
});

async function issueTeamInvitation(): Promise<void> {
  const invited = must(
    await gql(`mutation {
      createTeamInvitation(
        orgId:"${orgId}",
        teamId:"${teamId}",
        invitedUserId:"${memberId}"
      ) {
        invitation { id status }
        inviteToken
      }
    }`),
    "createTeamInvitation",
  );
  inviteTeamToken = (
    invited.createTeamInvitation as { inviteToken: string }
  ).inviteToken;
}

await step("join through single-use team invitation", async () => {
  await issueTeamInvitation();
  const invitations = must(
    await gql(`{ teamInvitations(orgId:"${orgId}", teamId:"${teamId}") { id status } }`),
    "teamInvitations",
  );
  const invitationId = (
    invitations.teamInvitations as Array<{ id: string; status: string }>
  ).find((item) => item.status === "PENDING")?.id;
  if (!invitationId) throw new Error("pending invitation missing");
  const j = must(
    await gqlAs(
      memberJar,
      `mutation {
        respondToTeamInvitation(
          orgId:"${orgId}",
          invitationId:"${invitationId}",
          inviteToken:"${inviteTeamToken}",
          response:"ACCEPT"
        ) {
          id
        }
      }`,
    ),
    "respondToTeamInvitation",
  );
  if ((j.respondToTeamInvitation as { id: string }).id !== teamId) {
    throw new Error("join failed");
  }
});

await step("removeTeamMember (before submission)", async () => {
  const r = must(
    await gql(`mutation {
      removeTeamMember(orgId:"${orgId}", teamId:"${teamId}", userId:"${memberId}")
    }`),
    "removeTeamMember",
  );
  if (r.removeTeamMember !== true) throw new Error("expected true");
});

// Rejoin requires a new invitation; the accepted token cannot be replayed.
await issueTeamInvitation();
const reinvitations = must(
  await gql(`{ teamInvitations(orgId:"${orgId}", teamId:"${teamId}") { id status } }`),
  "reinvite list",
);
const reinvitationId = (
  reinvitations.teamInvitations as Array<{ id: string; status: string }>
).find((item) => item.status === "PENDING")?.id;
if (!reinvitationId) throw new Error("reinvitation missing");
must(
  await gqlAs(memberJar, `mutation {
    respondToTeamInvitation(
      orgId:"${orgId}",
      invitationId:"${reinvitationId}",
      inviteToken:"${inviteTeamToken}",
      response:"ACCEPT"
    ) { id }
  }`),
  "rejoin with fresh invitation",
);

await step("team roster query and optimistic roster lock", async () => {
  const state = must(
    await gql(`{
      teamsForChallenge(orgId:"${orgId}", challengeId:"${challengeId}") {
        edges { node { id status rosterLocked version } }
      }
      teamRoster(orgId:"${orgId}", teamId:"${teamId}") {
        userId role status version
      }
    }`),
    "team roster state",
  );
  const team = (
    state.teamsForChallenge as {
      edges: Array<{
        node: {
          id: string;
          status: string;
          rosterLocked: boolean;
          version: number;
        };
      }>;
    }
  ).edges.find((edge) => edge.node.id === teamId)?.node;
  if (!team) throw new Error("team missing from challenge");
  const roster = state.teamRoster as Array<{ userId: string }>;
  if (roster.length !== 2) throw new Error(`expected two roster members, got ${roster.length}`);

  const locked = must(
    await gql(`mutation {
      setTeamRosterLock(
        orgId:"${orgId}",
        teamId:"${teamId}",
        locked:true,
        expectedVersion:${team.version},
        reason:"Live contract roster freeze"
      ) { id status rosterLocked version }
    }`),
    "setTeamRosterLock",
  ).setTeamRosterLock as {
    status: string;
    rosterLocked: boolean;
    version: number;
  };
  if (locked.status !== "LOCKED" || !locked.rosterLocked) {
    throw new Error("team was not locked");
  }

  const blockedLeave = await gqlAs(
    memberJar,
    `mutation { leaveTeam(orgId:"${orgId}", teamId:"${teamId}") }`,
  );
  if (
    blockedLeave.errors?.[0]?.extensions?.code !== "TEAM_ROSTER_LOCKED"
  ) {
    throw new Error(`locked roster mutation was not rejected: ${JSON.stringify(blockedLeave)}`);
  }

  const unlocked = must(
    await gql(`mutation {
      setTeamRosterLock(
        orgId:"${orgId}",
        teamId:"${teamId}",
        locked:false,
        expectedVersion:${locked.version},
        reason:"Live contract roster reopen"
      ) { status rosterLocked version }
    }`),
    "unsetTeamRosterLock",
  ).setTeamRosterLock as { status: string; rosterLocked: boolean };
  if (unlocked.status !== "ACTIVE" || unlocked.rosterLocked) {
    throw new Error("team was not unlocked");
  }
});

let submissionId = "";
await step("createSubmission with trackId + updateSubmission", async () => {
  const submissionOpenDelay = new Date(startsAt).getTime() - Date.now() + 100;
  if (submissionOpenDelay > 0) {
    await new Promise((resolve) => setTimeout(resolve, submissionOpenDelay));
  }
  const s = must(
    await gqlAs(
      memberJar,
      `mutation {
        createSubmission(
          orgId:"${orgId}",
          teamId:"${teamId}",
          title:"Prod Submission",
          summary:"s",
          techStack:["bun"],
          trackId:"${trackId}"
        ) { id trackId title }
      }`,
    ),
    "createSubmission",
  );
  const sub = s.createSubmission as { id: string; trackId: string };
  submissionId = sub.id;
  if (sub.trackId !== trackId) throw new Error(`trackId mismatch ${sub.trackId}`);

  const existing = must(
    await gqlAs(
      memberJar,
      `{ teamSubmission(orgId:"${orgId}", teamId:"${teamId}") {
        id status teamId
      } }`,
    ),
    "teamSubmission",
  ).teamSubmission as { id: string; status: string; teamId: string } | null;
  if (
    !existing ||
    existing.id !== submissionId ||
    existing.teamId !== teamId ||
    existing.status !== "DRAFT"
  ) {
    throw new Error("existing draft discovery mismatch");
  }

  const upd = must(
    await gqlAs(
      memberJar,
      `mutation {
        updateSubmission(orgId:"${orgId}", submissionId:"${submissionId}", title:"Prod Submission v2") {
          id title trackId
        }
      }`,
    ),
    "updateSubmission",
  );
  if ((upd.updateSubmission as { title: string }).title !== "Prod Submission v2") {
    throw new Error("title not updated");
  }
});

await step("aggregate My Work + immutable submission receipt", async () => {
  const work = must(
    await gqlAs(
      memberJar,
      `{ myWork {
        registrations { challengeId status }
        teams { id role status }
        submissions { id status revisionNumber }
        invitations { id status }
        deadlines { challengeId scheduleVersion }
      } }`,
    ),
    "myWork",
  ).myWork as {
    teams: Array<{ id: string }>;
    submissions: Array<{ id: string }>;
    deadlines: Array<{ challengeId: string }>;
  };
  if (!work.teams.some((team) => team.id === teamId)) {
    throw new Error("My Work team missing");
  }
  if (!work.submissions.some((submission) => submission.id === submissionId)) {
    throw new Error("My Work submission missing");
  }
  if (!work.deadlines.some((item) => item.challengeId === challengeId)) {
    throw new Error("My Work deadline missing");
  }

  const finalized = must(
    await gqlAs(
      memberJar,
      `mutation {
        finalizeSubmission(orgId:"${orgId}", submissionId:"${submissionId}") {
          revisionId
          submissionId
          revisionNumber
          status
          submittedAt
          submittedByUserId
          submissionType
          snapshot
          rosterSnapshot
        }
      }`,
    ),
    "finalizeSubmission receipt",
  ).finalizeSubmission as {
    revisionId: string;
    revisionNumber: number;
    rosterSnapshot: unknown[];
  };
  if (!finalized.revisionId || finalized.revisionNumber !== 1) {
    throw new Error("finalization receipt is incomplete");
  }
  if (!Array.isArray(finalized.rosterSnapshot) || finalized.rosterSnapshot.length < 1) {
    throw new Error("roster snapshot missing");
  }

  const receipt = must(
    await gqlAs(
      memberJar,
      `{ submissionReceipt(orgId:"${orgId}", submissionId:"${submissionId}") {
        revisionId
        revisionNumber
        submittedAt
        rosterSnapshot
      } }`,
    ),
    "submissionReceipt",
  ).submissionReceipt as { revisionId: string; revisionNumber: number };
  if (
    receipt.revisionId !== finalized.revisionId ||
    receipt.revisionNumber !== finalized.revisionNumber
  ) {
    throw new Error("retrieved receipt does not match finalization receipt");
  }
});

let announcementId = "";
await step("create + update + delete announcement", async () => {
  const c = must(
    await gql(`mutation {
      createAnnouncement(orgId:"${orgId}", challengeId:"${challengeId}", title:"Hello", body:"World") {
        id title
      }
    }`),
    "createAnnouncement",
  );
  announcementId = (c.createAnnouncement as { id: string }).id;
  const u = must(
    await gql(`mutation {
      updateAnnouncement(orgId:"${orgId}", announcementId:"${announcementId}", title:"Hello v2", body:"Updated") {
        id title body
      }
    }`),
    "updateAnnouncement",
  );
  if ((u.updateAnnouncement as { title: string }).title !== "Hello v2") {
    throw new Error("announcement title");
  }
  const d = must(
    await gql(
      `mutation { deleteAnnouncement(orgId:"${orgId}", announcementId:"${announcementId}") }`,
    ),
    "deleteAnnouncement",
  );
  if (d.deleteAnnouncement !== true) throw new Error("delete false");
});

await step("exportPostEventData queues + status readable", async () => {
  const exp = must(
    await gql(`mutation {
      exportPostEventData(orgId:"${orgId}", challengeId:"${challengeId}") {
        exportId status
      }
    }`),
    "exportPostEventData",
  );
  const job = exp.exportPostEventData as { exportId: string; status: string };
  if (job.status !== "QUEUED") throw new Error(`status ${job.status}`);
  const st = must(
    await gql(`{ exportJobStatus(exportId:"${job.exportId}") { exportId status orgId } }`),
    "exportJobStatus",
  );
  const rec = st.exportJobStatus as { status: string; exportId: string } | null;
  if (!rec || rec.exportId !== job.exportId) throw new Error("status record missing");
  if (!["QUEUED", "PROCESSING", "COMPLETED", "FAILED"].includes(rec.status)) {
    throw new Error(`unexpected status ${rec.status}`);
  }
});

await step("GraphQL SSE transport", async () => {
  const controller = new AbortController();
  const response = await Promise.race([
    fetch(GQL, {
    method: "POST",
    headers: {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
      Cookie: [...jar.entries()].map(([key, value]) => `${key}=${value}`).join("; "),
      Origin: process.env.APP_URL ?? API,
    },
    body: JSON.stringify({
        query:
          "subscription($challengeId: ID!) { challengeRealtime(challengeId: $challengeId) { type sequence } }",
        variables: { challengeId },
    }),
      signal: controller.signal,
    }),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("SSE response headers were buffered")),
        2_000,
      ),
    ),
  ]);
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || !contentType.includes("text/event-stream")) {
    controller.abort();
    throw new Error(
      `SSE response invalid: ${response.status} ${contentType}`,
    );
  }
  if (
    response.headers.get("access-control-allow-credentials") !== "true" ||
    response.headers.get("access-control-allow-origin") !==
      new URL(process.env.APP_URL ?? API).origin
  ) {
    controller.abort();
    throw new Error("SSE credentialed CORS headers are missing");
  }
  controller.abort();
});

await step("deleteChallengeTrack blocked during submissions", async () => {
  const res = await gql(
    `mutation { deleteChallengeTrack(orgId:"${orgId}", trackId:"${trackId}") }`,
  );
  if (!res.errors?.length) {
    throw new Error("expected precondition failure during submissions");
  }
});

await step("member cannot exportPostEventData", async () => {
  const res = await gqlAs(
    memberJar,
    `mutation { exportPostEventData(orgId:"${orgId}", challengeId:"${challengeId}") { exportId } }`,
  );
  if (!res.errors?.length) throw new Error("expected forbidden");
});

await step("live leaderboard is organizer-only", async () => {
  must(
    await gql(
      `{ leaderboard(orgId:"${orgId}", challengeId:"${challengeId}") { rank totalScore } }`,
    ),
    "organizer leaderboard",
  );
  const participantResult = await gqlAs(
    memberJar,
    `{ leaderboard(orgId:"${orgId}", challengeId:"${challengeId}") { rank totalScore } }`,
  );
  if (
    !participantResult.errors?.some(
      (error) => error.message === "Live leaderboard access denied",
    )
  ) {
    throw new Error("participant could read mutable leaderboard");
  }
});

// Summary
const passed = results.filter((r) => r.ok).length;
const failed = results.filter((r) => !r.ok);
console.log(`\n=== Productize smoke: ${passed}/${results.length} passed ===`);
if (failed.length) {
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
}

await disconnectPrisma();
process.exit(failed.length ? 1 : 0);
