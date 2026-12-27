import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { ensureSchema } from "@/db/ensure";
import { BUILDING_TYPES } from "@/lib/defaults";
import type { BuildingType, Element, ProjectSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

function serialize(r: typeof projects.$inferSelect) {
  return {
    id: r.id,
    name: r.name,
    type: r.type as BuildingType,
    elements: r.elements,
    settings: r.settings,
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await ensureSchema();
    const { id } = await params;
    const [row] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, Number(id)));
    if (!row) return NextResponse.json({ error: "Proyek tidak ditemukan" }, { status: 404 });
    return NextResponse.json({ project: serialize(row) });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Gagal memuat proyek" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await ensureSchema();
    const { id } = await params;
    const body = (await req.json()) as {
      name?: string;
      type?: string;
      elements?: Element[];
      settings?: ProjectSettings;
    };
    const patch: Partial<typeof projects.$inferInsert> = { updatedAt: new Date() };
    if (typeof body.name === "string" && body.name.trim())
      patch.name = body.name.trim().slice(0, 120);
    if (BUILDING_TYPES.some((t) => t.id === body.type))
      patch.type = body.type as BuildingType;
    if (Array.isArray(body.elements)) patch.elements = body.elements;
    if (body.settings && body.settings.cost && body.settings.theme)
      patch.settings = body.settings;
    const [row] = await db
      .update(projects)
      .set(patch)
      .where(eq(projects.id, Number(id)))
      .returning();
    if (!row) return NextResponse.json({ error: "Proyek tidak ditemukan" }, { status: 404 });
    return NextResponse.json({ project: serialize(row) });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Gagal menyimpan proyek" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await ensureSchema();
    const { id } = await params;
    await db.delete(projects).where(eq(projects.id, Number(id)));
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Gagal menghapus proyek" },
      { status: 500 },
    );
  }
}
