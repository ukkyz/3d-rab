import type {
  CategoryCost,
  CategoryId,
  CostMethod,
  CostSettings,
  Element,
  RoofEl,
  SlabEl,
  WallEl,
} from "./types";

export const CATEGORY_ORDER: CategoryId[] = [
  "dinding",
  "atap",
  "dak",
  "plafon",
  "lantai",
  "kolom",
  "pondasi",
  "pintu",
  "jendela",
  "saluran",
  "tangga",
  "parkir",
];

export const UNIT_LABEL: Record<string, string> = {
  m2: "m²",
  m: "m",
  unit: "unit",
};

export const wallLength = (w: WallEl) =>
  Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);

/** Luas bidang atap: plan = luas tampak atas, surface = luas bidang miring (termasuk overstek). */
export function roofAreas(r: RoofEl) {
  const o = Math.max(0, r.overhang);
  const c = Math.cos((Math.max(0, Math.min(80, r.pitch)) * Math.PI) / 180) || 1;
  const plan = r.w * r.d;
  if (r.kind === "pelana")
    return { plan, surface: (2 * (r.d / 2 + o) * (r.w + 2 * o)) / c };
  if (r.kind === "miring")
    return { plan, surface: ((r.d + 2 * o) * (r.w + 2 * o)) / c };
  return { plan, surface: (r.w + 2 * o) * (r.d + 2 * o) };
}

export function slabArea(s: { w: number; d: number; hole?: SlabEl["hole"] }) {
  let a = s.w * s.d;
  if (s.hole) a -= s.hole.w * s.hole.d;
  return Math.max(0, a);
}

export type Quantities = Record<CategoryId, number> & { builtArea: number };

/** Menghitung volume tiap kategori pekerjaan langsung dari geometri elemen. */
export function quantities(els: Element[]): Quantities {
  const q: Quantities = {
    dinding: 0,
    atap: 0,
    dak: 0,
    plafon: 0,
    lantai: 0,
    kolom: 0,
    pondasi: 0,
    pintu: 0,
    jendela: 0,
    saluran: 0,
    tangga: 0,
    parkir: 0,
    builtArea: 0,
  };
  const walls = new Map<string, WallEl>();
  for (const e of els) if (e.type === "wall") walls.set(e.id, e);
  const net = new Map<string, number>();
  for (const e of els) {
    switch (e.type) {
      case "wall":
        net.set(e.id, wallLength(e) * e.height);
        break;
      case "door":
      case "window": {
        const w = walls.get(e.wallId);
        if (e.type === "door") q.pintu += 1;
        else q.jendela += 1;
        if (!w) break;
        const h = Math.min(e.height, Math.max(0, w.height - e.sill));
        net.set(w.id, (net.get(w.id) ?? wallLength(w) * w.height) - e.width * h);
        break;
      }
      case "slab": {
        const a = slabArea(e);
        if (e.kind === "dak") {
          q.dak += a;
          q.builtArea += a;
        } else if (e.kind === "lantai") {
          q.lantai += a;
          q.builtArea += a;
        }
        break;
      }
      case "roof":
        q.atap += roofAreas(e).surface;
        break;
      case "ceiling":
        q.plafon += slabArea(e);
        break;
      case "column":
        q.kolom += 1;
        break;
      case "footing":
        q.pondasi += 1;
        break;
      case "duct":
        q.saluran += Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z);
        break;
      case "stairs":
        q.tangga += 1;
        break;
      case "parking":
        q.parkir += e.w * e.d;
        break;
    }
  }
  for (const v of net.values()) q.dinding += Math.max(0, v);
  return q;
}

export interface MaterialLine {
  materialId: string;
  name: string;
  unit: string;
  coeff: number;
  qty: number;
  price: number;
  subtotal: number;
  counted: boolean;
}

export interface CategoryResult {
  id: CategoryId;
  name: string;
  unit: string;
  quantity: number;
  method: CostMethod;
  hasBase: boolean;
  rate: number;
  unitCost: number;
  subtotal: number;
  lines: MaterialLine[];
}

export interface MaterialTotal {
  id: string;
  name: string;
  unit: string;
  note?: string;
  price: number;
  qty: number;
  subtotal: number;
  counted: boolean;
}

