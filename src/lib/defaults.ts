import { hexToRgb, mix, rgbToHex, luminance, uid } from "./format";
import type {
  BuildingType,
  CategoryCost,
  CategoryId,
  CeilingEl,
  ColumnEl,
  CostSettings,
  DoorEl,
  DoorKind,
  DuctEl,
  DuctKind,
  Element,
  FootingEl,
  MaterialRef,
  ParkingEl,
  PropEl,
  PropKind,
  RoofEl,
  RoofKind,
  RoofMaterial,
  SlabEl,
  SlabFinish,
  SpawnEl,
  StairEl,
  ToolId,
  Vec2,
  WallEl,
  WallMaterial,
  WindowEl,
  WindowStyle,
  CeilingMaterial,
} from "./types";
import { FLOOR_T, LEVEL2_Y, STOREY, WALL_H1, WALL_H2, DAK_T } from "./types";

// ---------- Biaya bawaan ----------

export const DEFAULT_MATERIALS: MaterialRef[] = [
  { id: "triplek", name: "Triplek 3 mm", unit: "lembar", price: 65000, note: "1,2 × 2,4 m (2,88 m²)" },
  { id: "atap", name: "Atap", unit: "lembar", price: 95000, note: "luas efektif ±0,96 m²" },
  { id: "bajaRingan", name: "Baja ringan", unit: "batang", price: 175000, note: "batang 6 m" },
  { id: "cat", name: "Cat", unit: "liter", price: 58000, note: "daya sebar ±9 m²/liter per lapis" },
  { id: "bataRingan", name: "Bata ringan", unit: "buah", price: 9500, note: "10 cm" },
  { id: "semen", name: "Semen", unit: "sak", price: 55000, note: "sak 40 kg" },
  { id: "besi", name: "Besi beton", unit: "batang", price: 135000, note: "batang 12 m" },
  { id: "keramik", name: "Keramik", unit: "m²", price: 85000 },
  { id: "aspal", name: "Aspal", unit: "m²", price: 65000 },
];

const cat = (
  id: CategoryId,
  name: string,
  unit: CategoryCost["unit"],
  rate: number,
  coeffs: [string, number][] = [],
): CategoryCost => ({
  id,
  name,
  unit,
  method: "akumulasi",
  rate,
  coeffs: coeffs.map(([materialId, qty]) => ({ materialId, qty })),
});

export const DEFAULT_CATEGORIES: Record<CategoryId, CategoryCost> = {
  dinding: cat("dinding", "Dinding", "m2", 185000, [
    ["bataRingan", 8.3],
    ["semen", 0.22],
    ["cat", 0.44],
  ]),
  atap: cat("atap", "Atap", "m2", 420000, [
    ["atap", 1.05],
    ["bajaRingan", 0.6],
  ]),
  dak: cat("dak", "Dak lantai 2", "m2", 1300000, [
    ["triplek", 0.35],
    ["besi", 0.8],
    ["semen", 1.0],
  ]),
  plafon: cat("plafon", "Plafon", "m2", 180000, [
    ["triplek", 0.35],
    ["bajaRingan", 0.12],
    ["cat", 0.11],
  ]),
  lantai: cat("lantai", "Lantai dasar", "m2", 250000, [
    ["keramik", 1.05],
    ["semen", 0.15],
  ]),
  kolom: cat("kolom", "Kolom", "unit", 1200000, [
    ["besi", 1.5],
    ["semen", 0.8],
    ["triplek", 0.2],
  ]),
  pondasi: cat("pondasi", "Tiang cakar ayam", "unit", 850000, [
    ["besi", 1.0],
    ["semen", 0.8],
  ]),
  pintu: cat("pintu", "Pintu", "unit", 1500000),
  jendela: cat("jendela", "Jendela", "unit", 1200000),
  saluran: cat("saluran", "Saluran udara", "m", 450000),
  tangga: cat("tangga", "Tangga", "unit", 12000000),
  parkir: cat("parkir", "Area parkir", "m2", 350000, [["aspal", 1.0]]),
};

