import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = dirname(fileURLToPath(import.meta.url));
const databasePath = join(__dirname, "dev.db");
const migrationsPath = join(__dirname, "migrations");

function checksum(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function listMigrationNames(): string[] {
  if (!existsSync(migrationsPath)) {
    return [];
  }

  return readdirSync(migrationsPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

mkdirSync(dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);

database.exec(`
  CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "checksum" TEXT NOT NULL,
    "finished_at" DATETIME,
    "migration_name" TEXT NOT NULL UNIQUE,
    "logs" TEXT,
    "rolled_back_at" DATETIME,
    "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
  );
`);

const appliedStatement = database.prepare(
  `SELECT "migration_name" FROM "_prisma_migrations" WHERE "migration_name" = ?`
);
const recordStatement = database.prepare(`
  INSERT INTO "_prisma_migrations" (
    "id",
    "checksum",
    "finished_at",
    "migration_name",
    "logs",
    "rolled_back_at",
    "applied_steps_count"
  )
  VALUES (?, ?, CURRENT_TIMESTAMP, ?, NULL, NULL, 1)
`);

for (const migrationName of listMigrationNames()) {
  const existing = appliedStatement.get(migrationName);

  if (existing) {
    continue;
  }

  const migrationFile = join(migrationsPath, migrationName, "migration.sql");
  const sql = readFileSync(migrationFile, "utf8");

  database.exec("PRAGMA foreign_keys = OFF;");
  database.exec("BEGIN;");

  try {
    database.exec(sql);
    recordStatement.run(randomUUID(), checksum(sql), migrationName);
    database.exec("COMMIT;");
    database.exec("PRAGMA foreign_keys = ON;");
    console.log(`Applied migration ${migrationName}`);
  } catch (error) {
    database.exec("ROLLBACK;");
    database.exec("PRAGMA foreign_keys = ON;");
    throw error;
  }
}

database.close();
