import { desc } from "drizzle-orm";
import App from "@/components/App";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensure";
import { projects } from "@/db/schema";
import type { BuildingType, ProjectSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page() {
  let list: ProjectSummary[] = [];
  try {
    await ensureSchema();
    const rows = await db
      .select({
        id: projects.id,
        name: projects.name,
        type: projects.type,
        elements: projects.elements,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .orderBy(desc(projects.updatedAt));
    list = rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type as BuildingType,
      elementCount: Array.isArray(r.elements) ? r.elements.length : 0,
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch (e) {
    console.error("Gagal memuat daftar proyek:", e);
  }
  return <App initialProjects={list} />;
}
