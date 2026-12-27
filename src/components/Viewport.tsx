"use client";

import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import type { ToolDefaults } from "@/lib/defaults";
import type { Element, ToolId, Vec2 } from "@/lib/types";
import { Editor } from "@/scene/editor";

interface Props {
  elements: Element[];
  selectedId: string | null;
  tool: ToolId;
  defaults: ToolDefaults;
  level: number;
  accent: string;
  dark: boolean;
  cutaway: boolean;
  gridStep: number;
  mode: "edit" | "walk";
  person: 1 | 3;
  editorRef: MutableRefObject<Editor | null>;
  onSelect(id: string | null): void;
  onPreview(els: Element[]): void;
  onCommit(els: Element[], base?: Element[]): void;
  onCursor(p: Vec2 | null): void;
  onWalkExit(): void;
  onWalkPerson(p: 1 | 3): void;
  onWalkCollide?(v: boolean): void;
}

export default function Viewport(props: Props) {
  const { editorRef } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const cbRef = useRef(props);
  useEffect(() => {
    cbRef.current = props;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const label = labelRef.current;
    if (!canvas || !label) return;
    const ed = new Editor(
      canvas,
      label,
      {
        onSelect: (id) => cbRef.current.onSelect(id),
        onPreview: (els) => cbRef.current.onPreview(els),
        onCommit: (els, base) => cbRef.current.onCommit(els, base),
        onCursor: (p) => cbRef.current.onCursor(p),
        onWalkExit: () => cbRef.current.onWalkExit(),
        onWalkPerson: (p) => cbRef.current.onWalkPerson(p),
        onWalkCollide: (v) => cbRef.current.onWalkCollide?.(v),
      },
      cbRef.current.defaults,
    );
    editorRef.current = ed;
    return () => {
      ed.dispose();
      editorRef.current = null;
    };
  }, [editorRef]);

  useEffect(() => {
    editorRef.current?.setElements(props.elements);
  }, [props.elements, editorRef]);
  useEffect(() => {
    editorRef.current?.setSelected(props.selectedId);
  }, [props.selectedId, editorRef]);
  useEffect(() => {
    editorRef.current?.setTool(props.tool);
  }, [props.tool, editorRef]);
  useEffect(() => {
    editorRef.current?.setDefaults(props.defaults);
  }, [props.defaults, editorRef]);
  useEffect(() => {
    editorRef.current?.setLevel(props.level);
  }, [props.level, editorRef]);
  useEffect(() => {
    editorRef.current?.setTheme(props.accent, props.dark);
  }, [props.accent, props.dark, editorRef]);
  useEffect(() => {
    editorRef.current?.setCutaway(props.cutaway);
  }, [props.cutaway, editorRef]);
  useEffect(() => {
    editorRef.current?.setGridStep(props.gridStep);
  }, [props.gridStep, editorRef]);
  useEffect(() => {
    editorRef.current?.setMode(props.mode);
  }, [props.mode, editorRef]);
  useEffect(() => {
    editorRef.current?.setPerson(props.person);
  }, [props.person, editorRef]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full touch-none outline-none" />
      <div
        ref={labelRef}
        style={{ display: "none" }}
        className="pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-md bg-ink px-2 py-0.5 text-xs font-medium text-surface shadow"
      />
    </div>
  );
}
