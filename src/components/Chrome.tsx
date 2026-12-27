"use client";

import { Fragment } from "react";
import { Icon } from "./ui";
import type { CostResult } from "@/lib/cost";
import { BUILDING_TYPES, TOOLS } from "@/lib/defaults";
import { idrShort, num } from "@/lib/format";
import type { BuildingType, ToolId, Vec2 } from "@/lib/types";

export type SaveStatus = "loading" | "saved" | "saving" | "dirty" | "error";

export function TopBar({
  name,
  type,
  status,
  result,
  canUndo,
  canRedo,
  costOpen,
  themeOpen,
  onName,
  onType,
  onUndo,
  onRedo,
  onCost,
  onTheme,
  onProjects,
  onWalk,
  onSave,
}: {
  name: string;
  type: BuildingType;
  status: SaveStatus;
  result: CostResult;
  canUndo: boolean;
  canRedo: boolean;
  costOpen: boolean;
  themeOpen: boolean;
  onName(v: string): void;
  onType(v: BuildingType): void;
  onUndo(): void;
  onRedo(): void;
  onCost(): void;
  onTheme(): void;
  onProjects(): void;
  onWalk(): void;
  onSave(): void;
}) {
  const statusEl =
    status === "saved" ? (
      <span className="flex items-center gap-1 text-xs text-muted">
        <Icon name="Check" className="h-3.5 w-3.5 text-accent-strong" /> Tersimpan
      </span>
    ) : status === "saving" ? (
      <span className="flex items-center gap-1 text-xs text-muted">
        <Icon name="Loader2" className="h-3.5 w-3.5 animate-spin" /> Menyimpan…
      </span>
    ) : status === "dirty" ? (
      <button onClick={onSave} className="text-xs text-muted hover:text-ink">
        Belum disimpan
      </button>
    ) : status === "error" ? (
      <button onClick={onSave} className="text-xs font-medium text-red-600 hover:underline">
        Gagal menyimpan · coba lagi
      </button>
    ) : null;

  return (
    <header className="flex w-full shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 sm:h-14 sm:flex-nowrap">
      {/* Baris 1 di ponsel: logo + nama proyek; baris 2: tombol aksi (ml-auto).
          Di sm+ kembali ke satu baris seperti semula. */}
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-onaccent shadow-sm">
          <Icon name="Building2" className="h-5 w-5" />
        </div>
        <div className="hidden sm:block">
          <div className="text-sm font-bold leading-tight">Rancang3D</div>
          <div className="text-[11px] leading-tight text-muted">Desain bangunan & biaya</div>
        </div>
        <div className="mx-1 hidden h-7 w-px bg-line sm:block" />
        <input
          value={name}
          onChange={(e) => onName(e.target.value)}
          aria-label="Nama proyek"
          className="w-full rounded-lg border border-line bg-surface2 px-2 py-1 text-sm font-medium outline-none focus:border-accent sm:w-52"
        />
        <select
          value={type}
          onChange={(e) => onType(e.target.value as BuildingType)}
          aria-label="Jenis bangunan"
          className="hidden rounded-lg border border-line bg-surface2 px-2 py-1 text-sm outline-none focus:border-accent md:block"
        >
          {BUILDING_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div className="hidden lg:block">{statusEl}</div>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Urung (Ctrl+Z)"
          className="rounded-lg border border-line p-1.5 hover:bg-accent-soft disabled:opacity-40"
        >
          <Icon name="Undo2" className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Ulangi (Ctrl+Y)"
          className="rounded-lg border border-line p-1.5 hover:bg-accent-soft disabled:opacity-40"
        >
          <Icon name="Redo2" className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onCost}
          title="Estimasi biaya"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium ${costOpen ? "border-accent bg-accent-soft" : "border-line hover:bg-accent-soft"}`}
        >
          <Icon name="Calculator" className="h-4 w-4 text-accent-strong" />
          <span className="hidden sm:inline">Biaya</span>
          <span className="rounded bg-accent px-1.5 py-0.5 text-xs font-semibold text-onaccent">
            {idrShort(result.total)}
          </span>
        </button>
        <button
          type="button"
          onClick={onTheme}
          title="Tema warna"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium ${themeOpen ? "border-accent bg-accent-soft" : "border-line hover:bg-accent-soft"}`}
        >
          <Icon name="Palette" className="h-4 w-4 text-accent-strong" />
          <span className="hidden md:inline">Tema</span>
        </button>
        <button
          type="button"
          onClick={onProjects}
          title="Buka / buat proyek"
          className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm font-medium hover:bg-accent-soft"
        >
          <Icon name="FolderOpen" className="h-4 w-4 text-accent-strong" />
          <span className="hidden md:inline">Proyek</span>
        </button>
        <button
          type="button"
          onClick={onWalk}
          title="Jelajahi bangunan"
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-onaccent shadow-sm hover:brightness-95"
        >
          <Icon name="Footprints" className="h-4 w-4" />
          <span className="hidden sm:inline">Jelajah</span>
        </button>
      </div>
    </header>
  );
}