export function defaultCost(): CostSettings {
  return {
    materials: DEFAULT_MATERIALS.map((m) => ({ ...m })),
    categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)) as Record<
      CategoryId,
      CategoryCost
    >,
    overheadPct: 10,
    taxPct: 11,
  };
}

// ---------- Tema ----------

export const THEMES = [
  { id: "oranye", name: "Oranye Lembut", accent: "#f4a261" },
  { id: "terakota", name: "Terakota", accent: "#e07a5f" },
  { id: "madu", name: "Kuning Madu", accent: "#e9b44c" },
  { id: "sage", name: "Hijau Sage", accent: "#81b29a" },
  { id: "toska", name: "Toska", accent: "#4fb3a5" },
  { id: "langit", name: "Biru Langit", accent: "#6aa5e0" },
  { id: "lavender", name: "Ungu Lavender", accent: "#9d8fd3" },
  { id: "merahMuda", name: "Merah Muda", accent: "#e58fb0" },
  { id: "abu", name: "Abu Batu", accent: "#8d99ae" },
];

export const DEFAULT_THEME = { accent: "#f4a261", dark: false };

const WHITE: [number, number, number] = [255, 255, 255];

/** Variabel CSS untuk tema. Oranye lembut adalah bawaan. */
export function themeVars(accent: string, dark: boolean): Record<string, string> {
  const c = hexToRgb(accent);
  const lum = luminance(accent);
  const onAccent = lum > 0.52 ? "#3a2618" : "#ffffff";
  if (!dark) {
    const ink = mix(c, [40, 28, 20], 0.88);
    return {
      "--c-accent": accent,
      "--c-accent-strong": rgbToHex(...mix(c, [110, 55, 15], 0.38)),
      "--c-accent-soft": rgbToHex(...mix(c, WHITE, 0.82)),
      "--c-canvas": rgbToHex(...mix(c, WHITE, 0.94)),
      "--c-surface": "#ffffff",
      "--c-surface2": rgbToHex(...mix(c, WHITE, 0.9)),
      "--c-ink": rgbToHex(...ink),
      "--c-muted": rgbToHex(...mix(c, [105, 92, 82], 0.72)),
      "--c-line": rgbToHex(...mix(c, WHITE, 0.72)),
      "--c-onaccent": onAccent,
    };
  }
  return {
    "--c-accent": accent,
    "--c-accent-strong": rgbToHex(...mix(c, WHITE, 0.25)),
    "--c-accent-soft": rgbToHex(...mix(c, [34, 28, 24], 0.78)),
    "--c-canvas": rgbToHex(...mix(c, [16, 14, 12], 0.95)),
    "--c-surface": rgbToHex(...mix(c, [27, 23, 20], 0.95)),
    "--c-surface2": rgbToHex(...mix(c, [42, 36, 31], 0.9)),
    "--c-ink": rgbToHex(...mix(c, [250, 244, 238], 0.93)),
    "--c-muted": rgbToHex(...mix(c, [190, 178, 168], 0.75)),
    "--c-line": rgbToHex(...mix(c, [66, 57, 50], 0.82)),
    "--c-onaccent": onAccent,
  };
}

// ---------- Jenis bangunan ----------

export const BUILDING_TYPES: {
  id: BuildingType;
  name: string;
  desc: string;
  templateName: string;
}[] = [
  { id: "rumah", name: "Rumah", desc: "Rumah tinggal 2 lantai dengan carport", templateName: "Rumah 2 Lantai" },
  { id: "parkir", name: "Parkir", desc: "Area parkir mobil dengan pos jaga dan kanopi", templateName: "Area Parkir" },
  { id: "kantor", name: "Kantor", desc: "Gedung kantor 2 lantai berfasad kaca", templateName: "Kantor 2 Lantai" },
  { id: "mal", name: "Mal", desc: "Pusat perbelanjaan 2 lantai dengan atrium", templateName: "Mal 2 Lantai" },
  { id: "pabrik", name: "Pabrik", desc: "Bangunan industri baja dengan ruang mesin", templateName: "Pabrik" },
];

