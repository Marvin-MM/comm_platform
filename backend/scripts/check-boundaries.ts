/**
 * Architecture boundary check — fails if domain/application import infrastructure adapters.
 * Run: bun run scripts/check-boundaries.ts
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dir, "..");
const src = join(root, "src");

const FORBIDDEN_FROM_DOMAIN = [
  /from\s+["'][^"']*infrastructure\//,
  /from\s+["'][^"']*composition-root\//,
  /from\s+["']elysia["']/,
  /from\s+["']graphql-yoga["']/,
  /from\s+["']@prisma\//,
  /from\s+["']bullmq["']/,
  /from\s+["']ioredis["']/,
  /from\s+["']resend["']/,
  /from\s+["']cloudinary["']/,
  /from\s+["']argon2["']/,
];

const FORBIDDEN_FROM_APPLICATION = [
  /from\s+["']elysia["']/,
  /from\s+["']graphql-yoga["']/,
  /from\s+["']@prisma\//,
  /from\s+["']bullmq["']/,
  /from\s+["']ioredis["']/,
  /from\s+["']resend["']/,
  /from\s+["']cloudinary["']/,
  /from\s+["'][^"']*infrastructure\/persistence\/prisma\/generated/,
];

function walk(dir: string, files: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "generated" || name === "node_modules") continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, files);
    else if (p.endsWith(".ts") && !p.endsWith(".d.ts")) files.push(p);
  }
  return files;
}

const violations: string[] = [];

for (const file of walk(join(src, "domain"))) {
  const text = readFileSync(file, "utf8");
  for (const re of FORBIDDEN_FROM_DOMAIN) {
    if (re.test(text)) {
      violations.push(`${relative(root, file)} matches domain forbidden import ${re}`);
    }
  }
}

for (const file of walk(join(src, "application"))) {
  const text = readFileSync(file, "utf8");
  for (const re of FORBIDDEN_FROM_APPLICATION) {
    if (re.test(text)) {
      violations.push(
        `${relative(root, file)} matches application forbidden import ${re}`,
      );
    }
  }
}

/**
 * Empty directories are scaffolding that was never filled in, and they misrepresent the
 * architecture: a reader seeing `src/platform/queue/` reasonably assumes queue code lives
 * there. Twenty such directories had accumulated, including a `src/platform/*` tree that
 * duplicated the real layout. Failing here keeps the tree honest.
 */
for (const dir of walkDirs(src)) {
  if (readdirSync(dir).length === 0) {
    violations.push(`${relative(root, dir)} is an empty directory`);
  }
}

function walkDirs(dir: string, dirs: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "generated" || name === "node_modules") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      dirs.push(p);
      walkDirs(p, dirs);
    }
  }
  return dirs;
}

if (violations.length > 0) {
  console.error("Architecture boundary violations:\n" + violations.join("\n"));
  process.exit(1);
}

console.log("Architecture boundaries OK");
