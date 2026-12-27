// Model data inti untuk aplikasi desain bangunan 3D.
// Semua ukuran dalam satuan meter. Sumbu X ke kanan (timur), Z ke arah depan (selatan), Y ke atas.

export type Vec2 = { x: number; z: number };

export type BuildingType = "rumah" | "parkir" | "kantor" | "mal" | "pabrik";

export type WallMaterial =
  | "bata"
  | "bataRingan"
  | "plester"
  | "gypsum"
  | "beton"
  | "kaca"
  | "spandek";

export type DoorKind = "single" | "double" | "sliding" | "garage" | "roller";
export type WindowStyle = "biasa" | "geser" | "tetap" | "jendelaBesar";
export type SlabKind = "lantai" | "dak" | "taman";
export type SlabFinish =
  | "keramik"
  | "granit"
  | "beton"
  | "epoxy"
  | "aspal"
  | "rumput"
  | "paving";
export type RoofKind = "pelana" | "datar" | "miring";
export type RoofMaterial = "genteng" | "metal" | "bitumen" | "spandek";
export type CeilingMaterial = "triplek" | "gypsum";
export type DuctKind = "saluran" | "exhaust" | "fresh";
export type PropKind =
  | "mobil"
  | "truk"
  | "meja"
  | "kursi"
  | "lemari"
  | "rak"
  | "mesin"
  | "pohon"
  | "lampu"
  | "sofa"
  | "kasur"
  | "counter"
  | "palet"
  | "palang"
  | "pot";

export type ToolId =
  | "select"
  | "wall"
  | "door"
  | "window"
  | "slab"
  | "dak"
  | "roof"
  | "ceiling"
  | "column"
  | "footing"
  | "duct"
  | "stairs"
  | "parking"
  | "prop"
  | "spawn";

interface BaseEl {
  id: string;
  label?: string;
}

/** Dinding lurus dari titik a ke titik b. */
export interface WallEl extends BaseEl {
  type: "wall";
  a: Vec2;
  b: Vec2;
  baseY: number;
  height: number;
  thickness: number;
  material: WallMaterial;
  color: string;
}

/** Bukaan yang menempel pada dinding (wallId), t = posisi pusat 0..1 di sepanjang dinding. */
export interface DoorEl extends BaseEl {
  type: "door";
  wallId: string;
  t: number;
  width: number;
  height: number;
  sill: number;
  kind: DoorKind;
  flip: boolean;
  open: boolean;
}

export interface WindowEl extends BaseEl {
  type: "window";
  wallId: string;
  t: number;
  width: number;
  height: number;
  sill: number;
  style: WindowStyle;
}

/** Pelat persegi (x,z = sudut minimum). y = elevasi permukaan atas. */
export interface SlabEl extends BaseEl {
  type: "slab";
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  thickness: number;
  kind: SlabKind;
  finish: SlabFinish;
  color: string;
  hole?: { x: number; z: number; w: number; d: number } | null;
}

export interface RoofEl extends BaseEl {
  type: "roof";
  x: number;
  z: number;
  w: number;
  d: number;
  baseY: number;
  kind: RoofKind;
  material: RoofMaterial;
  pitch: number;
  overhang: number;
  color: string;
}

export interface CeilingEl extends BaseEl {
  type: "ceiling";
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  material: CeilingMaterial;
  hole?: { x: number; z: number; w: number; d: number } | null;
}

export interface ColumnEl extends BaseEl {
  type: "column";
  x: number;
  z: number;
  baseY: number;
  size: number;
  height: number;
  material: "beton" | "baja";
}

export interface FootingEl extends BaseEl {
  type: "footing";
  x: number;
  z: number;
  size: number;
  depth: number;
}

export interface DuctEl extends BaseEl {
  type: "duct";
  a: Vec2;
  b: Vec2;
  y: number;
  width: number;
  height: number;
  kind: DuctKind;
}

export interface StairEl extends BaseEl {
  type: "stairs";
  x: number;
  z: number;
  baseY: number;
  width: number;
  length: number;
  rise: number;
  rotation: number;
}

export interface ParkingEl extends BaseEl {
  type: "parking";
  x: number;
  z: number;
  w: number;
  d: number;
  rows: number;
  cols: number;
  cars: boolean;
}

export interface PropEl extends BaseEl {
  type: "prop";
  kind: PropKind;
  x: number;
  z: number;
  y: number;
  rotation: number;
  color: string;
}

export interface SpawnEl extends BaseEl {
  type: "spawn";
  x: number;
  z: number;
  y: number;
  rotation: number;
}

export type Element =
  | WallEl
  | DoorEl
  | WindowEl
  | SlabEl
  | RoofEl
  | CeilingEl
  | ColumnEl
  | FootingEl
  | DuctEl
  | StairEl
  | ParkingEl
  | PropEl
  | SpawnEl;

export type ElementType = Element["type"];

// ---------- Biaya ----------

export type CategoryId =
  | "dinding"
  | "atap"
  | "dak"
  | "plafon"
  | "lantai"
  | "kolom"
  | "pondasi"
  | "pintu"
  | "jendela"
  | "saluran"
  | "tangga"
  | "parkir";

export type CostMethod = "akumulasi" | "dasar";

export interface MaterialRef {
  id: string;
  name: string;
  unit: string;
  price: number;
  note?: string;
}

export interface CategoryCost {
  id: CategoryId;
  name: string;
  unit: "m2" | "m" | "unit";
  method: CostMethod;
  /** Biaya akumulasi: rupiah per satuan. */
  rate: number;
  /** Biaya dasar: kebutuhan bahan per satuan. */
  coeffs: { materialId: string; qty: number }[];
}

export interface CostSettings {
  materials: MaterialRef[];
  categories: Record<CategoryId, CategoryCost>;
  overheadPct: number;
  taxPct: number;
}

export interface ThemeSettings {
  accent: string;
  dark: boolean;
}

export interface ProjectSettings {
  cost: CostSettings;
  theme: ThemeSettings;
}

export interface ProjectData {
  id: number;
  name: string;
  type: BuildingType;
  elements: Element[];
  settings: ProjectSettings;
  updatedAt?: string;
}

export interface ProjectSummary {
  id: number;
  name: string;
  type: BuildingType;
  elementCount: number;
  updatedAt: string;
}

// ---------- Konstanta bersama ----------

export const STOREY = 3.0; // tinggi bersih antar lantai
export const DAK_T = 0.15; // tebal dak
export const LEVEL2_Y = STOREY + DAK_T; // elevasi permukaan lantai 2
export const FLOOR_T = 0.1; // tebal pelat lantai dasar
export const WALL_H1 = STOREY; // tinggi dinding lantai 1
export const WALL_H2 = 2.8; // tinggi dinding lantai 2
export const EYE = 1.62; // tinggi mata saat jelajah