// ---------- Alat gambar ----------

export const TOOLS: {
  id: ToolId;
  label: string;
  group: string;
  icon: string;
  hint: string;
}[] = [
  { id: "select", label: "Pilih", group: "Umum", icon: "MousePointer2", hint: "Klik elemen untuk memilih, geser untuk memindahkan. Klik kanan untuk menggeser tampilan." },
  { id: "wall", label: "Dinding", group: "Struktur", icon: "BrickWall", hint: "Klik titik awal lalu klik titik akhir. Klik kanan atau Esc untuk berhenti." },
  { id: "column", label: "Kolom", group: "Struktur", icon: "Columns3", hint: "Klik untuk meletakkan kolom." },
  { id: "footing", label: "Cakar ayam", group: "Struktur", icon: "ArrowDownToLine", hint: "Klik untuk meletakkan pondasi tiang cakar ayam." },
  { id: "slab", label: "Lantai", group: "Struktur", icon: "Layers", hint: "Klik sudut pertama lalu sudut kedua untuk membuat pelat lantai." },
  { id: "dak", label: "Dak", group: "Struktur", icon: "Square", hint: "Klik sudut pertama lalu sudut kedua untuk membuat dak lantai 2." },
  { id: "roof", label: "Atap", group: "Struktur", icon: "Home", hint: "Klik sudut pertama lalu sudut kedua untuk membuat atap." },
  { id: "ceiling", label: "Plafon", group: "Struktur", icon: "PanelTop", hint: "Klik sudut pertama lalu sudut kedua untuk membuat plafon." },
  { id: "stairs", label: "Tangga", group: "Struktur", icon: "TrendingUp", hint: "Klik untuk meletakkan tangga. Atur arah di panel properti." },
  { id: "door", label: "Pintu", group: "Bukaan", icon: "DoorOpen", hint: "Arahkan ke dinding lalu klik untuk memasang pintu." },
  { id: "window", label: "Jendela", group: "Bukaan", icon: "AppWindow", hint: "Arahkan ke dinding lalu klik untuk memasang jendela." },
  { id: "duct", label: "Saluran udara", group: "Utilitas", icon: "Wind", hint: "Klik titik awal lalu titik akhir untuk membuat saluran udara." },
  { id: "parking", label: "Parkir", group: "Utilitas", icon: "Car", hint: "Klik sudut pertama lalu sudut kedua untuk membuat area parkir." },
  { id: "prop", label: "Properti", group: "Isi", icon: "Armchair", hint: "Klik untuk meletakkan benda. Tekan R untuk memutar." },
  { id: "spawn", label: "Titik awal", group: "Isi", icon: "MapPin", hint: "Klik untuk menentukan titik awal penjelajahan." },
];

export const TYPE_LABEL: Record<Element["type"], string> = {
  wall: "Dinding",
  door: "Pintu",
  window: "Jendela",
  slab: "Pelat lantai",
  roof: "Atap",
  ceiling: "Plafon",
  column: "Kolom",
  footing: "Tiang cakar ayam",
  duct: "Saluran udara",
  stairs: "Tangga",
  parking: "Area parkir",
  prop: "Properti",
  spawn: "Titik awal",
};

export const WALL_MATERIALS: [WallMaterial, string][] = [
  ["bataRingan", "Bata ringan"],
  ["bata", "Bata merah"],
  ["plester", "Plester cat"],
  ["gypsum", "Partisi gypsum"],
  ["beton", "Beton"],
  ["spandek", "Panel spandek"],
  ["kaca", "Kaca"],
];

