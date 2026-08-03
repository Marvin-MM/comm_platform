import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { createSchema } from "../../backend/src/interfaces/graphql/schema/index";
import {
  parse,
  validate,
} from "../../backend/node_modules/graphql/index.mjs";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const sources: Array<{ file: string; document: string }> = [];
const documentFiles: string[] = [];

async function walk(directory: string): Promise<string[]> {
  const entries = await readdir(path.join(projectRoot, directory), {
    withFileTypes: true,
  });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const relative = path.join(directory, entry.name);
      return entry.isDirectory() ? walk(relative) : [relative];
    }),
  );
  return files.flat();
}

for (const relativeFile of (await walk("lib/graphql/documents")).filter(
  (file) => file.endsWith(".graphql"),
)) {
  documentFiles.push(
    await readFile(path.join(projectRoot, relativeFile), "utf8"),
  );
}
sources.push({
  file: "lib/graphql/documents/**/*.graphql",
  document: documentFiles.join("\n"),
});

function collectInlineDocuments(relativeFile: string, source: string) {
  const sourceFile = ts.createSourceFile(
    relativeFile,
    source,
    ts.ScriptTarget.Latest,
    true,
    relativeFile.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  const visit = (node: ts.Node) => {
    let candidate: string | undefined;
    if (ts.isNoSubstitutionTemplateLiteral(node)) {
      candidate = node.text;
    }

    if (
      candidate &&
      /^\s*(query|mutation|subscription|fragment)\b/.test(candidate)
    ) {
      const position = sourceFile.getLineAndCharacterOfPosition(node.getStart());
      sources.push({
        file: `${relativeFile}:${position.line + 1}`,
        document: candidate,
      });
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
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
).flat();

for (const relativeFile of sourceFiles.filter(
  (file) => file.endsWith(".ts") || file.endsWith(".tsx"),
)) {
  if (
    relativeFile.includes("/generated/") ||
    relativeFile.endsWith("public-queries.ts")
  ) {
    continue;
  }
  collectInlineDocuments(
    relativeFile,
    await readFile(path.join(projectRoot, relativeFile), "utf8"),
  );
}

const schema = createSchema();
let failureCount = 0;

for (const source of sources) {
  try {
    const errors = validate(schema as never, parse(source.document));
    for (const error of errors) {
      failureCount += 1;
      console.error(`${source.file}: ${error.message}`);
    }
  } catch (error) {
    failureCount += 1;
    console.error(
      `${source.file}: ${
        error instanceof Error ? error.message : "Invalid GraphQL document"
      }`,
    );
  }
}

if (failureCount > 0) {
  console.error(
    `GraphQL contract validation failed with ${failureCount} error(s).`,
  );
  process.exit(1);
}

console.log(
  `GraphQL contract validation passed for ${sources.length} document source(s).`,
);
