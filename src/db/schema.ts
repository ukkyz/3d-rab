import { pgTable, serial, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import type { Element, ProjectSettings } from "@/lib/types";

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  elements: jsonb("elements").$type<Element[]>().notNull(),
  settings: jsonb("settings").$type<ProjectSettings>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ProjectRow = typeof projects.$inferSelect;
