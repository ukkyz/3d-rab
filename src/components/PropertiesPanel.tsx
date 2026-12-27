"use client";

import { Btn, Icon, NumField } from "./ui";
import { roofAreas, slabArea, wallLength, type CostResult } from "@/lib/cost";
import {
  BUILDING_TYPES,
  DOOR_SIZE,
  FINISH_COLOR,
  FIELDS,
  PROP_COLOR,
  TOOLS,
  TOOL_FIELDS,
  TYPE_LABEL,
  WINDOW_SIZE,
  elLabel,
  type FieldDef,
  type ToolDefaults,
} from "@/lib/defaults";
import { idr, idrShort, num, round2 } from "@/lib/format";
import type {
  BuildingType,
  DoorKind,
  Element,
  PropKind,
  SlabFinish,
  ToolId,
  WindowStyle,
} from "@/lib/types";

interface Props {
  selected: Element | null;
  elements: Element[];
  tool: ToolId;
  defaults: ToolDefaults;
  onDefaults(patch: Partial<ToolDefaults>): void;
  onResetDefaults(): void;
  onUpdate(id: string, patch: Record<string, unknown>): void;
  onDelete(id: string): void;
  onDuplicate(id: string): void;
  onRotate(id: string): void;
  onFocus(): void;
  result: CostResult;
  project: { name: string; type: BuildingType } | null;
  onOpenCost(): void;
}

