import "dotenv/config";
import {
  createPrismaClient,
  disconnectPrisma,
} from "../src/infrastructure/persistence/prisma/client";

const API_BASE = process.env.API_URL ?? "http://localhost:3000";
const API = `${API_BASE.replace(/\/+$/, "")}/graphql`;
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
    headers.Origin = process.env.APP_URL ?? "http://localhost:3000";
  }
  const res = await fetch(API, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  storeCookies(res.headers.getSetCookie?.() ?? res.headers.get("set-cookie"));
  return (await res.json()) as {
    data?: Record<string, unknown>;
    errors?: Array<{ message: string }>;
  };
}

function must(res: { data?: unknown; errors?: Array<{ message: string }> }, label: string) {
  if (res.errors?.length) {
    throw new Error(`${label}: ${res.errors.map((e) => e.message).join("; ")}`);
  }
  if (!res.data) throw new Error(`${label}: no data`);
  return res.data;
}

const suffix = Date.now();
const email = `gap_${suffix}@test.local`;

const reg = must(
  await gql(
    `mutation { register(email:"${email}", password:"orbital-mechanics-quiet-lantern-7741", displayName:"Gap") { user { id } } }`,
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
    `mutation { registerOrganization(name:"Gap Org ${suffix}", slug:"gap-org-${suffix}") { id } }`,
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
    `mutation { createChallenge(orgId:"${orgId}", title:"Gap Challenge", slug:"gap-ch-${suffix}", description:"d") { id slug } }`,
  ),
  "createChallenge",
);
const challengeId = (ch.createChallenge as { id: string }).id;

const startsAt = new Date(Date.now() - 60_000).toISOString();
const registrationOpensAt = new Date(Date.now() - 2 * 864e5).toISOString();
const registrationClosesAt = new Date(Date.now() - 2 * 60_000).toISOString();
const deadline = new Date(Date.now() + 7 * 864e5).toISOString();
const endsAt = new Date(Date.now() + 10 * 864e5).toISOString();
must(
  await gql(
    `mutation($ro:DateTime!,$rc:DateTime!,$s:DateTime!,$d:DateTime!,$e:DateTime!){
      updateChallenge(orgId:"${orgId}", challengeId:"${challengeId}", description:"Full", registrationOpensAt:$ro, registrationClosesAt:$rc, startsAt:$s, submissionDeadline:$d, endsAt:$e){ id }
    }`,
    { ro: registrationOpensAt, rc: registrationClosesAt, s: startsAt, d: deadline, e: endsAt },
  ),
  "updateChallenge",
);
must(
  await gql(`mutation {
    configureChallengeRegistration(
      orgId:"${orgId}",
      challengeId:"${challengeId}",
      fields:[],
      termsTitle:"Administrative smoke terms",
      termsContent:"Authoritative terms for the administrative live smoke test."
    ) {
      form { id }
      terms { id }
    }
  }`),
  "configureChallengeRegistration",
);
must(
  await gql(
    `mutation { publishChallenge(orgId:"${orgId}", challengeId:"${challengeId}") { administrativeStatus operationalPhase } }`,
  ),
  "publishChallenge",
);

const bySlug = must(
  await gql(`{
    challengeBySlug(orgId:"${orgId}", slug:"gap-ch-${suffix}") { id title }
    publicChallengeBySlug(orgSlug:"gap-org-${suffix}", challengeSlug:"gap-ch-${suffix}") { id }
  }`),
  "challengeBySlug",
);
console.log("✓ challengeBySlug", bySlug.challengeBySlug);

const rubric = must(
  await gql(`mutation {
    defineRubric(orgId:"${orgId}", challengeId:"${challengeId}", name:"Main",
      criteria:[{name:"Impact", maxScore:10, weight:1}]) {
      id name criteria { id name maxScore }
    }
  }`),
  "defineRubric",
);
console.log("✓ defineRubric", (rubric.defineRubric as { criteria: unknown[] }).criteria.length, "criteria");
const rubricId = (rubric.defineRubric as { id: string }).id;
must(
  await gql(`mutation {
    activateRubric(orgId:"${orgId}", rubricId:"${rubricId}") {
      id status
    }
  }`),
  "activateRubric",
);
console.log("✓ activateRubric", rubricId);

const assign = must(
  await gql(`mutation {
    assignJudge(orgId:"${orgId}", challengeId:"${challengeId}", judgeUserId:"${uid}") {
      id userId
    }
  }`),
  "assignJudge",
);
console.log("✓ assignJudge", assign.assignJudge);

must(
  await gql(`mutation {
    confirmJudgeNoConflict(
      orgId:"${orgId}",
      challengeId:"${challengeId}"
    )
  }`),
  "confirmJudgeNoConflict",
);
console.log("✓ confirmJudgeNoConflict");

const preview = must(
  await gql(
    `{ prepareResults(orgId:"${orgId}", challengeId:"${challengeId}") {
      ready
      issues { code }
      entries { submissionId rank aggregateScore judgeCount }
    } }`,
  ),
  "prepareResults",
).prepareResults as { ready: boolean; issues: Array<{ code: string }> };
if (preview.ready || preview.issues.length === 0) {
  throw new Error("empty judging state must not be publish-ready");
}
const prematurePublish = await gql(
  `mutation { publishResults(orgId:"${orgId}", challengeId:"${challengeId}") { published snapshotId versionNumber } }`,
);
if (!prematurePublish.errors?.length) {
  throw new Error("publishing incomplete results must fail");
}
console.log("✓ result preview blocks incomplete publication", preview.issues);

const audit = must(
  await gql(
    `{ auditLog(orgId:"${orgId}", first:5) { edges { node { action entityType } } } }`,
  ),
  "auditLog",
);
console.log(
  "✓ auditLog",
  ((audit.auditLog as { edges: unknown[] }).edges).length,
  "entries",
);

const mm = must(
  await gql(`mutation {
    postMatchmakingListing(orgId:"${orgId}", challengeId:"${challengeId}", kind:SOLO,
      title:"Looking for team", body:"I know TS") { id kind title }
  }`),
  "postMatchmakingListing",
);
console.log("✓ matchmaking", mm.postMatchmakingListing);

must(
  await gql(
    `mutation { submitSupportTicket(type:"BUG", title:"Admin queue test", description:"Need superadmin to see this ticket.") { id } }`,
  ),
  "submitTicket",
);
const tickets = must(
  await gql(
    `{ allSupportTickets(first:5) { edges { node { id title status } } } }`,
  ),
  "allSupportTickets",
);
const ticketId = (
  (tickets.allSupportTickets as { edges: Array<{ node: { id: string } }> }).edges[0]
    ?.node.id
)!;
const upd = must(
  await gql(`mutation {
    updateSupportTicketStatus(ticketId:"${ticketId}", status:"IN_PROGRESS", internalNotes:"looking") {
      id status internalNotes
    }
  }`),
  "updateSupportTicketStatus",
);
console.log("✓ updateTicket", upd.updateSupportTicketStatus);

await disconnectPrisma();
console.log("\nAll admin-gap smoke checks passed.");
