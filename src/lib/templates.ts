import type {
  CeilingEl,
  ColumnEl,
  DoorEl,
  DuctEl,
  Element,
  FootingEl,
  ParkingEl,
  PropEl,
  PropKind,
  RoofEl,
  SlabEl,
  SpawnEl,
  StairEl,
  WallEl,
  WindowEl,
} from "./types";
import { DAK_T, FLOOR_T, LEVEL2_Y, WALL_H1, WALL_H2 } from "./types";
import { PROP_COLOR } from "./defaults";

const L2 = { baseY: LEVEL2_Y, height: WALL_H2 };
const VOID_HOUSE = { x: 0.3, z: 2.7, w: 1.05, d: 2.3 };
const VOID_OFFICE = { x: 12.6, z: 3.9, w: 1.0, d: 2.3 };
const VOID_MALL = { x: 13, z: 9, w: 6, d: 3.5 };

class Builder {
  els: Element[] = [];
  private n = 0;
  private id(p: string) {
    return `${p}${++this.n}`;
  }

  wall(ax: number, az: number, bx: number, bz: number, o: Partial<WallEl> = {}): WallEl {
    const w: WallEl = {
      id: this.id("w"),
      type: "wall",
      a: { x: ax, z: az },
      b: { x: bx, z: bz },
      baseY: 0,
      height: WALL_H1,
      thickness: 0.15,
      material: "bataRingan",
      color: "#f5e9da",
      ...o,
    };
    this.els.push(w);
    return w;
  }

  /** Empat dinding keliling: belakang (z kecil), kanan, depan (z besar), kiri. */
  box4(x0: number, z0: number, x1: number, z1: number, o: Partial<WallEl> = {}) {
    return {
      back: this.wall(x0, z0, x1, z0, o),
      right: this.wall(x1, z0, x1, z1, o),
      front: this.wall(x0, z1, x1, z1, o),
      left: this.wall(x0, z0, x0, z1, o),
    };
  }

  door(w: WallEl, at: number, o: Partial<DoorEl> = {}) {
    const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    this.els.push({
      id: this.id("d"),
      type: "door",
      wallId: w.id,
      t: at / len,
      width: 0.9,
      height: 2.1,
      sill: 0,
      kind: "single",
      flip: false,
      open: true,
      ...o,
    });
  }

  win(w: WallEl, at: number, o: Partial<WindowEl> = {}) {
    const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    this.els.push({
      id: this.id("n"),
      type: "window",
      wallId: w.id,
      t: at / len,
      width: 1.2,
      height: 1.2,
      sill: 0.9,
      style: "biasa",
      ...o,
    });
  }

  slab(x: number, z: number, w: number, d: number, o: Partial<SlabEl> = {}) {
    this.els.push({
      id: this.id("s"),
      type: "slab",
      x,
      z,
      w,
      d,
      y: FLOOR_T,
      thickness: FLOOR_T,
      kind: "lantai",
      finish: "keramik",
      color: "#e9e2d6",
      hole: null,
      ...o,
    });
  }

  roof(x: number, z: number, w: number, d: number, o: Partial<RoofEl> = {}) {
    this.els.push({
      id: this.id("r"),
      type: "roof",
      x,
      z,
      w,
      d,
      baseY: WALL_H1,
      kind: "pelana",
      material: "genteng",
      pitch: 30,
      overhang: 0.5,
      color: "#b5573c",
      ...o,
    });
  }

  ceil(x: number, z: number, w: number, d: number, y: number, o: Partial<CeilingEl> = {}) {
    this.els.push({
      id: this.id("c"),
      type: "ceiling",
      x,
      z,
      w,
      d,
      y,
      material: "triplek",
      hole: null,
      ...o,
    });
  }

  col(x: number, z: number, o: Partial<ColumnEl> = {}) {
    this.els.push({
      id: this.id("k"),
      type: "column",
      x,
      z,
      baseY: 0,
      size: 0.2,
      height: WALL_H1,
      material: "beton",
      ...o,
    });
  }

  foot(x: number, z: number, o: Partial<FootingEl> = {}) {
    this.els.push({ id: this.id("f"), type: "footing", x, z, size: 0.6, depth: 0.4, ...o });
  }

  duct(ax: number, az: number, bx: number, bz: number, o: Partial<DuctEl> = {}) {
    this.els.push({
      id: this.id("u"),
      type: "duct",
      a: { x: ax, z: az },
      b: { x: bx, z: bz },
      y: 2.35,
      width: 0.4,
      height: 0.3,
      kind: "saluran",
      ...o,
    });
  }