export const DOOR_KINDS: [DoorKind, string][] = [
  ["single", "Tunggal"],
  ["double", "Ganda"],
  ["sliding", "Geser kaca"],
  ["garage", "Pintu garasi"],
  ["roller", "Pintu rol (pabrik)"],
];

export const WINDOW_STYLES: [WindowStyle, string][] = [
  ["biasa", "Biasa"],
  ["geser", "Geser"],
  ["tetap", "Tetap"],
  ["jendelaBesar", "Jendela besar"],
];

export const SLAB_FINISHES: [SlabFinish, string][] = [
  ["keramik", "Keramik"],
  ["granit", "Granit"],
  ["beton", "Beton"],
  ["epoxy", "Epoxy"],
  ["paving", "Paving"],
  ["aspal", "Aspal"],
  ["rumput", "Rumput"],
];

export const ROOF_KINDS: [RoofKind, string][] = [
  ["pelana", "Pelana"],
  ["datar", "Datar"],
  ["miring", "Miring"],
];

export const ROOF_MATERIALS: [RoofMaterial, string][] = [
  ["genteng", "Genteng"],
  ["metal", "Metal"],
  ["spandek", "Spandek"],
  ["bitumen", "Bitumen"],
];

export const DUCT_KINDS: [DuctKind, string][] = [
  ["saluran", "Saluran AC"],
  ["exhaust", "Exhaust"],
  ["fresh", "Udara segar"],
];

export const PROP_KINDS: [PropKind, string][] = [
  ["mobil", "Mobil"],
  ["truk", "Truk"],
  ["meja", "Meja"],
  ["kursi", "Kursi"],
  ["lemari", "Lemari"],
  ["rak", "Rak gudang"],
  ["mesin", "Mesin"],
  ["pohon", "Pohon"],
  ["lampu", "Lampu taman"],
  ["sofa", "Sofa"],
  ["kasur", "Kasur"],
  ["counter", "Counter"],
  ["palet", "Palet"],
  ["palang", "Palang parkir"],
  ["pot", "Pot tanaman"],
];

export const PROP_COLOR: Record<PropKind, string> = {
  mobil: "#d9534f",
  truk: "#3f6fb5",
  meja: "#b98a5e",
  kursi: "#5c6b7a",
  lemari: "#a9825a",
  rak: "#4f6d8f",
  mesin: "#5f8f7a",
  pohon: "#5f9a52",
  lampu: "#f2d27a",
  sofa: "#8a7f9c",
  kasur: "#e9e2d6",
  counter: "#c9a57a",
  palet: "#c2a070",
  palang: "#d94f4f",
  pot: "#b5651d",
};

export const FINISH_COLOR: Record<SlabFinish, string> = {
  keramik: "#e9e2d6",
  granit: "#cfcac3",
  beton: "#b9b9b6",
  epoxy: "#9fb3ad",
  aspal: "#3f4144",
  rumput: "#6f9a55",
  paving: "#b8b0a4",
};

// ---------- Opsi bawaan alat ----------

export interface ToolDefaults {
  wallHeight: number;
  wallThickness: number;
  wallMaterial: WallMaterial;
  wallColor: string;
  doorKind: DoorKind;
  doorWidth: number;
  doorHeight: number;
  windowStyle: WindowStyle;
  windowWidth: number;
  windowHeight: number;
  windowSill: number;
  slabFinish: SlabFinish;
  slabColor: string;
  roofKind: RoofKind;
  roofMaterial: RoofMaterial;
  roofPitch: number;
  roofOverhang: number;
  roofColor: string;
  ceilingMaterial: CeilingMaterial;
  columnSize: number;
  columnMaterial: "beton" | "baja";
  footingSize: number;
  ductKind: DuctKind;
  ductWidth: number;
  ductHeight: number;
  stairWidth: number;
  propKind: PropKind;
}

