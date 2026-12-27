import { sqlite } from "@/db";

// Membuat tabel secara idempoten bila belum ada, supaya aplikasi tetap berjalan
// meskipun migrasi (`npm run db:push`) belum dijalankan. DDL di bawah sengaja
// identik dengan hasil `drizzle-kit generate` agar `drizzle-kit push` mengenali
// skema ini sebagai "tidak ada perubahan".
let pending: Promise<void> | null = null;

const DDL = `
  CREATE TABLE IF NOT EXISTS \`projects\` (
    \`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    \`name\` text NOT NULL,
    \`type\` text NOT NULL,
    \`elements\` text NOT NULL,
    \`settings\` text NOT NULL,
    \`created_at\` integer DEFAULT (unixepoch() * 1000) NOT NULL,
    \`updated_at\` integer DEFAULT (unixepoch() * 1000) NOT NULL
  );
  CREATE INDEX IF NOT EXISTS \`projects_updated_at_idx\`
    ON \`projects\` (\`updated_at\`);
`;

export function ensureSchema(): Promise<void> {
  if (!pending) {
    try {
      sqlite.exec(DDL);
      pending = Promise.resolve();
    } catch (err) {
      pending = null;
      return Promise.reject(err);
    }
  }
  return pending;
}
