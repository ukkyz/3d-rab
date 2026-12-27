"use client";

import { useState } from "react";
import { Btn, Icon } from "./ui";
import { BUILDING_TYPES, THEMES } from "@/lib/defaults";
import type { BuildingType, ProjectSummary, ThemeSettings } from "@/lib/types";

export function ThemePanel({
  theme,
  onChange,
  onClose,
}: {
  theme: ThemeSettings;
  onChange(t: ThemeSettings): void;
  onClose(): void;
}) {
  return (
    <div className="absolute right-3 top-3 z-30 w-72 rounded-xl border border-line bg-surface p-3 shadow-xl">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Tema warna</h3>
        <button
          type="button"
          onClick={onClose}
          title="Tutup"
          aria-label="Tutup"
          className="rounded p-1 hover:bg-accent-soft"
        >
          <Icon name="X" className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange({ ...theme, accent: t.accent })}
            className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] ${theme.accent.toLowerCase() === t.accent ? "border-accent bg-accent-soft" : "border-line hover:bg-surface2"}`}
          >
            <span className="h-6 w-6 rounded-full shadow-inner" style={{ background: t.accent }} />
            {t.name}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center justify-between text-xs">
        <span className="text-muted">Warna sendiri</span>
        <input
          type="color"
          value={theme.accent}
          onChange={(e) => onChange({ ...theme, accent: e.target.value })}
          className="h-7 w-16 cursor-pointer rounded border border-line bg-surface p-0.5"
        />
      </label>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="text-muted">Mode tampilan</span>
        <div className="flex rounded-lg border border-line p-0.5">
          <button
            type="button"
            onClick={() => onChange({ ...theme, dark: false })}
            className={`flex items-center gap-1 rounded px-2 py-1 ${!theme.dark ? "bg-accent text-onaccent" : "text-muted"}`}
          >
            <Icon name="Sun" className="h-3.5 w-3.5" /> Terang
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...theme, dark: true })}
            className={`flex items-center gap-1 rounded px-2 py-1 ${theme.dark ? "bg-accent text-onaccent" : "text-muted"}`}
          >
            <Icon name="Moon" className="h-3.5 w-3.5" /> Gelap
          </button>
        </div>
      </div>
    </div>
  );
}

const TYPE_ICON: Record<BuildingType, string> = {
  rumah: "Home",
  parkir: "ParkingSquare",
  kantor: "Building2",
  mal: "Store",
  pabrik: "Factory",
};

export function ProjectModal({
  projects,
  currentId,
  busy,
  onOpen,
  onCreate,
  onDelete,
  onImport,
  onExport,
  onClose,
}: {
  projects: ProjectSummary[];
  currentId: number | null;
  busy: boolean;
  onOpen(id: number): void;
  onCreate(type: BuildingType, name: string): void;
  onDelete(id: number): void;
  onImport(file: File): void;
  onExport(): void;
  onClose(): void;
}) {
  const [name, setName] = useState("");
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Proyek</h2>
            <p className="text-xs text-muted">
              Setiap proyek tersimpan otomatis di database lengkap dengan gambar dan harga.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Tutup"
            aria-label="Tutup"
            className="rounded p-1 hover:bg-accent-soft"
          >
            <Icon name="X" className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
          Buat proyek baru dari template
        </h3>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama proyek (opsional)"
          className="mb-2 w-full rounded-lg border border-line bg-surface2 px-2.5 py-1.5 text-sm outline-none focus:border-accent"
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {BUILDING_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={busy}
              onClick={() => onCreate(t.id, name)}
              className="flex flex-col items-start gap-1 rounded-xl border border-line bg-surface2 p-3 text-left transition-colors hover:border-accent hover:bg-accent-soft disabled:opacity-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-onaccent">
                <Icon name={TYPE_ICON[t.id]} className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold">{t.name}</span>
              <span className="text-[11px] leading-snug text-muted">{t.desc}</span>
            </button>
          ))}
        </div>

        <h3 className="mb-1.5 mt-5 text-xs font-semibold uppercase tracking-wide text-muted">
          Proyek tersimpan ({projects.length})
        </h3>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {projects.length === 0 && (
            <div className="p-4 text-center text-xs text-muted">Belum ada proyek.</div>
          )}
          {projects.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-3 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
                <Icon name={TYPE_ICON[p.type] ?? "Box"} className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {p.name}
                  {p.id === currentId && (
                    <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-onaccent">
                      sedang dibuka
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] text-muted">
                  {BUILDING_TYPES.find((t) => t.id === p.type)?.name ?? p.type} · {p.elementCount}{" "}
                  elemen ·{" "}
                  {new Date(p.updatedAt).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </div>
              </div>
              <Btn size="sm" onClick={() => onOpen(p.id)} disabled={busy}>
                Buka
              </Btn>
              <Btn
                size="sm"
                onClick={() => onDelete(p.id)}
                disabled={busy}
                title="Hapus proyek"
                className="text-red-600"
              >
                <Icon name="Trash2" className="h-3.5 w-3.5" />
              </Btn>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-accent-soft">
              <Icon name="Upload" className="h-4 w-4 text-accent-strong" /> Impor JSON
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImport(f);
                  e.currentTarget.value = "";
                }}
              />
            </label>
            <Btn onClick={onExport} title="Unduh proyek yang sedang dibuka sebagai berkas JSON">
              <Icon name="Download" className="h-4 w-4 text-accent-strong" /> Ekspor JSON
            </Btn>
          </div>
          <Btn onClick={onClose}>Tutup</Btn>
        </div>
      </div>
    </div>
  );
}

export function WalkHud({
  person,
  collide,
  onPerson,
  onCollide,
  onExit,
  onKey,
}: {
  person: 1 | 3;
  collide: boolean;
  onPerson(p: 1 | 3): void;
  onCollide(): void;
  onExit(): void;
  onKey(code: string, down: boolean): void;
}) {
  const key = (code: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onKey(code, true);
    },
    onPointerUp: () => onKey(code, false),
    onPointerLeave: () => onKey(code, false),
    onPointerCancel: () => onKey(code, false),
  });
  const pad = "flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface/90 shadow active:bg-accent";
  const seg = "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium";
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {person === 1 && (
        <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/50 bg-white/80" />
      )}
      <div className="pointer-events-auto absolute left-3 top-3 rounded-xl border border-line bg-surface/90 px-3 py-2 text-xs shadow">
        <div className="font-semibold">Mode jelajah</div>
        <div className="text-muted">Klik area 3D untuk mengunci kursor · Esc untuk melepas</div>
      </div>
      <div className="pointer-events-auto absolute bottom-4 left-1/2 flex w-[calc(100%-24px)] max-w-5xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-line bg-surface/90 p-2 shadow-lg">
        <div className="flex rounded-lg bg-surface2 p-0.5">
          <button
            type="button"
            onClick={() => onPerson(1)}
            className={`${seg} ${person === 1 ? "bg-accent text-onaccent" : "text-muted"}`}
          >
            <Icon name="User" className="h-3.5 w-3.5" /> Orang ke-1
          </button>
          <button
            type="button"
            onClick={() => onPerson(3)}
            className={`${seg} ${person === 3 ? "bg-accent text-onaccent" : "text-muted"}`}
          >
            <Icon name="Footprints" className="h-3.5 w-3.5" /> Orang ke-3
          </button>
        </div>
        <button
          type="button"
          onClick={onCollide}
          title="Matikan tabrakan agar bisa menembus dinding (C)"
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${collide ? "border-line text-muted hover:bg-accent-soft" : "border-accent bg-accent text-onaccent"}`}
        >
          {collide ? "Tabrakan: aktif" : "Tembus dinding"}
        </button>
        <span className="hidden text-xs text-muted xl:inline">
          WASD: jalan · Shift: lari · Spasi: lompat · V: ganti tampilan
        </span>
        <Btn primary onClick={onExit}>
          <Icon name="X" className="h-4 w-4" /> Keluar
        </Btn>
      </div>
      <div className="pointer-events-auto absolute bottom-28 left-4 grid grid-cols-3 gap-1 md:hidden">
        <span />
        <button type="button" className={pad} {...key("KeyW")}>
          <Icon name="ArrowUp" className="h-5 w-5" />
        </button>
        <span />
        <button type="button" className={pad} {...key("KeyA")}>
          <Icon name="ArrowLeft" className="h-5 w-5" />
        </button>
        <button type="button" className={pad} {...key("KeyS")}>
          <Icon name="ArrowDown" className="h-5 w-5" />
        </button>
        <button type="button" className={pad} {...key("KeyD")}>
          <Icon name="ArrowRight" className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
