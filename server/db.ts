import type { Client } from "@libsql/client";

/**
 * SQLite through libSQL. Locally it is one file. On Vercel the disk is wiped
 * between requests, so production needs a hosted SQLite database such as Turso.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, key_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, data TEXT NOT NULL, version INTEGER NOT NULL, share_token TEXT UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS projects_workspace ON projects (workspace_id, updated_at)`,
  `CREATE TABLE IF NOT EXISTS plan_reads (project_id TEXT PRIMARY KEY, reader TEXT NOT NULL, read_steps INTEGER NOT NULL, kept INTEGER NOT NULL, edited INTEGER NOT NULL, removed INTEGER NOT NULL, added INTEGER NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS testers (email TEXT PRIMARY KEY, role TEXT NOT NULL, created_at TEXT NOT NULL)`,
];

export class StorageError extends Error {}

let ready: Promise<Client> | null = null;

async function connect(): Promise<Client> {
  const url = process.env.TURSO_DATABASE_URL || (process.env.VERCEL ? "" : "file:plotline.db");
  if (!url) throw new StorageError("Saving is not set up on this site yet. The sample project still works.");
  const authToken = process.env.TURSO_AUTH_TOKEN;
  // The web build has no native binary, which keeps the Vercel function small.
  const { createClient } = url.startsWith("file:") || url === ":memory:" ? await import("@libsql/client") : await import("@libsql/client/web");
  const client = createClient({ url, authToken });
  for (const statement of SCHEMA) await client.execute(statement);
  return client;
}

export function db() {
  ready ??= connect().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}
