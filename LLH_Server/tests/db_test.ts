import { relations } from '../src/db/relations.ts';
import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from 'drizzle-orm/node-sqlite/migrator';

const DB_NAME = "llh_test.db";

const db = drizzle(DB_NAME, { relations });
if (!db) 
  throw new Error("Failed to connect to the database");

migrate(db, {
  migrationsFolder: "./src/db/migrations",
});

const accountColumns = db.$client
  .prepare("PRAGMA table_info(accounts)")
  .all() as Array<{ name: string }>;

if (!accountColumns.some(({ name }) => name === "mvp")) {
  db.$client.exec(
    "ALTER TABLE accounts ADD COLUMN mvp INTEGER NOT NULL DEFAULT 0",
  );
}

export default db;