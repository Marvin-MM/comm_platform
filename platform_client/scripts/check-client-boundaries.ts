import { readdir, readFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const forbiddenImports = [
  "@/lib/env",
  "@/lib/backend/server-executor",
  "@/lib/backend/public-server-executor",
  "@/lib/backend/authenticated-server-executor",
  "server-only",
];
const forbiddenText =
  /\b(BACKEND_URL|REVALIDATE_SECRET|UPSTASH_REDIS_REST_TOKEN|RESET_GRANT_COOKIE_NAME)\b/;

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

const failures: string[] = [];
for (const file of (
  await Promise.all(
    ["app", "components", "features", "hooks", "lib"].map(async (directory) => {
      try {
        return await walk(directory);
      } catch {
        return [];
      }
    }),
  )
).flat()) {
  if (!/\.(ts|tsx)$/.test(file) || file.includes("/generated/")) continue;
  const source = await readFile(path.join(root, file), "utf8");
  const parsed = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const client =
    parsed.statements[0] &&
    ts.isExpressionStatement(parsed.statements[0]) &&
    ts.isStringLiteral(parsed.statements[0].expression) &&
    parsed.statements[0].expression.text === "use client";
  if (!client) continue;

  for (const statement of parsed.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      forbiddenImports.includes(statement.moduleSpecifier.text)
    ) {
      failures.push(`${file}: imports ${statement.moduleSpecifier.text}`);
    }
  }
  if (forbiddenText.test(source)) {
    failures.push(`${file}: references a server-only environment name`);
  }
}

// ─── .env files ──────────────────────────────────────────────────────────────
//
// The AST sweep above only reads `.ts`/`.tsx`, so it cannot see a leak that happens purely
// through Next's build-time inlining. Any `NEXT_PUBLIC_` variable is embedded verbatim into
// the client bundle whether or not a line of source references it.
//
// `.env.local` carried `NEXT_PUBLIC_BACKEND_URL=http://localhost:3000` — undeclared in
// `lib/env.ts`, referenced nowhere, and still shipped to browsers. Harmless while it pointed
// at localhost; a production-shaped footgun the moment someone copied the file as a template,
// because it would then publish the internal backend origin.
const SERVER_ONLY_NAMES = [
  "BACKEND_URL",
  "REVALIDATE_SECRET",
  "UPSTASH_REDIS_REST_TOKEN",
  "UPSTASH_REDIS_REST_URL",
  "RESET_GRANT_COOKIE_NAME",
  "TEAM_INVITATION_COOKIE_NAME",
  "SESSION_COOKIE_NAME",
];

for (const envFile of readdirSync(root).filter((name) => name.startsWith(".env"))) {
  const contents = readFileSync(path.join(root, envFile), "utf8");
  for (const line of contents.split("\n")) {
    const match = /^\s*(NEXT_PUBLIC_[A-Z0-9_]+)\s*=/.exec(line);
    if (!match?.[1]) continue;
    const suffix = match[1].slice("NEXT_PUBLIC_".length);
    if (SERVER_ONLY_NAMES.some((name) => suffix === name || suffix.endsWith(`_${name}`))) {
      failures.push(
        `${envFile}: ${match[1]} is inlined into the client bundle but names a server-only value`,
      );
    }
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Client/server dependency boundaries passed.");
