import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { projects, type ProjectRow } from "@/db/schema";
import { ensureSchema } from "@/db/ensure";
import { buildTemplate } from "@/lib/templates";
import { BUILDING_TYPES, DEFAULT_THEME, defaultCost } from "@/lib/defaults";
import type { BuildingType, Element, ProjectSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export function serializeProject(r: ProjectRow) {
  return {
    id: r.id,
    name: r.name,
    type: r.type as BuildingType,
    elements: r.elements,
    settings: r.settings,
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function GET() {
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
    return NextResponse.json({
      projects: rows.map((r) => ({
        id: r.id,
        name: r.name,
        type: r.type as BuildingType,
        elementCount: Array.isArray(r.elements) ? r.elements.length : 0,
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Gagal memuat proyek" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSchema();
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      type?: string;
      elements?: Element[];
      settings?: ProjectSettings;
    };
    const type: BuildingType = BUILDING_TYPES.some((t) => t.id === body.type)
      ? (body.type as BuildingType)
      : "rumah";
    const fallback = BUILDING_TYPES.find((t) => t.id === type)!.templateName;
    const name = (body.name?.trim() || fallback).slice(0, 120);
    const elements = Array.isArray(body.elements) ? body.elements : buildTemplate(type);
    const settings: ProjectSettings =
      body.settings && body.settings.cost && body.settings.theme
        ? body.settings
        : { cost: defaultCost(), theme: { ...DEFAULT_THEME } };
    const [row] = await db
      .insert(projects)
      .values({ name, type, elements, settings })
      .returning();
    return NextResponse.json({ project: serializeProject(row) }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Gagal membuat proyek" },
      { status: 500 },
    );
  }
}