  stair(x: number, z: number, rotation: number, o: Partial<StairEl> = {}) {
    this.els.push({
      id: this.id("t"),
      type: "stairs",
      x,
      z,
      baseY: FLOOR_T,
      width: 1.0,
      length: 3.6,
      rise: LEVEL2_Y - FLOOR_T,
      rotation,
      ...o,
    });
  }

  prop(kind: PropKind, x: number, z: number, o: Partial<PropEl> = {}) {
    this.els.push({
      id: this.id("p"),
      type: "prop",
      kind,
      x,
      z,
      y: FLOOR_T,
      rotation: 0,
      color: PROP_COLOR[kind],
      ...o,
    });
  }

  parking(x: number, z: number, w: number, d: number, rows: number, cols: number, o: Partial<ParkingEl> = {}) {
    this.els.push({ id: this.id("a"), type: "parking", x, z, w, d, rows, cols, cars: true, ...o });
  }

  spawn(x: number, z: number, rotation: number, o: Partial<SpawnEl> = {}) {
    this.els.push({ id: this.id("m"), type: "spawn", x, z, y: 0, rotation, ...o });
  }
}

// ---------- Rumah 2 lantai ----------

function rumah(): Element[] {
  const b = new Builder();
  const C = "#f6e7d4";
  for (const x of [0.2, 4, 7.8])
    for (const z of [0.2, 3.5, 6.8]) {
      b.foot(x, z);
      b.col(x, z);
    }
  b.slab(0, 0, 8, 7, { finish: "keramik", color: "#eadfce" });
  b.slab(1, 7, 4, 1.6, { finish: "keramik", color: "#d9c7ae" });
  b.slab(8.2, 1.8, 3.4, 5.2, { finish: "beton", color: "#bdbdb8" });

  const p = b.box4(0, 0, 8, 7, { color: C });
  b.door(p.front, 3.0);
  b.win(p.front, 1.2, { width: 1.0 });
  b.win(p.front, 5.8, { width: 1.6 });
  b.win(p.back, 2.0);
  b.win(p.back, 6.0);
  b.win(p.left, 1.3);
  b.win(p.right, 1.8);
  b.win(p.right, 5.2);
  const p1 = b.wall(4.8, 0, 4.8, 7, { color: C });
  b.door(p1, 1.6);
  b.door(p1, 5.3);
  const p2 = b.wall(0, 2.6, 4.8, 2.6, { color: C });
  b.door(p2, 3.9);
  b.wall(4.8, 3.5, 8, 3.5, { color: C });

  b.stair(0.8, 6.3, 180);
  b.slab(0, 0, 8, 7, {
    kind: "dak",
    y: LEVEL2_Y,
    thickness: DAK_T,
    finish: "beton",
    hole: VOID_HOUSE,
  });
  b.ceil(0, 0, 8, 7, 2.85, { material: "triplek", hole: VOID_HOUSE });

  const q = b.box4(0, 0, 8, 7, { ...L2, color: C });
  b.win(q.front, 1.2, { width: 1.0 });
  b.win(q.front, 3.2, { width: 1.6 });
  b.win(q.front, 5.8, { width: 1.6 });
  b.win(q.back, 2.0);
  b.win(q.back, 6.0);
  b.win(q.left, 1.3);
  b.win(q.left, 6.0);
  b.win(q.right, 1.8);
  b.win(q.right, 5.2);
  const q1 = b.wall(4.8, 0, 4.8, 3.5, { ...L2, color: C });
  b.door(q1, 1.75);
  const rail = { baseY: LEVEL2_Y, height: 1.0, thickness: 0.05, material: "kaca" as const };
  b.wall(1.35, 2.7, 1.35, 5.0, rail);
  b.wall(0.3, 5.0, 1.35, 5.0, rail);
  b.ceil(0, 0, 8, 7, LEVEL2_Y + 2.65, { material: "triplek" });
  b.roof(0, 0, 8, 7, {
    baseY: LEVEL2_Y + WALL_H2,
    kind: "pelana",
    pitch: 30,
    overhang: 0.6,
    material: "genteng",
    color: "#b5573c",
  });

  b.prop("sofa", 3.3, 4.5);
  b.prop("meja", 3.3, 5.6);
  b.prop("kasur", 6.3, 2.2);
  b.prop("kasur", 6.3, 5.3);
  b.prop("lemari", 7.3, 0.6);
  b.prop("counter", 2.4, 0.55);
  b.prop("mobil", 9.9, 4.4);
  b.prop("pohon", 10.9, 8.4, { y: 0 });
  b.prop("pohon", -1.3, 8.3, { y: 0 });
  b.prop("lampu", 0.6, 7.7, { y: 0 });
  b.prop("kasur", 6.3, 2.2, { y: LEVEL2_Y });
  b.prop("sofa", 3.4, 6.0, { y: LEVEL2_Y, rotation: 180 });
  b.prop("meja", 3.4, 1.2, { y: LEVEL2_Y });
  b.spawn(3, 10.2, 0);
  return b.els;
}