export const DOOR_SIZE: Record<DoorKind, { w: number; h: number }> = {
  single: { w: 0.9, h: 2.1 },
  double: { w: 1.6, h: 2.1 },
  sliding: { w: 1.8, h: 2.1 },
  garage: { w: 2.4, h: 2.2 },
  roller: { w: 3.0, h: 2.9 },
};

export const WINDOW_SIZE: Record<
  WindowStyle,
  { w: number; h: number; sill: number }
> = {
  biasa: { w: 1.2, h: 1.2, sill: 0.9 },
  geser: { w: 1.6, h: 1.2, sill: 0.9 },
  tetap: { w: 1.0, h: 1.0, sill: 1.0 },
  jendelaBesar: { w: 2.4, h: 2.2, sill: 0.2 },
};

export function defaultToolDefaults(): ToolDefaults {
  return {
    wallHeight: 0,
    wallThickness: 0.15,
    wallMaterial: "bataRingan",
    wallColor: "#f5e9da",
    doorKind: "single",
    doorWidth: 0.9,
    doorHeight: 2.1,
    windowStyle: "biasa",
    windowWidth: 1.2,
    windowHeight: 1.2,
    windowSill: 0.9,
    slabFinish: "keramik",
    slabColor: FINISH_COLOR.keramik,
    roofKind: "pelana",
    roofMaterial: "genteng",
    roofPitch: 30,
    roofOverhang: 0.5,
    roofColor: "#b5573c",
    ceilingMaterial: "triplek",
    columnSize: 0.2,
    columnMaterial: "beton",
    footingSize: 0.6,
    ductKind: "saluran",
    ductWidth: 0.4,
    ductHeight: 0.3,
    stairWidth: 1.0,
    propKind: "mobil",
  };
}

export const levelBaseY = (level: number) => (level === 2 ? LEVEL2_Y : 0);
export const wallHeightFor = (level: number) =>
  level === 2 ? WALL_H2 : WALL_H1;

// ---------- Pabrik elemen ----------

export function newWall(
  a: Vec2,
  b: Vec2,
  d: ToolDefaults,
  baseY: number,
  level: number,
): WallEl {
  return {
    id: uid("w"),
    type: "wall",
    a: { ...a },
    b: { ...b },
    baseY,
    height: d.wallHeight > 0 ? d.wallHeight : wallHeightFor(level),
    thickness: d.wallThickness,
    material: d.wallMaterial,
    color: d.wallColor,
  };
}

export function newDuct(
  a: Vec2,
  b: Vec2,
  d: ToolDefaults,
  baseY: number,
): DuctEl {
  return {
    id: uid("d"),
    type: "duct",
    a: { ...a },
    b: { ...b },
    y: baseY + 2.35,
    width: d.ductWidth,
    height: d.ductHeight,
    kind: d.ductKind,
  };
}

export function newRect(
  tool: ToolId,
  x: number,
  z: number,
  w: number,
  dd: number,
  d: ToolDefaults,
  baseY: number,
  level: number,
): SlabEl | RoofEl | CeilingEl | ParkingEl {
  const id = uid(tool);
  switch (tool) {
    case "slab":
      return {
        id,
        type: "slab",
        x,
        z,
        w,
        d: dd,
        y: baseY + (level === 1 ? FLOOR_T : 0.02),
        thickness: FLOOR_T,
        kind: "lantai",
        finish: d.slabFinish,
        color: d.slabColor,
        hole: null,
      };
    case "dak":
      return {
        id,
        type: "slab",
        x,
        z,
        w,
        d: dd,
        y: baseY + STOREY + DAK_T,
        thickness: DAK_T,
        kind: "dak",
        finish: "beton",
        color: "#b9b9b6",
        hole: null,
      };
    case "roof":
      return {
        id,
        type: "roof",
        x,
        z,
        w,
        d: dd,
        baseY: baseY + wallHeightFor(level),
        kind: d.roofKind,
        material: d.roofMaterial,
        pitch: d.roofPitch,
        overhang: d.roofOverhang,
        color: d.roofColor,
      };
    case "ceiling":
      return {
        id,
        type: "ceiling",
        x,
        z,
        w,
        d: dd,
        y: baseY + (level === 1 ? 2.85 : 2.65),
        material: d.ceilingMaterial,
        hole: null,
      };
    default:
      return {
        id,
        type: "parking",
        x,
        z,
        w,
        d: dd,
        rows: dd >= 15 ? 2 : 1,
        cols: Math.max(1, Math.round(w / 2.5)),
        cars: true,
      };
  }
}