function Field({
  f,
  value,
  onChange,
}: {
  f: FieldDef;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const cls =
    "w-full rounded-lg border border-line bg-surface px-2 py-1 text-sm outline-none focus:border-accent";
  return (
    <label className="grid grid-cols-[1fr_124px] items-center gap-2 text-xs">
      <span className="text-muted">{f.label}</span>
      {f.kind === "number" && (
        <NumField
          value={Number(value) || 0}
          onChange={onChange}
          step={f.step}
          min={f.min}
          max={f.max}
        />
      )}
      {f.kind === "select" && (
        <select value={String(value)} onChange={(e) => onChange(e.target.value)} className={cls}>
          {f.options?.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
      {f.kind === "color" && (
        <input
          type="color"
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-full cursor-pointer rounded-lg border border-line bg-surface p-0.5"
        />
      )}
      {f.kind === "toggle" && (
        <input
          type="checkbox"
          checked={!!value}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 justify-self-end accent-[var(--c-accent)]"
        />
      )}
      {f.kind === "text" && (
        <input
          type="text"
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={cls}
        />
      )}
    </label>
  );
}

function info(el: Element, elements: Element[]): string[] {
  switch (el.type) {
    case "wall":
      return [`Panjang ${num(wallLength(el))} m`, `Luas ${num(wallLength(el) * el.height)} m²`];
    case "door":
    case "window": {
      const w = elements.find((e) => e.id === el.wallId);
      return w && w.type === "wall"
        ? [`Posisi ${num(el.t * wallLength(w))} m dari awal dinding`]
        : ["Dinding induk tidak ditemukan"];
    }
    case "slab":
      return [`Luas ${num(slabArea(el))} m²`];
    case "roof":
      return [
        `Luas bidang ${num(roofAreas(el).surface)} m²`,
        `Luas tampak ${num(roofAreas(el).plan)} m²`,
      ];
    case "ceiling":
      return [`Luas ${num(slabArea(el))} m²`];
    case "duct":
      return [`Panjang ${num(Math.hypot(el.b.x - el.a.x, el.b.z - el.a.z))} m`];
    case "parking":
      return [`Luas ${num(el.w * el.d)} m²`, `${el.rows * el.cols} slot parkir`];
    case "column":
      return [`Volume ${num(el.size * el.size * el.height)} m³`];
    case "footing":
      return [`Volume ${num(el.size * el.size * el.depth)} m³`];
    case "stairs":
      return [`${Math.max(2, Math.round(el.rise / 0.19))} anak tangga`];
    default:
      return [];
  }
}

export default function PropertiesPanel(p: Props) {
  const { selected, elements, tool, defaults } = p;
  const toolInfo = TOOLS.find((t) => t.id === tool);
  const counts = new Map<string, number>();
  for (const e of elements) counts.set(TYPE_LABEL[e.type], (counts.get(TYPE_LABEL[e.type]) ?? 0) + 1);
  const typeName = BUILDING_TYPES.find((t) => t.id === p.project?.type)?.name ?? "—";

  const change = (key: string, v: unknown) => {
    const el = selected;
    if (!el) return;
    const patch: Record<string, unknown> = {};
    if (key === "holeOn" && (el.type === "slab" || el.type === "ceiling")) {
      patch.hole = v
        ? {
            x: round2(el.w * 0.3),
            z: round2(el.d * 0.3),
            w: round2(el.w * 0.4),
            d: round2(el.d * 0.4),
          }
        : null;
    } else if (key.startsWith("hole") && (el.type === "slab" || el.type === "ceiling") && el.hole) {
      const k = key.slice(4).toLowerCase() as "x" | "z" | "w" | "d";
      patch.hole = { ...el.hole, [k]: Number(v) };
    } else {
      const cur = (el as unknown as Record<string, unknown>)[key];
      patch[key] = typeof cur === "number" ? Number(v) : v;
      if (el.type === "door" && key === "kind") {
        const s = DOOR_SIZE[v as DoorKind];
        patch.width = s.w;
        patch.height = s.h;
      }
      if (el.type === "window" && key === "style") {
        const s = WINDOW_SIZE[v as WindowStyle];
        patch.width = s.w;
        patch.height = s.h;
        patch.sill = s.sill;
      }
      if (el.type === "slab" && key === "finish") patch.color = FINISH_COLOR[v as SlabFinish];
      if (el.type === "prop" && key === "kind") patch.color = PROP_COLOR[v as PropKind];
    }
    p.onUpdate(el.id, patch);
  };

  const changeDefault = (key: string, v: unknown) => {
    const patch: Record<string, unknown> = { [key]: v };
    if (key === "doorKind") {
      const s = DOOR_SIZE[v as DoorKind];
      patch.doorWidth = s.w;
      patch.doorHeight = s.h;
    }
    if (key === "windowStyle") {
      const s = WINDOW_SIZE[v as WindowStyle];
      patch.windowWidth = s.w;
      patch.windowHeight = s.h;
      patch.windowSill = s.sill;
    }
    if (key === "slabFinish") patch.slabColor = FINISH_COLOR[v as SlabFinish];
    p.onDefaults(patch as Partial<ToolDefaults>);
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-l-0 border-line bg-surface md:w-72 md:border-l">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        <Icon name={selected ? "Pencil" : tool !== "select" ? toolInfo?.icon ?? "Box" : "Info"} className="h-4 w-4 text-accent-strong" />
        <h2 className="text-sm font-semibold">
          {selected ? elLabel(selected) : tool !== "select" ? `Opsi: ${toolInfo?.label}` : "Ringkasan proyek"}
        </h2>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {selected ? (
          <>
            <div className="rounded-lg bg-surface2 px-2.5 py-2 text-xs text-muted">
              <div className="font-medium text-ink">{TYPE_LABEL[selected.type]}</div>
              {info(selected, elements).map((t) => (
                <div key={t}>{t}</div>
              ))}
            </div>
            <div className="space-y-2">
              <Field
                f={{ key: "label", label: "Nama", kind: "text" }}
                value={selected.label ?? ""}
                onChange={(v) => change("label", v)}
              />
              {FIELDS[selected.type]
                .filter((f) => !f.show || f.show(selected as unknown as Record<string, unknown>))
                .map((f) => {
                  let value: unknown;
                  if (f.key === "holeOn") value = "hole" in selected && !!selected.hole;
                  else if (f.key.startsWith("hole") && "hole" in selected)
                    value = selected.hole?.[f.key.slice(4).toLowerCase() as "x" | "z" | "w" | "d"] ?? 0;
                  else value = (selected as unknown as Record<string, unknown>)[f.key];
                  return <Field key={f.key} f={f} value={value} onChange={(v) => change(f.key, v)} />;
                })}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Btn size="sm" onClick={() => p.onDuplicate(selected.id)} title="Duplikat (Ctrl+D)">
                <Icon name="Copy" className="h-3.5 w-3.5" /> Duplikat
              </Btn>
              {"rotation" in selected && (
                <Btn size="sm" onClick={() => p.onRotate(selected.id)} title="Putar 90° (R)">
                  <Icon name="RotateCw" className="h-3.5 w-3.5" /> Putar
                </Btn>
              )}
              <Btn size="sm" onClick={p.onFocus} title="Fokus kamera (F)">
                <Icon name="Maximize2" className="h-3.5 w-3.5" /> Fokus
              </Btn>
              <Btn size="sm" onClick={() => p.onDelete(selected.id)} title="Hapus (Del)" className="text-red-600">
                <Icon name="Trash2" className="h-3.5 w-3.5" /> Hapus
              </Btn>
            </div>
          </>
        ) : tool !== "select" ? (
          <>
            <p className="rounded-lg bg-surface2 px-2.5 py-2 text-xs leading-relaxed text-muted">
              {toolInfo?.hint}
            </p>
            <div className="space-y-2">
              {(TOOL_FIELDS[tool] ?? []).map((f) => (
                <Field
                  key={f.key}
                  f={f}
                  value={(defaults as unknown as Record<string, unknown>)[f.key]}
                  onChange={(v) => changeDefault(f.key, v)}
                />
              ))}
            </div>
            <Btn size="sm" onClick={p.onResetDefaults}>
              Kembalikan bawaan
            </Btn>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-line bg-surface2 p-3">
              <div className="text-xs text-muted">Estimasi biaya</div>
              <div className="mt-0.5 text-lg font-bold">{idr(p.result.total)}</div>
              <div className="mt-1 text-xs text-muted">
                Luas terbangun {num(p.result.builtArea)} m²
                {p.result.parkingArea > 0 && ` · parkir ${num(p.result.parkingArea)} m²`}
                {p.result.builtArea + p.result.parkingArea > 0 &&
                  ` · ${idrShort(p.result.total / (p.result.builtArea + p.result.parkingArea))}/m²`}
              </div>
              <Btn size="sm" primary onClick={p.onOpenCost} className="mt-2 w-full">
                <Icon name="Calculator" className="h-3.5 w-3.5" /> Rincian biaya
              </Btn>
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-muted">Proyek</div>
              <div className="text-sm font-medium">{p.project?.name ?? "—"}</div>
              <div className="text-xs text-muted">
                Jenis: {typeName} · {elements.length} elemen
              </div>
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-muted">Isi gambar</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                {[...counts.entries()].map(([k, v]) => (
                  <div key={k} className="flex justify-between rounded bg-surface2 px-2 py-1">
                    <span className="text-muted">{k}</span>
                    <span className="font-medium">{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-muted">Pintasan</div>
              <ul className="space-y-1 text-xs text-muted">
                <li>Klik elemen: pilih · geser: memindahkan</li>
                <li>Tarik bola di ujung dinding: ubah bentuk</li>
                <li>Ctrl+Z / Ctrl+Y: urung / ulangi</li>
                <li>Del: hapus · Ctrl+D: duplikat · R: putar</li>
                <li>F: fokus · 1 / 2: pindah lantai</li>
                <li>Klik kanan + geser: menggeser tampilan</li>
              </ul>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