// ---------- Area parkir ----------

function parkir(): Element[] {
  const b = new Builder();
  b.parking(0, 0, 20, 16, 2, 8);
  b.slab(7.5, 16, 5, 7, { kind: "taman", finish: "aspal", color: "#4a4c4f", thickness: 0.06 });
  b.slab(0, 16.2, 20, 1.6, { kind: "taman", finish: "paving", thickness: 0.08 });

  // Pos jaga
  b.slab(13, 18, 2.4, 2.4, { finish: "keramik", color: "#e9e2d6" });
  const g = b.box4(13, 18, 15.4, 20.4, {
    height: 2.6,
    material: "plester",
    color: "#f3e3cf",
    thickness: 0.12,
  });
  b.win(g.left, 1.2, { width: 1.2, height: 1.0, sill: 0.9 });
  b.win(g.front, 1.2, { width: 1.2, height: 1.0, sill: 0.9 });
  b.door(g.back, 1.2, { width: 0.8, height: 2.0 });
  b.ceil(13, 18, 2.4, 2.4, 2.5);
  b.roof(13, 18, 2.4, 2.4, {
    baseY: 2.6,
    kind: "datar",
    overhang: 0.35,
    material: "metal",
    color: "#8fa3b3",
  });
  for (const x of [13.15, 15.25])
    for (const z of [18.15, 20.25]) {
      b.foot(x, z, { size: 0.5 });
      b.col(x, z, { size: 0.15, height: 2.6 });
    }
  b.prop("palang", 12.9, 19.5, { y: 0, rotation: 180 });
  b.prop("pot", 15.9, 20.9, { y: 0 });

  // Kanopi baris kedua
  b.roof(0, 11, 20, 5, {
    baseY: 2.7,
    kind: "datar",
    overhang: 0.3,
    material: "metal",
    color: "#9db4c4",
  });
  for (const x of [0.2, 5, 10, 15, 19.8])
    for (const z of [11.2, 15.8]) {
      b.foot(x, z, { size: 0.5 });
      b.col(x, z, { size: 0.12, height: 2.7, material: "baja" });
    }

  for (const [x, z] of [
    [-0.8, 8],
    [20.8, 8],
    [2, 17.2],
    [18, 17.2],
  ])
    b.prop("lampu", x, z, { y: 0 });
  for (const x of [2.5, 7.5, 12.5, 17.5]) b.prop("pohon", x, -2.2, { y: 0 });
  for (const [x, z] of [
    [-2.2, 4],
    [-2.2, 12],
    [22.2, 4],
    [22.2, 12],
  ])
    b.prop("pohon", x, z, { y: 0 });
  b.spawn(10, 21.5, 0);
  return b.els;
}

// ---------- Kantor 2 lantai ----------

