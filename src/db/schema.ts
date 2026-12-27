import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Element, ProjectSettings } from "@/lib/types";

// SQLite tidak punya tipe TIMESTAMP, jadi waktu disimpan sebagai integer
// milidetik epoch (mode: "timestamp_ms") dan dipetakan ke Date oleh Drizzle.
const nowMs = sql`(unixepoch() * 1000)`;

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  // JSON disimpan sebagai TEXT (mode: "json" melakukan encode/decode otomatis).
  elements: text("elements", { mode: "json" }).$type<Element[]>().notNull(),
  settings: text("settings", { mode: "json" })
    .$type<ProjectSettings>()
    .notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(nowMs)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(nowMs)
    .notNull(),
}, (table) => [
  index("projects_updated_at_idx").on(table.updatedAt),
]);

export type ProjectRow = typeof projects.$inferSelect;
