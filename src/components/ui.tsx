"use client";

import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AppWindow,
  Armchair,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Box,
  BrickWall,
  Building2,
  Calculator,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Compass,
  Copy,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Factory,
  FlipHorizontal,
  FolderOpen,
  Footprints,
  Grid3x3,
  HelpCircle,
  Home,
  Info,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Moon,
  MousePointer2,
  Palette,
  PanelTop,
  ParkingSquare,
  Pencil,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Scan,
  Square,
  Store,
  Sun,
  Trash2,
  TrendingUp,
  Undo2,
  Upload,
  User,
  Warehouse,
  Wind,
  X,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  AppWindow,
  Armchair,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Box,
  BrickWall,
  Building2,
  Calculator,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Compass,
  Copy,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Factory,
  FlipHorizontal,
  FolderOpen,
  Footprints,
  Grid3x3,
  HelpCircle,
  Home,
  Info,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Moon,
  MousePointer2,
  Palette,
  PanelTop,
  ParkingSquare,
  Pencil,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Scan,
  Square,
  Store,
  Sun,
  Trash2,
  TrendingUp,
  Undo2,
  Upload,
  User,
  Warehouse,
  Wind,
  X,
};

export function Icon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  const C = ICONS[name] ?? Box;
  return <C className={className} />;
}

export function Btn({
  children,
  onClick,
  title,
  active,
  primary,
  disabled,
  className = "",
  size = "md",
}: {
  children: ReactNode;
  onClick?: () => void;
  title?: string;
  active?: boolean;
  primary?: boolean;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40";
  const sz =
    size === "sm" ? "px-2 py-1 text-xs" : size === "lg" ? "px-4 py-2.5 text-sm" : "px-3 py-1.5 text-sm";
  const st = primary
    ? "bg-accent text-onaccent shadow-sm hover:brightness-95"
    : active
      ? "bg-accent-soft text-ink ring-1 ring-accent"
      : "border border-line bg-surface text-ink hover:bg-accent-soft";
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${sz} ${st} ${className}`}
    >
      {children}
    </button>
  );
}

/** Input angka yang bisa dikosongkan saat mengetik, tetapi tetap tervalidasi. */
export function NumField({
  value,
  onChange,
  step = 0.05,
  min,
  max,
  className = "",
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  className?: string;
}) {
  const fmt = (v: number) => String(Math.round((Number.isFinite(v) ? v : 0) * 1000) / 1000);
  const [txt, setTxt] = useState(() => fmt(value));
  const [focus, setFocus] = useState(false);
  const [prev, setPrev] = useState(value);

  // Menyesuaikan teks dengan nilai baru saat input tidak sedang difokuskan.
  if (prev !== value && !focus) {
    setPrev(value);
    setTxt(fmt(value));
  }

  const parse = (raw: string) => {
    const n = parseFloat(raw.replace(",", "."));
    if (!Number.isFinite(n)) return null;
    let v = n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    return v;
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={txt}
      step={step}
      onChange={(e) => {
        setTxt(e.target.value);
        const v = parse(e.target.value);
        if (v !== null) onChange(v);
      }}
      onFocus={() => setFocus(true)}
      onBlur={() => {
        setFocus(false);
        const v = parse(txt);
        setTxt(fmt(v ?? value));
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const v = parse(txt) ?? value;
          const nv = parse(String(v + (e.key === "ArrowUp" ? step : -step)));
          if (nv !== null) {
            onChange(nv);
            setTxt(fmt(nv));
          }
        }
      }}
      className={`w-full rounded-lg border border-line bg-surface px-2 py-1 text-sm outline-none focus:border-accent ${className}`}
    />
  );
}