function kantor(): Element[] {
  const b = new Builder();
  const C = "#f1ece4";
  for (const x of [0.25, 4.8, 9.2, 13.75])
    for (const z of [0.25, 4.5, 8.75]) {
      b.foot(x, z, { size: 0.7 });
      b.col(x, z, { size: 0.25 });
      b.col(x, z, { size: 0.25, ...L2 });
    }
  b.slab(0, 0, 14, 9, { finish: "granit", color: "#d8d4cd" });
  b.slab(4.5, 9, 5, 1.8, { finish: "granit", color: "#c9c4bb" });

  const openings = (p: ReturnType<Builder["box4"]>, front: boolean) => {
    const big = { style: "jendelaBesar" as const, width: 3.0, height: 2.3, sill: 0.25 };
    if (front) {
      b.door(p.front, 7.0, { kind: "double", width: 1.8, height: 2.2 });
      b.win(p.front, 5.45, { style: "jendelaBesar", width: 0.9, height: 2.3, sill: 0.25 });
    }
    b.win(p.front, 2.5, big);
    b.win(p.front, 11.5, big);
    for (const x of [2.5, 7.0, 11.5]) b.win(p.back, x, { width: 1.6, height: 1.3 });
    b.win(p.left, 2.25, { width: 1.6, height: 1.3 });
    b.win(p.left, 6.75, { width: 1.6, height: 1.3 });
    b.win(p.right, 1.9, { width: 1.6, height: 1.3 });
  };

  const p = b.box4(0, 0, 14, 9, { material: "plester", color: C, thickness: 0.2 });
  openings(p, true);
  const G = { material: "gypsum" as const, thickness: 0.1, color: "#f4f4f1" };
  const m1 = b.wall(0, 5.5, 5, 5.5, G);
  b.win(m1, 2.2, { style: "tetap", width: 2.4, height: 1.4 });
  b.door(m1, 4.4);
  const m2 = b.wall(5, 0, 5, 5.5, G);
  b.door(m2, 2.0);
  b.win(m2, 4.0, { width: 1.2, height: 1.2 });

  b.stair(13.1, 7.5, 180);
  b.slab(0, 0, 14, 9, {
    kind: "dak",
    y: LEVEL2_Y,
    thickness: DAK_T,
    finish: "beton",
    hole: VOID_OFFICE,
  });
  b.ceil(0, 0, 14, 9, 2.85, { material: "gypsum", hole: VOID_OFFICE });
  b.duct(1, 3, 12.2, 3, { width: 0.5, height: 0.3 });
  b.duct(6, 3, 6, 8.2, { width: 0.4, height: 0.3 });

  const q = b.box4(0, 0, 14, 9, { ...L2, material: "plester", color: C, thickness: 0.2 });
  openings(q, false);
  const n1 = b.wall(0, 5.5, 5, 5.5, { ...L2, ...G });
  b.win(n1, 2.2, { style: "tetap", width: 2.4, height: 1.4 });
  b.door(n1, 4.4);
  const n2 = b.wall(5, 0, 5, 5.5, { ...L2, ...G });
  b.door(n2, 2.0);
  b.ceil(0, 0, 14, 9, LEVEL2_Y + 2.65, { material: "gypsum" });
  b.duct(1, 3, 12.2, 3, { y: LEVEL2_Y + 2.2, width: 0.5, height: 0.3 });
  b.roof(0, 0, 14, 9, {
    baseY: LEVEL2_Y + WALL_H2,
    kind: "datar",
    overhang: 0.4,
    material: "bitumen",
    color: "#5d6064",
  });

  b.prop("counter", 2.5, 7.2);
  b.prop("sofa", 1.2, 8.3, { rotation: 90 });
  b.prop("meja", 2.5, 2.7);
  for (const x of [7.2, 9.2, 11.2])
    for (const z of [1.5, 3.3]) {
      b.prop("meja", x, z);
      b.prop("kursi", x, z + 0.75);
    }
  b.prop("lemari", 5.65, 0.5);
  for (const x of [7.2, 9.2, 11.2])
    for (const z of [1.5, 3.3]) {
      b.prop("meja", x, z, { y: LEVEL2_Y });
      b.prop("kursi", x, z + 0.75, { y: LEVEL2_Y });
    }
  b.prop("lemari", 5.65, 0.5, { y: LEVEL2_Y });
  b.prop("meja", 2.5, 2.7, { y: LEVEL2_Y });
  b.prop("lampu", 3.8, 10.2, { y: 0 });
  b.prop("lampu", 10.2, 10.2, { y: 0 });
  b.prop("pohon", -1.2, 9.8, { y: 0 });
  b.prop("pohon", 15.2, 9.8, { y: 0 });
  b.spawn(7, 12, 0);
  return b.els;
}

// ---------- Mal 2 lantai ----------