export function newPoint(
  tool: ToolId,
  x: number,
  z: number,
  d: ToolDefaults,
  baseY: number,
  level: number,
): ColumnEl | FootingEl | StairEl | PropEl | SpawnEl {
  const id = uid(tool);
  switch (tool) {
    case "column":
      return {
        id,
        type: "column",
        x,
        z,
        baseY,
        size: d.columnSize,
        height: wallHeightFor(level),
        material: d.columnMaterial,
      };
    case "footing":
      return { id, type: "footing", x, z, size: d.footingSize, depth: 0.4 };
    case "stairs":
      return {
        id,
        type: "stairs",
        x,
        z,
        baseY: baseY + (level === 1 ? FLOOR_T : 0),
        width: d.stairWidth,
        length: 3.6,
        rise: level === 1 ? LEVEL2_Y - FLOOR_T : WALL_H2,
        rotation: 0,
      };
    case "spawn":
      return { id, type: "spawn", x, z, y: baseY, rotation: 0 };
    default:
      return {
        id,
        type: "prop",
        kind: d.propKind,
        x,
        z,
        y: baseY + (level === 1 ? FLOOR_T : 0),
        rotation: 0,
        color: PROP_COLOR[d.propKind],
      };
  }
}

export function newOpening(
  type: "door" | "window",
  wall: WallEl,
  t: number,
  d: ToolDefaults,
): DoorEl | WindowEl {
  if (type === "door")
    return {
      id: uid("door"),
      type: "door",
      wallId: wall.id,
      t,
      width: d.doorWidth,
      height: d.doorHeight,
      sill: 0,
      kind: d.doorKind,
      flip: false,
      open: true,
    };
  return {
    id: uid("win"),
    type: "window",
    wallId: wall.id,
    t,
    width: d.windowWidth,
    height: d.windowHeight,
    sill: d.windowSill,
    style: d.windowStyle,
  };
}

// ---------- Deskripsi field panel properti ----------

export interface FieldDef {
  key: string;
  label: string;
  kind: "number" | "select" | "color" | "toggle" | "text";
  step?: number;
  min?: number;
  max?: number;
  options?: [string, string][];
  show?: (e: Record<string, unknown>) => boolean;
}

const N = (
  key: string,
  label: string,
  step = 0.05,
  min = 0,
  max = 200,
): FieldDef => ({ key, label, kind: "number", step, min, max });
const S = (
  key: string,
  label: string,
  options: [string, string][],
): FieldDef => ({ key, label, kind: "select", options });
const C = (key: string, label: string): FieldDef => ({ key, label, kind: "color" });
const T = (key: string, label: string): FieldDef => ({ key, label, kind: "toggle" });

