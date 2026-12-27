import { pool } from "@/db";

// Membuat tabel secara idempoten bila belum ada, supaya aplikasi tetap berjalan
// meskipun migrasi belum dijalankan.
let pending: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!pending) {
    pending = pool
      .query(
        `CREATE TABLE IF NOT EXISTS projects (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          type TEXT NOT NULL,
          elements JSONB NOT NULL,
          settings JSONB NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`,
      )
      .then(() => undefined)
      .catch((err) => {
        pending = null;
        throw err;
      });
  }
  return pending;
}