function mal(): Element[] {
  const b = new Builder();
  const C = "#f3ece2";
  for (const x of [0.3, 8, 12, 20, 24, 31.7])
    for (const z of [0.3, 10, 19.7]) {
      b.foot(x, z, { size: 0.8 });
      b.col(x, z, { size: 0.3 });
      b.col(x, z, { size: 0.3, ...L2 });
    }
  b.slab(0, 0, 32, 20, { finish: "granit", color: "#e3ddd3" });

  const G = { material: "gypsum" as const, thickness: 0.1, color: "#f4f4f1" };
  const GL = { material: "kaca" as const, thickness: 0.08 };
  const perimeter = (o: Partial<WallEl>, front: boolean) => {
    const p = b.box4(0, 0, 32, 20, { material: "plester", color: C, thickness: 0.2, ...o });
    const big = { style: "jendelaBesar" as const, width: 3.0, height: 2.3, sill: 0.25 };
    const small = { style: "jendelaBesar" as const, width: 1.6, height: 2.3, sill: 0.25 };
    const mid = { style: "jendelaBesar" as const, width: 2.0, height: 2.3, sill: 0.25 };
    if (front) {
      b.door(p.front, 10.0, { kind: "double", width: 1.8 });
      b.door(p.front, 16.0, { kind: "double", width: 2.4 });
      b.door(p.front, 22.0, { kind: "double", width: 1.8 });
    }
    b.win(p.front, 4.15, big);
    b.win(p.front, 6.9, small);
    b.win(p.front, 13.4, mid);
    b.win(p.front, 18.6, mid);
    b.win(p.front, 25.1, small);
    b.win(p.front, 27.85, big);
    for (const x of [4, 10, 16, 22, 28]) b.win(p.back, x, { width: 2.0 });
    for (const z of [3.5, 8, 12, 16.5]) {
      b.win(p.left, z, { width: 1.6 });
      b.win(p.right, z, { width: 1.6 });
    }
  };
  const shops = (o: Partial<WallEl>) => {
    for (let x = 0; x < 32; x += 4) {
      if (x > 0) b.wall(x, 0.1, x, 7, { ...G, ...o });
      const f = b.wall(x, 7, x + 4, 7, { ...GL, ...o });
      b.door(f, 2.0, { kind: "sliding", width: 1.8 });
    }
    for (const [x0, x1] of [
      [0, 8],
      [24, 32],
    ]) {
      for (let x = x0; x < x1; x += 4) {
        if (x > x0) b.wall(x, 13, x, 19.9, { ...G, ...o });
        const f = b.wall(x, 13, x + 4, 13, { ...GL, ...o });
        b.door(f, 2.0, { kind: "sliding", width: 1.8 });
      }
      if (x1 < 32) b.wall(x1, 13, x1, 19.9, { ...G, ...o });
    }
    b.wall(24, 13, 24, 19.9, { ...G, ...o });
  };

  perimeter({}, true);
  shops({});
  b.stair(16, 12.5, 180, { width: 3.0 });
  b.slab(0, 0, 32, 20, {
    kind: "dak",
    y: LEVEL2_Y,
    thickness: DAK_T,
    finish: "beton",
    hole: VOID_MALL,
  });
  b.ceil(0, 0, 32, 20, 2.85, { material: "gypsum", hole: VOID_MALL });
  b.duct(1, 8.2, 31, 8.2, { width: 0.6, height: 0.35 });
  b.duct(1, 11.8, 13, 11.8, { width: 0.6, height: 0.35 });
  b.duct(19, 11.8, 31, 11.8, { width: 0.6, height: 0.35 });

  perimeter(L2, false);
  shops(L2);
  const rail = { baseY: LEVEL2_Y, height: 1.1, thickness: 0.05, material: "kaca" as const };
  b.wall(13, 9, 14.5, 9, rail);
  b.wall(17.5, 9, 19, 9, rail);
  b.wall(13, 9, 13, 12.5, rail);
  b.wall(19, 9, 19, 12.5, rail);
  b.wall(13, 12.5, 19, 12.5, rail);
  b.ceil(0, 0, 32, 20, LEVEL2_Y + 2.65, { material: "gypsum", hole: VOID_MALL });
  b.duct(1, 8.2, 31, 8.2, { y: LEVEL2_Y + 2.2, width: 0.6, height: 0.35 });
  b.duct(1, 11.8, 13, 11.8, { y: LEVEL2_Y + 2.2, width: 0.6, height: 0.35 });
  b.duct(19, 11.8, 31, 11.8, { y: LEVEL2_Y + 2.2, width: 0.6, height: 0.35 });
  b.roof(0, 0, 32, 20, {
    baseY: LEVEL2_Y + WALL_H2,
    kind: "datar",
    overhang: 0.5,
    material: "bitumen",
    color: "#5d6064",
  });

  for (const x of [2, 6, 10, 22, 26, 30]) b.prop("counter", x, 2);
  for (const x of [2, 6, 26, 30]) b.prop("counter", x, 17);
  b.prop("meja", 16, 16.5);
  b.prop("sofa", 10.5, 10.5, { rotation: 90 });
  b.prop("sofa", 21.5, 10.5, { rotation: 270 });
  b.prop("pot", 12.2, 12.1);
  b.prop("pot", 19.8, 12.1);
  b.prop("lampu", 10, 17.5);
  b.prop("lampu", 22, 17.5);
  for (const x of [2, 10, 18, 26]) b.prop("counter", x, 2, { y: LEVEL2_Y });
  b.prop("sofa", 10.5, 8.2, { y: LEVEL2_Y });
  b.prop("sofa", 21.5, 8.2, { y: LEVEL2_Y });
  b.spawn(16, 23, 0);
  return b.els;
}

