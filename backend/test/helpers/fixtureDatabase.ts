import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import type { Transaction } from "../../src/domain/shared-kernel/ports/UnitOfWork";
import { PrismaClient } from "../../src/infrastructure/persistence/prisma/generated/client";

/**
 * Test-fixture setup runs with the migration owner. Assertions and application
 * behavior still run through imp_app, so fixture creation cannot be mistaken
 * for runtime-role authorization coverage.
 */
export async function withMigrationOwnerTransaction<T>(
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  const databaseUrl = process.env.DATABASE_URL_MIGRATE;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL_MIGRATE is required for database fixture setup");
  }
  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    return await prisma.$transaction((tx) => work(tx as Transaction));
  } finally {
    await prisma.$disconnect().catch(() => undefined);
    await pool.end().catch(() => undefined);
  }
}