const TOOL_GROUPS = TOOLS.reduce<{ group: string; items: typeof TOOLS }[]>((acc, t) => {
  const g = acc[acc.length - 1];
  if (g && g.group === t.group) g.items.push(t);
  else acc.push({ group: t.group, items: [t] });
  return acc;
}, []);

export function Toolbar({ tool, onTool }: { tool: ToolId; onTool(t: ToolId): void }) {
  return (
    <nav className="order-3 flex w-full shrink-0 flex-row items-center gap-1 overflow-x-auto border-t border-line bg-surface py-2 md:order-1 md:w-16 md:flex-col md:items-center md:justify-center md:overflow-y-auto md:border-t-0 md:border-r">
      {TOOL_GROUPS.flatMap((g, gi) =>
        g.items.map((t, i) => (
          <Fragment key={t.id}>
            {gi > 0 && i === 0 && (
              <div className="my-0 h-6 w-px shrink-0 bg-line md:my-0.5 md:h-px md:w-8" />
            )}
            <button
              type="button"
              title={`${t.label} — ${t.hint}`}
              onClick={() => onTool(t.id)}
              className={`flex min-w-[52px] flex-1 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-medium leading-tight transition-colors md:min-w-0 md:w-14 md:flex-none ${tool === t.id ? "bg-accent text-onaccent shadow-sm" : "text-muted hover:bg-accent-soft hover:text-ink"}`}
            >
              <Icon name={t.icon} className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          </Fragment>
        )),
      )}
    </nav>
  );
}

export function ViewControls({
  level,
  cutaway,
  onLevel,
  onCutaway,
  onView,
  onFrameAll,
}: {
  level: number;
  cutaway: boolean;
  onLevel(l: number): void;
  onCutaway(): void;
  onView(v: "iso" | "top" | "front" | "side"): void;
  onFrameAll(): void;
}) {
  const seg = "rounded-md px-2 py-1 text-xs font-medium text-muted hover:text-ink";
  const on = "rounded-md bg-accent px-2 py-1 text-xs font-medium text-onaccent";
  return (
    <div className="pointer-events-auto absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
      <div className="flex rounded-lg border border-line bg-surface/95 p-0.5 shadow-sm">
        {[1, 2].map((l) => (
          <button key={l} type="button" onClick={() => onLevel(l)} className={level === l ? on : seg}>
            Lantai {l}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onCutaway}
        title="Sembunyikan atap, plafon, dan lantai di atas agar isi ruangan terlihat"
        className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium shadow-sm ${cutaway ? "border-accent bg-accent text-onaccent" : "border-line bg-surface/95 hover:bg-accent-soft"}`}
      >
        <Icon name="Scan" className="h-3.5 w-3.5" /> Potongan
      </button>
      <div className="flex rounded-lg border border-line bg-surface/95 p-0.5 shadow-sm">
        {(
          [
            ["iso", "3D"],
            ["top", "Atas"],
            ["front", "Depan"],
            ["side", "Sisi"],
          ] as const
        ).map(([v, l]) => (
          <button key={v} type="button" onClick={() => onView(v)} className={seg}>
            {l}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onFrameAll}
        title="Tampilkan seluruh bangunan"
        className="rounded-lg border border-line bg-surface/95 p-1.5 shadow-sm hover:bg-accent-soft"
      >
        <Icon name="Maximize2" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function StatusBar({
  tool,
  cursor,
  gridStep,
  count,
  onGrid,
}: {
  tool: ToolId;
  cursor: Vec2 | null;
  gridStep: number;
  count: number;
  onGrid(g: number): void;
}) {
  const t = TOOLS.find((x) => x.id === tool);
  return (
    <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-line bg-surface px-3 text-[11px] text-muted">
      <span className="font-medium text-ink">{t?.label}</span>
      <span className="hidden truncate md:block">{t?.hint}</span>
      <span className="ml-auto whitespace-nowrap">
        {cursor ? `X ${num(cursor.x)} m · Z ${num(cursor.z)} m` : "—"}
      </span>
      <label className="flex items-center gap-1 whitespace-nowrap">
        <Icon name="Grid3x3" className="h-3 w-3" /> Snap
        <select
          value={gridStep}
          onChange={(e) => onGrid(Number(e.target.value))}
          className="rounded border border-line bg-surface2 px-1 py-0 text-[11px] outline-none"
        >
          <option value={0.1}>0,1 m</option>
          <option value={0.25}>0,25 m</option>
          <option value={0.5}>0,5 m</option>
          <option value={1}>1 m</option>
        </select>
      </label>
      <span className="hidden whitespace-nowrap sm:inline">{count} elemen</span>
    </footer>
  );
}