// ---------- Pabrik ----------

function pabrik(): Element[] {
  const b = new Builder();
  for (const x of [0.3, 6, 12, 18, 23.7])
    for (const z of [0.3, 7.5, 14.7]) {
      b.foot(x, z, { size: 0.8 });
      b.col(x, z, { size: 0.25, height: 6.0, material: "baja" });
    }
  b.slab(0, 0, 24, 15, { finish: "beton", color: "#c2c2be", thickness: 0.15 });

  const lo = b.box4(0, 0, 24, 15, {
    height: 3.0,
    thickness: 0.2,
    material: "beton",
    color: "#dfe2e4",
  });
  const up = b.box4(0, 0, 24, 15, {
    baseY: 3.0,
    height: 3.0,
    thickness: 0.12,
    material: "spandek",
    color: "#8fa9bf",
  });
  const roller = { kind: "roller" as const, width: 3.0, height: 2.9 };
  b.door(lo.front, 9, roller);
  b.door(lo.front, 15, roller);
  b.door(lo.front, 3, { width: 1.0 });
  b.door(lo.back, 9, roller);
  b.door(lo.back, 21, { width: 1.0 });
  b.door(lo.left, 12, { width: 1.0 });
  b.door(lo.right, 12, { width: 1.0 });
  const high = { width: 2.4, height: 1.2, sill: 0.9 };
  const narrow = { width: 1.6, height: 1.2, sill: 0.9 };
  for (const x of [3, 9, 15, 21]) {
    b.win(up.front, x, high);
    b.win(up.back, x, high);
  }
  for (const w of [up.left, up.right]) {
    b.win(w, 3.0, high);
    b.win(w, 5.6, narrow);
    b.win(w, 9.4, narrow);
    b.win(w, 12.0, high);
  }
  b.roof(0, 0, 24, 15, {
    baseY: 6.0,
    kind: "pelana",
    pitch: 12,
    overhang: 0.8,
    material: "spandek",
    color: "#6f8fa8",
  });

  const G = { material: "gypsum" as const, thickness: 0.1, color: "#f4f4f1", height: 2.8 };
  const o1 = b.wall(0.1, 10.5, 6, 10.5, G);
  b.door(o1, 4.5);
  const o2 = b.wall(6, 10.5, 6, 14.9, G);
  b.win(o2, 1.3, { width: 1.4 });
  b.win(o2, 3.1, { width: 1.4 });
  b.ceil(0.1, 10.5, 5.9, 4.4, 2.7);

  b.duct(2, 4, 22, 4, { y: 4.6, width: 0.6, height: 0.5, kind: "exhaust" });
  b.duct(8, 4, 8, 11, { y: 4.6, width: 0.5, height: 0.4, kind: "exhaust" });
  b.duct(16, 4, 16, 11, { y: 4.6, width: 0.5, height: 0.4, kind: "fresh" });

  for (const x of [5, 10, 15, 20]) b.prop("mesin", x, 8);
  for (const x of [3, 6.5, 10, 14, 17.5, 21]) b.prop("rak", x, 1.0);
  b.prop("palet", 2, 5.2);
  b.prop("palet", 22, 12.5);
  b.prop("palet", 22.5, 10.6);
  b.prop("meja", 2.5, 12.6);
  b.prop("lemari", 0.55, 13.6, { rotation: 90 });
  b.prop("truk", 9, 19.8, { y: 0, rotation: 180 });
  b.parking(14.5, 19, 10, 5, 1, 4);
  b.prop("lampu", 12.6, 17.6, { y: 0 });
  b.prop("lampu", 0.6, 16.4, { y: 0 });
  b.prop("pohon", 25.6, 17, { y: 0 });
  b.spawn(3, 19.5, 0);
  return b.els;
}

export const TEMPLATES: Record<string, () => Element[]> = {
  rumah,
  parkir,
  kantor,
  mal,
  pabrik,
};

export function buildTemplate(type: string): Element[] {
  return (TEMPLATES[type] ?? rumah)();
}