export interface CostResult {
  categories: CategoryResult[];
  materials: MaterialTotal[];
  direct: number;
  overhead: number;
  tax: number;
  total: number;
  builtArea: number;
  parkingArea: number;
}

export function computeCost(els: Element[], settings: CostSettings): CostResult {
  const q = quantities(els);
  const matById = new Map(settings.materials.map((m) => [m.id, m]));
  const matTotals = new Map<string, MaterialTotal>();
  for (const m of settings.materials)
    matTotals.set(m.id, {
      id: m.id,
      name: m.name,
      unit: m.unit,
      note: m.note,
      price: m.price,
      qty: 0,
      subtotal: 0,
      counted: false,
    });

  const categories: CategoryResult[] = CATEGORY_ORDER.map((id) => {
    const c: CategoryCost = settings.categories[id];
    const quantity = q[id] ?? 0;
    const coeffs = (c.coeffs ?? []).filter((k) => matById.has(k.materialId));
    const hasBase = coeffs.length > 0;
    const method: CostMethod = hasBase ? c.method : "akumulasi";
    const lines: MaterialLine[] = coeffs.map((k) => {
      const m = matById.get(k.materialId)!;
      const qty = k.qty * quantity;
      const subtotal = qty * m.price;
      const counted = method === "dasar";
      const t = matTotals.get(m.id)!;
      t.qty += qty;
      if (counted) {
        t.subtotal += subtotal;
        t.counted = true;
      }
      return {
        materialId: m.id,
        name: m.name,
        unit: m.unit,
        coeff: k.qty,
        qty,
        price: m.price,
        subtotal,
        counted,
      };
    });
    const unitCost =
      method === "akumulasi"
        ? c.rate
        : lines.reduce((s, l) => s + l.coeff * l.price, 0);
    return {
      id,
      name: c.name,
      unit: UNIT_LABEL[c.unit],
      quantity,
      method,
      hasBase,
      rate: c.rate,
      unitCost,
      subtotal: unitCost * quantity,
      lines,
    };
  });

  const direct = categories.reduce((s, c) => s + c.subtotal, 0);
  const overhead = (direct * (settings.overheadPct || 0)) / 100;
  const tax = ((direct + overhead) * (settings.taxPct || 0)) / 100;
  return {
    categories,
    materials: [...matTotals.values()],
    direct,
    overhead,
    tax,
    total: direct + overhead + tax,
    builtArea: q.builtArea,
    parkingArea: q.parkir,
  };
}

/** CSV ringkasan biaya untuk diunduh. */
export function costToCsv(
  projectName: string,
  res: CostResult,
  settings: CostSettings,
): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows: (string | number)[][] = [
    ["Estimasi Biaya", projectName],
    [],
    ["Kategori", "Volume", "Satuan", "Metode", "Harga satuan (Rp)", "Subtotal (Rp)"],
  ];
  for (const c of res.categories) {
    rows.push([
      c.name,
      Math.round(c.quantity * 100) / 100,
      c.unit,
      c.method === "akumulasi" ? "Akumulasi" : "Bahan dasar",
      Math.round(c.unitCost),
      Math.round(c.subtotal),
    ]);
    for (const l of c.lines) {
      rows.push([
        `  - ${l.name}`,
        Math.round(l.qty * 100) / 100,
        l.unit,
        l.counted ? "dihitung" : "referensi",
        Math.round(l.price),
        Math.round(l.counted ? l.subtotal : 0),
      ]);
    }
  }
  rows.push([]);
  rows.push(["Biaya langsung", "", "", "", "", Math.round(res.direct)]);
  rows.push([
    `Overhead & profit (${settings.overheadPct}%)`,
    "",
    "",
    "",
    "",
    Math.round(res.overhead),
  ]);
  rows.push([`PPN (${settings.taxPct}%)`, "", "", "", "", Math.round(res.tax)]);
  rows.push(["TOTAL", "", "", "", "", Math.round(res.total)]);
  rows.push([]);
  rows.push(["Kebutuhan bahan", "Jumlah", "Satuan", "Harga (Rp)", "Subtotal (Rp)", "Status"]);
  for (const m of res.materials)
    rows.push([
      m.name,
      Math.round(m.qty * 100) / 100,
      m.unit,
      Math.round(m.price),
      Math.round(m.subtotal),
      m.counted ? "dihitung" : "referensi",
    ]);
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}
