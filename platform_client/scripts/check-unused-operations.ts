import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

// These documents are retained for server string equivalents, planned typed
// executor migration, or a confirmed backend prerequisite. Any new unused
// operation fails the check until it is integrated, removed, or documented.
const documented = new Set([
  "PublicChallenges",
  "Challenge",
  "OrgChallenges",
  "ResultSnapshotVersions",
  "ResultSnapshot",
  "ChallengeRealtime",
  "OrgDashboard",
  "TransferTeamLead",
  "RespondToTeamInvitation",
  "WithdrawTeamJoinRequest",
  "ChallengeBySlug",
  "PublicChallengeBySlug",
  "MyJudgeAssignments",
  "ReopenScorecard",
  "ChallengeParticipants",
  "ChallengeRounds",
  "ChallengeOperationalPhase",
  "RegisterForChallenge",
  "PublicOrganizations",
  "PublicOrganization",
  "Organization",
  "CheckInvitationCode",
  "Me",
  "PublicUser",
  "SetLastUsedOrganization",
]);

async function walk(directory: string): Promise<string[]> {
  const entries = await readdir(path.join(root, directory), {
    withFileTypes: true,
  });
  const nested = await Promise.all(
    entries.map((entry) => {
      const relative = path.join(directory, entry.name);
      return entry.isDirectory() ? walk(relative) : [relative];
    }),
  );
  return nested.flat();
}

const documentFiles = (await walk("lib/graphql/documents")).filter((file) =>
  file.endsWith(".graphql"),
);
const operationNames = new Set<string>();
for (const file of documentFiles) {
  const source = await readFile(path.join(root, file), "utf8");
  for (const match of source.matchAll(
    /^(?:query|mutation|subscription)\s+([A-Za-z0-9_]+)/gm,
  )) {
    if (match[1]) operationNames.add(match[1]);
  }
}

const sourceFiles = (
  await Promise.all(
    ["app", "components", "features", "lib"].map(async (directory) => {
      try {
        return await walk(directory);
      } catch {
        return [];
      }
    }),
  )
)
  .flat()
  .filter(
    (file) =>
      /\.(ts|tsx)$/.test(file) &&
      !file.includes("/generated/") &&
      file !== "scripts/check-unused-operations.ts",
  );
const applicationSource = (
  await Promise.all(
    sourceFiles.map((file) => readFile(path.join(root, file), "utf8")),
  )
).join("\n");

const unknownUnused = [...operationNames].filter((name) => {
  const used = new RegExp(
    `use${name}(?:Query|Mutation)|${name}Document`,
  ).test(applicationSource);
  return !used && !documented.has(name);
});
if (unknownUnused.length) {
  console.error(
    `Undocumented unused GraphQL operations: ${unknownUnused.join(", ")}`,
  );
  process.exit(1);
}
console.log(
  `GraphQL operation usage passed (${documented.size} documented exceptions).`,
);