export const FIELDS: Record<Element["type"], FieldDef[]> = {
  wall: [
    N("height", "Tinggi (m)", 0.05, 0.3, 20),
    N("thickness", "Tebal (m)", 0.01, 0.03, 1),
    N("baseY", "Elevasi dasar (m)", 0.05, 0, 50),
    S("material", "Material", WALL_MATERIALS),
    C("color", "Warna"),
  ],
  door: [
    S("kind", "Jenis", DOOR_KINDS),
    N("width", "Lebar (m)", 0.05, 0.4, 8),
    N("height", "Tinggi (m)", 0.05, 0.5, 6),
    T("flip", "Balik arah bukaan"),
    T("open", "Terbuka"),
  ],
  window: [
    S("style", "Jenis", WINDOW_STYLES),
    N("width", "Lebar (m)", 0.05, 0.3, 12),
    N("height", "Tinggi (m)", 0.05, 0.3, 6),
    N("sill", "Tinggi ambang (m)", 0.05, 0, 6),
  ],
  slab: [
    S("kind", "Jenis", [
      ["lantai", "Lantai dasar"],
      ["dak", "Dak lantai 2"],
      ["taman", "Lainnya (tidak dihitung)"],
    ]),
    S("finish", "Finishing", SLAB_FINISHES),
    C("color", "Warna"),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
    N("w", "Lebar (m)", 0.25, 0.2),
    N("d", "Panjang (m)", 0.25, 0.2),
    N("y", "Elevasi atas (m)", 0.05),
    N("thickness", "Tebal (m)", 0.01, 0.02, 1),
    T("holeOn", "Lubang (void)"),
    N("holeX", "Lubang X (m)", 0.05, 0),
    N("holeZ", "Lubang Z (m)", 0.05, 0),
    N("holeW", "Lubang lebar (m)", 0.05, 0.1),
    N("holeD", "Lubang panjang (m)", 0.05, 0.1),
  ],
  roof: [
    S("kind", "Bentuk", ROOF_KINDS),
    S("material", "Material", ROOF_MATERIALS),
    C("color", "Warna"),
    N("pitch", "Kemiringan (°)", 1, 0, 60),
    N("overhang", "Overstek (m)", 0.05, 0, 3),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
    N("w", "Lebar (m)", 0.25, 0.5),
    N("d", "Panjang (m)", 0.25, 0.5),
    N("baseY", "Elevasi (m)", 0.05),
  ],
  ceiling: [
    S("material", "Material", [
      ["triplek", "Triplek"],
      ["gypsum", "Gypsum"],
    ]),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
    N("w", "Lebar (m)", 0.25, 0.2),
    N("d", "Panjang (m)", 0.25, 0.2),
    N("y", "Elevasi (m)", 0.05),
    T("holeOn", "Lubang (void)"),
    N("holeX", "Lubang X (m)", 0.05, 0),
    N("holeZ", "Lubang Z (m)", 0.05, 0),
    N("holeW", "Lubang lebar (m)", 0.05, 0.1),
    N("holeD", "Lubang panjang (m)", 0.05, 0.1),
  ],
  column: [
    S("material", "Material", [
      ["beton", "Beton"],
      ["baja", "Baja"],
    ]),
    N("size", "Ukuran (m)", 0.01, 0.05, 2),
    N("height", "Tinggi (m)", 0.05, 0.3, 20),
    N("baseY", "Elevasi dasar (m)", 0.05, 0, 50),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
  ],
  footing: [
    N("size", "Ukuran (m)", 0.05, 0.2, 3),
    N("depth", "Tebal (m)", 0.05, 0.1, 2),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
  ],
  duct: [
    S("kind", "Jenis", DUCT_KINDS),
    N("width", "Lebar (m)", 0.05, 0.1, 3),
    N("height", "Tinggi (m)", 0.05, 0.1, 3),
    N("y", "Elevasi (m)", 0.05, 0, 50),
  ],
  stairs: [
    N("width", "Lebar (m)", 0.05, 0.5, 6),
    N("length", "Panjang (m)", 0.1, 1, 12),
    N("rise", "Tinggi total (m)", 0.05, 0.5, 8),
    N("baseY", "Elevasi dasar (m)", 0.05, 0, 50),
    S("rotation", "Arah naik", [
      ["0", "Ke depan (+Z)"],
      ["90", "Ke kanan (+X)"],
      ["180", "Ke belakang (−Z)"],
      ["270", "Ke kiri (−X)"],
    ]),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
  ],
  parking: [
    N("rows", "Baris", 1, 1, 6),
    N("cols", "Slot per baris", 1, 1, 40),
    T("cars", "Tampilkan mobil"),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
    N("w", "Lebar (m)", 0.25, 2),
    N("d", "Panjang (m)", 0.25, 2),
  ],
  prop: [
    S("kind", "Jenis", PROP_KINDS),
    C("color", "Warna"),
    S("rotation", "Arah", [
      ["0", "0°"],
      ["90", "90°"],
      ["180", "180°"],
      ["270", "270°"],
    ]),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
    N("y", "Elevasi (m)", 0.05, 0, 50),
  ],
  spawn: [
    S("rotation", "Arah hadap", [
      ["0", "Ke belakang (−Z)"],
      ["90", "Ke kiri (−X)"],
      ["180", "Ke depan (+Z)"],
      ["270", "Ke kanan (+X)"],
    ]),
    N("x", "X (m)", 0.25),
    N("z", "Z (m)", 0.25),
    N("y", "Elevasi (m)", 0.05, 0, 50),
  ],
};

