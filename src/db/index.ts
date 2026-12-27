import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

// Contoh: DATABASE_URL="file:./data/app.db" (default) atau
// "file:/var/data/app.db" untuk path absolut. `:memory:` didukung untuk uji.
// Path relatif diresolusi oleh SQLite terhadap direktori kerja proses.
const DEFAULT_DATABASE_URL = "file:./data/app.db";

function resolveFilename(url: string): string {
  let value = url.trim();
  if (value.toLowerCase().startsWith("file:")) {
    value = value.slice("file:".length);
  }
  const queryIndex = value.indexOf("?");
  if (queryIndex !== -1) value = value.slice(0, queryIndex);
  return value || ":memory:";
}

function createConnection(): Database.Database {
  const filename = resolveFilename(
    process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  );
  const connection = new Database(filename);

  if (filename !== ":memory:") {
    // WAL memberi pembacaan paralel yang lebih baik untuk aplikasi Next.js.
    connection.pragma("journal_mode = WAL");
  }
  connection.pragma("foreign_keys = ON");
  connection.pragma("busy_timeout = 5000");

  return connection;
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsSqliteConnection?: Database.Database;
};

export const sqlite =
  globalForDb.__arenaNextJsSqliteConnection ?? createConnection();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsSqliteConnection = sqlite;
}

export const db = drizzle(sqlite, { schema });
