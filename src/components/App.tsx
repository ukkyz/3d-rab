"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Icon } from "./ui";
import { StatusBar, Toolbar, TopBar, ViewControls, type SaveStatus } from "./Chrome";
import CostPanel from "./CostPanel";
import { ProjectModal, ThemePanel, WalkHud } from "./Panels";
import PropertiesPanel from "./PropertiesPanel";
import Viewport from "./Viewport";
import { computeCost } from "@/lib/cost";
import {
  DEFAULT_THEME,
  TOOLS,
  defaultCost,
  defaultToolDefaults,
  themeVars,
  type ToolDefaults,
} from "@/lib/defaults";
import { uid } from "@/lib/format";
import type {
  BuildingType,
  CostSettings,
  Element,
  ProjectData,
  ProjectSummary,
  ThemeSettings,
  ToolId,
  Vec2,
} from "@/lib/types";
import type { Editor } from "@/scene/editor";

export default function App({ initialProjects }: { initialProjects: ProjectSummary[] }) {
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [project, setProject] = useState<{ id: number; name: string; type: BuildingType } | null>(null);
  const [elements, setElements] = useState<Element[]>([]);
  const [cost, setCost] = useState<CostSettings>(() => defaultCost());
  const [theme, setTheme] = useState<ThemeSettings>(DEFAULT_THEME);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<ToolId>("select");
  const [defaults, setDefaults] = useState<ToolDefaults>(() => defaultToolDefaults());
  const [level, setLevel] = useState(1);
  const [cutaway, setCutaway] = useState(false);
  const [gridStep, setGridStep] = useState(0.25);
  const [mode, setMode] = useState<"edit" | "walk">("edit");
  const [person, setPerson] = useState<1 | 3>(1);
  const [collide, setCollide] = useState(true);
  const [costOpen, setCostOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Buka lembar properti (bottom sheet) di layar kecil. */
  const [sheetOpen, setSheetOpen] = useState(false);
  /** Benar saat lebar layar < md (768px): panel properti menjadi sheet,
   *  bilah alat menjadi bilah bawah. */
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const [cursor, setCursor] = useState<Vec2 | null>(null);
  const [status, setStatus] = useState<SaveStatus>("loading");
  const [toast, setToast] = useState<string | null>(null);
  const [hist, setHist] = useState({ u: 0, r: 0 });

  const editorRef = useRef<Editor | null>(null);
  const elsRef = useRef<Element[]>([]);
  const past = useRef<Element[][]>([]);
  const future = useRef<Element[][]>([]);
  const bootRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef<(() => Promise<void>) | null>(null);
  const dirtyRef = useRef(false);
  /** Simpan perubahan yang belum tersimpan sebelum berpindah proyek. */
  const flush = useCallback(async () => {
    if (dirtyRef.current && saveRef.current) await saveRef.current();
  }, []);
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setStatus("dirty");
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const applyProject = useCallback((p: ProjectData) => {
    setProject({ id: p.id, name: p.name, type: p.type });
    elsRef.current = p.elements;
    setElements(p.elements);
    setCost(p.settings?.cost ?? defaultCost());
    setTheme(p.settings?.theme ?? DEFAULT_THEME);
    past.current = [];
    future.current = [];
    setHist({ u: past.current.length, r: future.current.length });
    setSelectedId(null);
    setTool("select");
    setLevel(1);
    setCutaway(false);
    setMode("edit");
    setSheetOpen(false);
    setStatus("saved");
    try {
      localStorage.setItem("rancang3d.theme", JSON.stringify(p.settings?.theme ?? DEFAULT_THEME));
    } catch {
      /* abaikan */
    }
    setTimeout(() => editorRef.current?.frameAll(), 80);
  }, []);

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/projects");
    if (!res.ok) return;
    const data = await res.json();
    setProjects(data.projects ?? []);
  }, []);

  const openProject = useCallback(
    async (id: number) => {
      await flush();
      setBusy(true);
      try {
        const res = await fetch(`/api/projects/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Gagal memuat proyek");
        applyProject(data.project);
        setProjectOpen(false);
      } catch (e) {
        showToast(e instanceof Error ? e.message : "Gagal memuat proyek");
      } finally {
        setBusy(false);
      }
    },
    [applyProject, showToast, flush],
  );

  const createProject = useCallback(
    async (type: BuildingType, name: string, extra?: Partial<ProjectData>) => {
      await flush();
      setBusy(true);
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, name, ...extra }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Gagal membuat proyek");
        applyProject(data.project);
        setProjectOpen(false);
        await refreshList();
      } catch (e) {
        showToast(e instanceof Error ? e.message : "Gagal membuat proyek");
      } finally {
        setBusy(false);
      }
    },
    [applyProject, refreshList, showToast, flush],
  );

  const deleteProject = useCallback(
    async (id: number) => {
      setBusy(true);
      try {
        await fetch(`/api/projects/${id}`, { method: "DELETE" });
        const res = await fetch("/api/projects");
        const data = await res.json();
        const list: ProjectSummary[] = data.projects ?? [];
        setProjects(list);
        if (project?.id === id) {
          if (list.length) await openProject(list[0].id);
          else await createProject("rumah", "");
        }
      } finally {
        setBusy(false);
      }
    },
    [project, openProject, createProject],
  );

  const importProject = useCallback(
    async (file: File) => {
      try {
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data.elements)) throw new Error("Berkas tidak berisi daftar elemen");
        await createProject(data.type ?? "rumah", data.name ?? file.name.replace(/\.json$/i, ""), {
          elements: data.elements,
          settings: data.settings,
        });
      } catch (e) {
        showToast(e instanceof Error ? e.message : "Berkas tidak valid");
      }
    },
    [createProject, showToast],
  );

  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    (async () => {
      try {
        if (initialProjects.length > 0) await openProject(initialProjects[0].id);
        else await createProject("rumah", "");
      } catch {
        setStatus("error");
      }
    })();
  }, [initialProjects, openProject, createProject]);

  // ---------- Penyimpanan otomatis ----------

  const saveNow = useCallback(async () => {
    if (!project) return;
    setStatus("saving");
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: project.name,
          type: project.type,
          elements: elsRef.current,
          settings: { cost, theme },
        }),
      });
      if (!res.ok) throw new Error();
      dirtyRef.current = false;
      setStatus("saved");
    } catch {
      setStatus("error");
      showToast("Gagal menyimpan proyek");
    }
  }, [project, cost, theme, showToast]);

  useEffect(() => {
    saveRef.current = saveNow;
  }, [saveNow]);

  useEffect(() => {
    if (status !== "dirty") return;
    const t = setTimeout(() => void saveNow(), 900);
    return () => clearTimeout(t);
  }, [status, elements, cost, theme, project, saveNow]);

  // ---------- Riwayat & operasi elemen ----------

  const commit = useCallback((next: Element[], base?: Element[]) => {
    const prev = base ?? elsRef.current;
    if (prev !== next) {
      past.current.push(prev);
      if (past.current.length > 100) past.current.shift();
      future.current = [];
    }
    elsRef.current = next;
    setElements(next);
    markDirty();
    setHist({ u: past.current.length, r: future.current.length });
  }, [markDirty]);

  const preview = useCallback((next: Element[]) => {
    elsRef.current = next;
    setElements(next);
    markDirty();
  }, [markDirty]);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(elsRef.current);
    elsRef.current = prev;
    setElements(prev);
    setSelectedId(null);
    markDirty();
    setHist({ u: past.current.length, r: future.current.length });
  }, [markDirty]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(elsRef.current);
    elsRef.current = next;
    setElements(next);
    setSelectedId(null);
    markDirty();
    setHist({ u: past.current.length, r: future.current.length });
  }, [markDirty]);

  const updateEl = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      commit(
        elsRef.current.map((e) => (e.id === id ? ({ ...e, ...patch } as Element) : e)),
      );
    },
    [commit],
  );

  const deleteEl = useCallback(
    (id: string) => {
      commit(
        elsRef.current.filter(
          (e) => e.id !== id && !((e.type === "door" || e.type === "window") && e.wallId === id),
        ),
      );
      setSelectedId(null);
    },
    [commit],
  );

  const duplicateEl = useCallback(
    (id: string) => {
      const el = elsRef.current.find((e) => e.id === id);
      if (!el || el.type === "door" || el.type === "window") return;
      const copy = structuredClone(el);
      copy.id = uid(el.type);
      if (copy.type === "wall" || copy.type === "duct") {
        copy.a.x += 0.5;
        copy.a.z += 0.5;
        copy.b.x += 0.5;
        copy.b.z += 0.5;
      } else {
        copy.x += 0.5;
        copy.z += 0.5;
      }
      commit([...elsRef.current, copy]);
      setSelectedId(copy.id);
    },
    [commit],
  );

  const rotateEl = useCallback(
    (id: string) => {
      const el = elsRef.current.find((e) => e.id === id);
      if (!el || !("rotation" in el)) return;
      updateEl(id, { rotation: (el.rotation + 90) % 360 });
    },
    [updateEl],
  );

  // ---------- Pintasan papan ketik ----------

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode !== "edit") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod && k === "d") {
        e.preventDefault();
        if (selectedId) duplicateEl(selectedId);
      } else if (mod && k === "s") {
        e.preventDefault();
        void saveNow();
      } else if (e.key === "Escape") {
        if (!editorRef.current?.cancelDraft()) {
          if (sheetOpen) {
            setSheetOpen(false);
            return;
          }
          if (tool !== "select") setTool("select");
          else setSelectedId(null);
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedId) {
          e.preventDefault();
          deleteEl(selectedId);
        }
      } else if (k === "r" && selectedId) {
        rotateEl(selectedId);
      } else if (k === "f") {
        editorRef.current?.focusSelection();
      } else if (e.key === "1") {
        setLevel(1);
      } else if (e.key === "2") {
        setLevel(2);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, tool, selectedId, sheetOpen, undo, redo, duplicateEl, deleteEl, rotateEl, saveNow]);

  // ---------- Turunan ----------

  const vars = useMemo(() => themeVars(theme.accent, theme.dark), [theme]);
  const result = useMemo(() => computeCost(elements, cost), [elements, cost]);
  const selected = useMemo(
    () => elements.find((e) => e.id === selectedId) ?? null,
    [elements, selectedId],
  );
  const toolInfo = TOOLS.find((t) => t.id === tool);
  const walk = mode === "walk";

  /** Elemen panel properti yang bisa ditampilkan di dua tempat:
   *  bilah kanan (md+) dan lembar bawah (ponsel). */
  const panelEl = (
    <PropertiesPanel
      selected={selected}
      elements={elements}
      tool={tool}
      defaults={defaults}
      onDefaults={(patch) => setDefaults((d) => ({ ...d, ...patch }))}
      onResetDefaults={() => setDefaults(defaultToolDefaults())}
      onUpdate={updateEl}
      onDelete={deleteEl}
      onDuplicate={duplicateEl}
      onRotate={rotateEl}
      onFocus={() => editorRef.current?.focusSelection()}
      result={result}
      project={project}
      onOpenCost={() => {
        setCostOpen(true);
        setThemeOpen(false);
      }}
    />
  );

  const changeTheme = (next: ThemeSettings) => {
    setTheme(next);
    markDirty();
    try {
      localStorage.setItem("rancang3d.theme", JSON.stringify(next));
    } catch {
      /* abaikan */
    }
  };

  return (
    <div
      style={vars as React.CSSProperties}
      className="flex h-screen h-dvh w-full flex-col overflow-hidden bg-canvas text-ink"
    >
      {!walk && (
        <TopBar
          name={project?.name ?? ""}
          type={project?.type ?? "rumah"}
          status={status}
          result={result}
          canUndo={hist.u > 0}
          canRedo={hist.r > 0}
          costOpen={costOpen}
          themeOpen={themeOpen}
          onName={(v) => {
            setProject((p) => (p ? { ...p, name: v } : p));
            markDirty();
          }}
          onType={(v) => {
            setProject((p) => (p ? { ...p, type: v } : p));
            markDirty();
          }}
          onUndo={undo}
          onRedo={redo}
          onCost={() => {
            setCostOpen((v) => !v);
            setThemeOpen(false);
          }}
          onTheme={() => {
            setThemeOpen((v) => !v);
            setCostOpen(false);
          }}
          onProjects={() => {
            void refreshList();
            setProjectOpen(true);
          }}
          onWalk={() => {
            setSelectedId(null);
            setSheetOpen(false);
            setCostOpen(false);
            setThemeOpen(false);
            setMode("walk");
          }}
          onSave={() => void saveNow()}
        />
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {!walk && <Toolbar tool={tool} onTool={setTool} />}

        <main className="order-2 relative min-w-0 flex-1 md:order-2">
          <Viewport
            elements={elements}
            selectedId={selectedId}
            tool={tool}
            defaults={defaults}
            level={level}
            accent={theme.accent}
            dark={theme.dark}
            cutaway={cutaway}
            gridStep={gridStep}
            mode={mode}
            person={person}
            editorRef={editorRef}
            onSelect={(id) => {
              setSelectedId(id);
              if (id && isMobile) setSheetOpen(true);
            }}
            onPreview={preview}
            onCommit={commit}
            onCursor={setCursor}
            onWalkExit={() => setMode("edit")}
            onWalkPerson={setPerson}
            onWalkCollide={setCollide}
          />

          {!walk && (
            <ViewControls
              level={level}
              cutaway={cutaway}
              onLevel={setLevel}
              onCutaway={() => setCutaway((v) => !v)}
              onView={(v) => editorRef.current?.setView(v)}
              onFrameAll={() => editorRef.current?.frameAll()}
            />
          )}
          {!walk && tool !== "select" && (
            <div className="pointer-events-none absolute left-1/2 top-14 z-10 hidden w-max max-w-[80%] -translate-x-1/2 rounded-full border border-line bg-surface/95 px-3 py-1 text-xs shadow-sm lg:block">
              <b>{toolInfo?.label}</b> · {toolInfo?.hint}
            </div>
          )}
          {!walk && themeOpen && (
            <ThemePanel theme={theme} onChange={changeTheme} onClose={() => setThemeOpen(false)} />
          )}
          {!walk && costOpen && (
            <CostPanel
              result={result}
              cost={cost}
              projectName={project?.name ?? "proyek"}
              onChange={(next) => {
                setCost(next);
                markDirty();
              }}
              onClose={() => setCostOpen(false)}
            />
          )}
          {walk && (
            <WalkHud
              person={person}
              onPerson={setPerson}
              collide={collide}
              onCollide={() => setCollide(editorRef.current?.toggleCollide() ?? true)}
              onExit={() => setMode("edit")}
              onKey={(code, down) => editorRef.current?.setWalkKey(code, down)}
            />
          )}
        </main>

        {!walk && (
          <div className="hidden w-72 shrink-0 md:block md:order-3">{panelEl}</div>
        )}
      </div>

      {!walk && (
        <>
          {/* Tombol buka panel properti (lembar bawah) di ponsel. */}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Buka panel properti"
            title="Panel properti"
            className={`fixed bottom-28 right-3 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface shadow-lg transition-colors md:hidden ${selected ? "text-accent-strong" : "text-muted"}`}
          >
            <Icon name={selected ? "Pencil" : "Info"} className="h-5 w-5" />
          </button>
          {/* Lembar properti di ponsel: latar + pegangan + tombol tutup. */}
          {sheetOpen && (
            <>
              <div
                className="fixed inset-0 z-30 bg-black/40 md:hidden"
                onClick={() => setSheetOpen(false)}
              />
              <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex max-h-[85vh] max-h-[85dvh] flex-col md:hidden">
                <div className="pointer-events-auto flex items-center justify-between px-4 pb-1 pt-2">
                  <span className="mx-auto h-1 w-10 rounded-full bg-line" />
                  <button
                    type="button"
                    onClick={() => setSheetOpen(false)}
                    aria-label="Tutup panel properti"
                    className="rounded p-1 text-muted hover:bg-accent-soft hover:text-ink"
                  >
                    <Icon name="X" className="h-4 w-4" />
                  </button>
                </div>
                <div className="pointer-events-auto min-h-0 flex-1 overflow-hidden rounded-t-2xl border-x border-b border-line bg-surface shadow-2xl">
                  {panelEl}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {!walk && (
        <StatusBar
          tool={tool}
          cursor={cursor}
          gridStep={gridStep}
          count={elements.length}
          onGrid={setGridStep}
        />
      )}

      {projectOpen && (
        <ProjectModal
          projects={projects}
          currentId={project?.id ?? null}
          busy={busy}
          onOpen={(id) => void openProject(id)}
          onCreate={(type, name) => void createProject(type, name)}
          onDelete={(id) => void deleteProject(id)}
          onImport={(f) => void importProject(f)}
          onExport={() => {
            const data = {
              name: project?.name ?? "proyek",
              type: project?.type ?? "rumah",
              elements: elsRef.current,
              settings: { cost, theme },
            };
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
            a.click();
            URL.revokeObjectURL(a.href);
          }}
          onClose={() => setProjectOpen(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-xs text-surface shadow-lg">
          {toast}
        </div>
      )}
      {status === "loading" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80">
          <Loader2 className="h-8 w-8 animate-spin text-accent-strong" />
        </div>
      )}
    </div>
  );
}