export function elLabel(e: Element): string {
  if (e.label) return e.label;
  if (e.type === "slab")
    return e.kind === "dak" ? "Dak lantai 2" : e.kind === "lantai" ? "Lantai dasar" : "Pelat";
  if (e.type === "prop")
    return PROP_KINDS.find((k) => k[0] === e.kind)?.[1] ?? "Properti";
  return TYPE_LABEL[e.type];
}

/** Opsi yang muncul saat alat gambar sedang aktif. */
export const TOOL_FIELDS: Partial<Record<ToolId, FieldDef[]>> = {
  wall: [
    N("wallHeight", "Tinggi (m, 0 = otomatis)", 0.05, 0, 20),
    N("wallThickness", "Tebal (m)", 0.01, 0.03, 1),
    S("wallMaterial", "Material", WALL_MATERIALS),
    C("wallColor", "Warna"),
  ],
  door: [
    S("doorKind", "Jenis", DOOR_KINDS),
    N("doorWidth", "Lebar (m)", 0.05, 0.4, 8),
    N("doorHeight", "Tinggi (m)", 0.05, 0.5, 6),
  ],
  window: [
    S("windowStyle", "Jenis", WINDOW_STYLES),
    N("windowWidth", "Lebar (m)", 0.05, 0.3, 12),
    N("windowHeight", "Tinggi (m)", 0.05, 0.3, 6),
    N("windowSill", "Ambang (m)", 0.05, 0, 6),
  ],
  slab: [S("slabFinish", "Finishing", SLAB_FINISHES), C("slabColor", "Warna")],
  roof: [
    S("roofKind", "Bentuk", ROOF_KINDS),
    S("roofMaterial", "Material", ROOF_MATERIALS),
    C("roofColor", "Warna"),
    N("roofPitch", "Kemiringan (°)", 1, 0, 60),
    N("roofOverhang", "Overstek (m)", 0.05, 0, 3),
  ],
  ceiling: [
    S("ceilingMaterial", "Material", [
      ["triplek", "Triplek"],
      ["gypsum", "Gypsum"],
    ]),
  ],
  column: [
    S("columnMaterial", "Material", [
      ["beton", "Beton"],
      ["baja", "Baja"],
    ]),
    N("columnSize", "Ukuran (m)", 0.01, 0.05, 2),
  ],
  footing: [N("footingSize", "Ukuran (m)", 0.05, 0.2, 3)],
  duct: [
    S("ductKind", "Jenis", DUCT_KINDS),
    N("ductWidth", "Lebar (m)", 0.05, 0.1, 3),
    N("ductHeight", "Tinggi (m)", 0.05, 0.1, 3),
  ],
  stairs: [N("stairWidth", "Lebar (m)", 0.05, 0.5, 6)],
  prop: [S("propKind", "Jenis", PROP_KINDS)],
};
