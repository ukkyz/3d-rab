import * as THREE from "three";
import { clamp } from "@/lib/format";
import type {
  CeilingEl,
  ColumnEl,
  DoorEl,
  DuctEl,
  Element,
  FootingEl,
  ParkingEl,
  PropEl,
  RoofEl,
  SlabEl,
  SlabFinish,
  SpawnEl,
  StairEl,
  Vec2,
  WallEl,
  WallMaterial,
  WindowEl,
} from "@/lib/types";
import { COLORED, getTexture, TILE } from "./textures";

export interface BuildCtx {
  mats: Map<string, THREE.Material>;
  texs: Map<string, THREE.Texture>;
  accent: string;
  walk: boolean;
  cutaway: boolean;
  level: number;
  idx?: number;
}

// ---------- Utilitas geometri ----------

/** Box dengan UV yang diskalakan ke ukuran dunia (agar tekstur tidak melar). */
export function boxGeo(
  w: number,
  h: number,
  d: number,
  tu = 0,
  tv = 0,
  ox = 0,
  oz = 0,
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (tu > 0 && tv > 0) {
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const su = [d, d, w, w, w, w];
    const sv = [h, h, d, d, h, h];
    for (let f = 0; f < 6; f++)
      for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        const top = f === 2 || f === 3;
        uv.setXY(
          k,
          (uv.getX(k) * su[f]) / tu + (top ? ox / tu : 0),
          (uv.getY(k) * sv[f]) / tv - (top ? oz / tv : 0),
        );
      }
    uv.needsUpdate = true;
  }
  return geo;
}

function M(ctx: BuildCtx, key: string, make: () => THREE.Material): THREE.Material {
  let m = ctx.mats.get(key);
  if (!m) {
    m = make();
    ctx.mats.set(key, m);
  }
  return m;
}

function solid(
  ctx: BuildCtx,
  key: string,
  color: string,
  tex?: string,
  opts: THREE.MeshStandardMaterialParameters = {},
): THREE.Material {
  return M(
    ctx,
    key,
    () =>
      new THREE.MeshStandardMaterial({
        color: tex && COLORED.has(tex) ? "#ffffff" : color,
        map: tex ? getTexture(ctx.texs, tex, color) : null,
        roughness: 0.88,
        metalness: 0,
        ...opts,
      }),
  );
}

function glassMat(ctx: BuildCtx): THREE.Material {
  return M(
    ctx,
    "glass",
    () =>
      new THREE.MeshStandardMaterial({
        color: "#bfe3f2",
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      }),
  );
}

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  id?: string,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (id) m.userData.elementId = id;
  return m;
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  id?: string,
  tu = 0,
  tv = 0,
  ox = 0,
  oz = 0,
): THREE.Mesh {
  return mesh(boxGeo(w, h, d, tu, tv, ox, oz), mat, x, y, z, id);
}

// ---------- Dinding & bukaan ----------

export function wallFrame(w: { a: Vec2; b: Vec2 }) {
  const dx = w.b.x - w.a.x;
  const dz = w.b.z - w.a.z;
  const len = Math.hypot(dx, dz);
  return {
    len,
    ux: len ? dx / len : 1,
    uz: len ? dz / len : 0,
    ang: -Math.atan2(dz, dx),
  };
}

export function openingCenter(w: WallEl, o: { t: number; width: number }) {
  const len = wallFrame(w).len;
  const half = Math.min(o.width / 2, len / 2);
  return clamp(o.t * len, half, len - half);
}

export interface Piece {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Potongan dinding padat setelah dikurangi lubang pintu dan jendela. */
export function wallPieces(w: WallEl, openings: (DoorEl | WindowEl)[]): Piece[] {
  const len = wallFrame(w).len;
  const H = w.height;
  const out: Piece[] = [];
  if (len < 0.01) return out;
  const ops = openings
    .map((o) => {
      const c = openingCenter(w, o);
      const sill = o.type === "window" ? clamp(o.sill, 0, H) : 0;
      return { l: c - o.width / 2, r: c + o.width / 2, sill, top: Math.min(H, sill + o.height) };
    })
    .sort((a, b) => a.l - b.l);
  let cur = 0;
  const add = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 > 0.004 && y1 - y0 > 0.004) out.push({ x0, x1, y0, y1 });
  };
  for (const p of ops) {
    const l = Math.max(cur, p.l);
    const r = Math.max(l, p.r);
    add(cur, l, 0, H);
    add(l, r, 0, p.sill);
    add(l, r, p.top, H);
    cur = Math.max(cur, r);
  }
  add(cur, len, 0, H);
  return out;
}

function wallTex(m: WallMaterial): string | undefined {
  switch (m) {
    case "bata":
      return "brick";
    case "bataRingan":
      return "block";
    case "beton":
      return "concrete";
    case "spandek":
      return "spandek";
    default:
      return undefined;
  }
}

function wallMat(w: WallEl, ctx: BuildCtx): THREE.Material {
  if (w.material === "kaca") return glassMat(ctx);
  const tex = wallTex(w.material);
  const metal = w.material === "spandek";
  return solid(ctx, `wall:${w.material}:${w.color}`, w.color, tex, {
    roughness: metal ? 0.5 : 0.92,
    metalness: metal ? 0.3 : 0,
  });
}

function buildWall(w: WallEl, ops: (DoorEl | WindowEl)[], ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  const { len, ang } = wallFrame(w);
  g.position.set(w.a.x, w.baseY, w.a.z);
  g.rotation.y = ang;
  const mat = wallMat(w, ctx);
  const [tu, tv] = TILE[wallTex(w.material) ?? ""] ?? [0, 0];
  const n = ctx.idx ?? 0;
  ctx.idx = n + 1;
  const eps = (n % 7) * 0.0007;
  for (const p of wallPieces(w, ops)) {
    const y1 = p.y1 >= w.height ? p.y1 - eps : p.y1;
    g.add(
      box(p.x1 - p.x0, y1 - p.y0, w.thickness, mat, (p.x0 + p.x1) / 2, (p.y0 + y1) / 2, 0, w.id, tu, tv),
    );
  }
  void len;
  return g;
}

function aluMat(ctx: BuildCtx) {
  return solid(ctx, "alu", "#9aa0a6", undefined, { roughness: 0.4, metalness: 0.6 });
}

function glassPanel(
  ctx: BuildCtx,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  id: string,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  const pane = box(w - 0.08, h - 0.08, 0.015, glassMat(ctx), 0, 0, 0, id);
  pane.castShadow = false;
  const alu = aluMat(ctx);
  const f = 0.04;
  grp.add(
    pane,
    box(w, f, 0.035, alu, 0, h / 2 - f / 2, 0, id),
    box(w, f, 0.035, alu, 0, -h / 2 + f / 2, 0, id),
    box(f, h, 0.035, alu, -w / 2 + f / 2, 0, 0, id),
    box(f, h, 0.035, alu, w / 2 - f / 2, 0, 0, id),
  );
  return grp;
}

function buildDoor(d: DoorEl, w: WallEl, ctx: BuildCtx): THREE.Group {
  const { ux, uz, ang } = wallFrame(w);
  const c = openingCenter(w, d);
  const g = new THREE.Group();
  g.position.set(w.a.x + ux * c, w.baseY + d.sill, w.a.z + uz * c);
  g.rotation.y = ang;
  const depth = w.thickness + 0.04;
  const fw = 0.05;
  const frame = solid(ctx, "doorFrame", "#7a5a3c", undefined, { roughness: 0.7 });
  const alu = aluMat(ctx);
  const add = (o: THREE.Object3D) => {
    g.add(o);
    return o;
  };
  add(box(fw, d.height, depth, frame, -d.width / 2 + fw / 2, d.height / 2, 0, d.id));
  add(box(fw, d.height, depth, frame, d.width / 2 - fw / 2, d.height / 2, 0, d.id));
  add(box(d.width, fw, depth, frame, 0, d.height - fw / 2, 0, d.id));
  const iw = d.width - 2 * fw;
  const ih = d.height - fw;
  const side = d.flip ? 1 : -1;

  if (d.kind === "single" || d.kind === "double") {
    const leafMat = solid(ctx, "doorLeaf", "#a67c52", "wood", { roughness: 0.6 });
    const open = d.open ? 1.35 : 0;
    const leaves =
      d.kind === "single"
        ? [{ hx: -iw / 2, dir: 1, lw: iw }]
        : [
            { hx: -iw / 2, dir: 1, lw: iw / 2 - 0.005 },
            { hx: iw / 2, dir: -1, lw: iw / 2 - 0.005 },
          ];
    for (const l of leaves) {
      const pivot = new THREE.Group();
      pivot.position.set(l.hx, 0, 0);
      pivot.rotation.y = -side * open * l.dir;
      pivot.add(box(l.lw, ih, 0.04, leafMat, (l.dir * l.lw) / 2, ih / 2, 0, d.id, 1.2, 1.2));
      pivot.add(box(0.12, 0.03, 0.1, alu, l.dir * (l.lw - 0.1), ih * 0.48, 0, d.id));
      add(pivot);
    }
  } else if (d.kind === "sliding") {
    const pw = iw / 2 + 0.04;
    add(glassPanel(ctx, pw, ih, -iw / 4, ih / 2, -0.025, d.id));
    add(glassPanel(ctx, pw, ih, d.open ? -iw / 4 + 0.1 : iw / 4, ih / 2, 0.025, d.id));
  } else {
    const col = d.kind === "garage" ? "#efe9df" : "#8d99a6";
    const mat = solid(ctx, `doorSlat:${col}`, col, "slats", {
      roughness: 0.6,
      metalness: d.kind === "roller" ? 0.4 : 0.1,
    });
    if (d.open) {
      const L = Math.min(iw, 2.2);
      const zc = side * (L / 2 + 0.05);
      add(box(iw, 0.05, L, mat, 0, d.height - 0.12, zc, d.id, 1, 1));
      add(box(0.05, 0.05, L + 0.1, alu, -iw / 2 + 0.03, d.height - 0.12, zc, d.id));
      add(box(0.05, 0.05, L + 0.1, alu, iw / 2 - 0.03, d.height - 0.12, zc, d.id));
    } else {
      add(box(iw, ih, 0.05, mat, 0, ih / 2, 0, d.id, 1, 1));
    }
  }
  return g;
}

function buildWindow(wn: WindowEl, w: WallEl, ctx: BuildCtx): THREE.Group {
  const { ux, uz, ang } = wallFrame(w);
  const c = openingCenter(w, wn);
  const g = new THREE.Group();
  g.position.set(w.a.x + ux * c, w.baseY + wn.sill, w.a.z + uz * c);
  g.rotation.y = ang;
  const depth = w.thickness + 0.03;
  const fw = 0.05;
  const alu = aluMat(ctx);
  const add = (o: THREE.Object3D) => {
    g.add(o);
    return o;
  };
  add(box(wn.width, fw, depth, alu, 0, fw / 2, 0, wn.id));
  add(box(wn.width, fw, depth, alu, 0, wn.height - fw / 2, 0, wn.id));
  add(box(fw, wn.height, depth, alu, -wn.width / 2 + fw / 2, wn.height / 2, 0, wn.id));
  add(box(fw, wn.height, depth, alu, wn.width / 2 - fw / 2, wn.height / 2, 0, wn.id));
  const iw = wn.width - 2 * fw;
  const ih = wn.height - 2 * fw;
  const pane = box(iw, ih, 0.02, glassMat(ctx), 0, wn.height / 2, 0, wn.id);
  pane.castShadow = false;
  add(pane);
  const mv = (x: number, y: number, ww: number, hh: number) =>
    add(box(ww, hh, depth * 0.6, alu, x, y, 0, wn.id));
  if (wn.style === "geser") mv(0, wn.height / 2, 0.04, ih);
  else if (wn.style === "biasa") {
    mv(0, wn.height / 2, 0.04, ih);
    mv(0, fw + ih * 0.72, iw, 0.04);
  } else if (wn.style === "jendelaBesar") {
    const n = Math.max(1, Math.round(iw / 1.2));
    for (let i = 1; i < n; i++) mv(-iw / 2 + (iw * i) / n, wn.height / 2, 0.04, ih);
    mv(0, fw + ih * 0.7, iw, 0.04);
  }
  return g;
}

// ---------- Pelat, atap, plafon ----------

export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** Membagi pelat menjadi beberapa persegi di sekeliling lubang (void). */
export function rects(w: number, d: number, hole?: Rect | null): Rect[] {
  if (!hole || hole.w <= 0 || hole.d <= 0) return [{ x: 0, z: 0, w, d }];
  const hx0 = clamp(hole.x, 0, w);
  const hx1 = clamp(hole.x + hole.w, 0, w);
  const hz0 = clamp(hole.z, 0, d);
  const hz1 = clamp(hole.z + hole.d, 0, d);
  if (hx1 - hx0 < 0.01 || hz1 - hz0 < 0.01) return [{ x: 0, z: 0, w, d }];
  return [
    { x: 0, z: 0, w: hx0, d },
    { x: hx1, z: 0, w: w - hx1, d },
    { x: hx0, z: 0, w: hx1 - hx0, d: hz0 },
    { x: hx0, z: hz1, w: hx1 - hx0, d: d - hz1 },
  ].filter((r) => r.w > 0.004 && r.d > 0.004);
}

function finishTex(f: SlabFinish): string | undefined {
  switch (f) {
    case "keramik":
      return "tile";
    case "granit":
      return "granite";
    case "beton":
      return "concrete";
    case "aspal":
      return "asphalt";
    case "rumput":
      return "grass";
    case "paving":
      return "paving";
    default:
      return undefined;
  }
}

function buildSlab(s: SlabEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  const tex = finishTex(s.finish);
  const [tu, tv] = TILE[tex ?? ""] ?? [0, 0];
  const mat = solid(ctx, `slab:${s.finish}:${s.color}`, s.color, tex, {
    roughness: s.finish === "keramik" || s.finish === "granit" ? 0.45 : 0.9,
  });
  for (const r of rects(s.w, s.d, s.hole))
    g.add(
      box(r.w, s.thickness, r.d, mat, r.x + r.w / 2, -s.thickness / 2, r.z + r.d / 2, s.id, tu, tv, r.x, r.z),
    );
  return g;
}

function triGeo(x: number, half: number, h: number, shed: boolean): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const v = shed
    ? [x, 0, -half, x, 0, half, x, h, -half]
    : [x, 0, -half, x, 0, half, x, h, 0];
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex([0, 1, 2]);
  geo.computeVertexNormals();
  return geo;
}

function buildRoof(r: RoofEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(r.x + r.w / 2, r.baseY, r.z + r.d / 2);
  const tex =
    r.material === "genteng"
      ? "genteng"
      : r.material === "spandek"
        ? "spandek"
        : r.material === "metal"
          ? "metal"
          : undefined;
  const [tu, tv] = TILE[tex ?? ""] ?? [0, 0];
  const mat = solid(ctx, `roof:${r.material}:${r.color}`, r.color, tex, {
    roughness: 0.7,
    metalness: r.material === "metal" || r.material === "spandek" ? 0.35 : 0,
  });
  const gable = solid(ctx, "gable", "#e9e2d6", undefined, { side: THREE.DoubleSide });
  const th = (clamp(r.pitch, 0, 60) * Math.PI) / 180;
  const tan = Math.tan(th);
  const cos = Math.cos(th) || 1;
  const o = Math.max(0, r.overhang);
  const W = r.w + 2 * o;
  const t = 0.06;
  const add = (m: THREE.Object3D) => {
    m.userData.elementId = r.id;
    g.add(m);
  };
  if (r.kind === "pelana") {
    const sl = (r.d / 2 + o) / cos;
    for (const s of [1, -1]) {
      const m = box(W, t, sl, mat, 0, (tan * (r.d / 2 - o)) / 2 + t / 2, (s * (r.d / 2 + o)) / 2, r.id, tu, tv);
      m.rotation.x = s * th;
      add(m);
      add(mesh(triGeo((s * r.w) / 2, r.d / 2, (tan * r.d) / 2, false), gable, 0, 0, 0, r.id));
    }
    add(box(W, 0.08, 0.3, mat, 0, (tan * r.d) / 2 + 0.05, 0, r.id));
  } else if (r.kind === "miring") {
    const sl = (r.d + 2 * o) / cos;
    const m = box(W, t, sl, mat, 0, (tan * r.d) / 2 + t / 2, 0, r.id, tu, tv);
    m.rotation.x = th;
    add(m);
    for (const s of [1, -1])
      add(mesh(triGeo((s * r.w) / 2, r.d / 2, tan * r.d, true), gable, 0, 0, 0, r.id));
    add(box(r.w, tan * r.d, 0.1, gable, 0, (tan * r.d) / 2, -r.d / 2, r.id));
  } else {
    add(box(W, 0.12, r.d + 2 * o, mat, 0, 0.06, 0, r.id, tu, tv));
    const pm = solid(ctx, "parapet", "#d9d4cc");
    const ph = 0.3;
    add(box(r.w, ph, 0.12, pm, 0, 0.12 + ph / 2, -r.d / 2 + 0.06, r.id));
    add(box(r.w, ph, 0.12, pm, 0, 0.12 + ph / 2, r.d / 2 - 0.06, r.id));
    add(box(0.12, ph, r.d, pm, -r.w / 2 + 0.06, 0.12 + ph / 2, 0, r.id));
    add(box(0.12, ph, r.d, pm, r.w / 2 - 0.06, 0.12 + ph / 2, 0, r.id));
  }
  return g;
}

function buildCeiling(c: CeilingEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(c.x, c.y, c.z);
  const mat =
    c.material === "triplek"
      ? solid(ctx, "ceil:triplek", "#e6cfa8", "wood", { roughness: 0.8 })
      : solid(ctx, "ceil:gypsum", "#f7f7f4");
  for (const r of rects(c.w, c.d, c.hole))
    g.add(box(r.w, 0.02, r.d, mat, r.x + r.w / 2, 0, r.z + r.d / 2, c.id, 1.2, 1.2, r.x, r.z));
  return g;
}

// ---------- Kolom, pondasi, saluran, tangga ----------

function buildColumn(c: ColumnEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(c.x, c.baseY, c.z);
  if (c.material === "beton") {
    g.add(box(c.size, c.height, c.size, solid(ctx, "col:beton", "#bdbdb9", "concrete"), 0, c.height / 2, 0, c.id, 2, 2));
  } else {
    const m = solid(ctx, "col:baja", "#5b6670", undefined, { metalness: 0.6, roughness: 0.45 });
    const s = c.size;
    g.add(
      box(s, c.height, 0.02, m, 0, c.height / 2, s / 2 - 0.01, c.id),
      box(s, c.height, 0.02, m, 0, c.height / 2, -s / 2 + 0.01, c.id),
      box(0.02, c.height, s, m, 0, c.height / 2, 0, c.id),
    );
  }
  return g;
}

function buildFooting(f: FootingEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(f.x, 0, f.z);
  if (ctx.walk) return g;
  // Tanah tidak menulis depth, sehingga pondasi di bawah tanah tetap terlihat (tembus tanah)
  // tetapi tetap tertutup dinding dan pelat di atasnya.
  const xm = M(
    ctx,
    "xray",
    () =>
      new THREE.MeshBasicMaterial({
        color: "#7b8794",
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
  );
  const lm = M(
    ctx,
    "xrayLine",
    () => new THREE.LineBasicMaterial({ color: "#4b5563", transparent: true, opacity: 0.9 }),
  );
  const padGeo = boxGeo(f.size, f.depth, f.size);
  const pad = new THREE.Mesh(padGeo, xm);
  pad.position.y = -f.depth / 2 + 0.02;
  pad.renderOrder = 5;
  pad.userData.elementId = f.id;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(padGeo), lm);
  edges.position.copy(pad.position);
  edges.renderOrder = 6;
  const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.0, 10), xm);
  pile.position.y = -f.depth - 1.0;
  pile.renderOrder = 5;
  pile.userData.elementId = f.id;
  g.add(pad, edges, pile);
  return g;
}

function buildDuct(d: DuctEl, ctx: BuildCtx): THREE.Group {
  const { len, ang } = wallFrame(d);
  const g = new THREE.Group();
  g.position.set(d.a.x, d.y, d.a.z);
  g.rotation.y = ang;
  const color = d.kind === "saluran" ? "#c9ced2" : d.kind === "exhaust" ? "#9aa3ab" : "#8fb8d8";
  const mat = solid(ctx, `duct:${d.kind}`, color, "galv", { metalness: 0.55, roughness: 0.45 });
  const fm = solid(ctx, "ductFlange", "#8b939a", undefined, { metalness: 0.6, roughness: 0.4 });
  g.add(box(len, d.height, d.width, mat, len / 2, d.height / 2, 0, d.id, 1.2, 1.2));
  for (let x = 1.2; x < len - 0.3; x += 1.2)
    g.add(box(0.03, d.height + 0.04, d.width + 0.04, fm, x, d.height / 2, 0, d.id));
  const gm = solid(ctx, "grille", "#3b4046", "slats", { metalness: 0.3 });
  g.add(
    box(0.04, d.height * 0.8, d.width * 0.8, gm, 0, d.height / 2, 0, d.id, 1, 1),
    box(0.04, d.height * 0.8, d.width * 0.8, gm, len, d.height / 2, 0, d.id, 1, 1),
  );
  for (let x = 0.6; x < len; x += 2.4)
    g.add(box(0.02, 0.5, 0.02, fm, x, d.height + 0.25, 0, d.id));
  return g;
}

function buildStairs(s: StairEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.x, s.baseY, s.z);
  g.rotation.y = (s.rotation * Math.PI) / 180;
  const n = Math.max(2, Math.round(s.rise / 0.19));
  const hs = s.rise / n;
  const run = s.length / n;
  const mat = solid(ctx, "stairs", "#c9c5bd", "concrete");
  for (let i = 0; i < n; i++)
    g.add(box(s.width, (i + 1) * hs, run, mat, 0, ((i + 1) * hs) / 2, (i + 0.5) * run, s.id, 2, 2));
  const rm = solid(ctx, "rail", "#6b7278", undefined, { metalness: 0.5, roughness: 0.5 });
  const L = Math.hypot(s.length, s.rise);
  const pitch = Math.atan2(s.rise, s.length);
  for (const sx of [-1, 1]) {
    const x = sx * (s.width / 2 - 0.03);
    const rail = box(0.04, 0.04, L, rm, x, s.rise / 2 + 0.9, s.length / 2, s.id);
    rail.rotation.x = -pitch;
    g.add(rail);
    for (const f of [0.05, 0.5, 0.95])
      g.add(box(0.04, 0.9, 0.04, rm, x, f * s.rise + 0.45, f * s.length, s.id));
  }
  return g;
}

// ---------- Parkir & properti ----------

const CAR_COLORS = ["#d9534f", "#3f6fb5", "#e9e6df", "#4c9a6a", "#555b63", "#e0a53a", "#8a6fb0"];

function carGroup(ctx: BuildCtx, color: string, id: string): THREE.Group {
  const g = new THREE.Group();
  const body = solid(ctx, `car:${color}`, color, undefined, { roughness: 0.35, metalness: 0.3 });
  const glassC = solid(ctx, "carGlass", "#26323d", undefined, { roughness: 0.1, metalness: 0.5 });
  const tire = solid(ctx, "tire", "#1f2124");
  g.add(
    box(1.8, 0.55, 4.2, body, 0, 0.55, 0, id),
    box(1.6, 0.5, 2.1, glassC, 0, 1.05, -0.25, id),
    box(1.62, 0.06, 2.0, body, 0, 1.32, -0.25, id),
  );
  for (const [x, z] of [
    [-0.85, 1.35],
    [0.85, 1.35],
    [-0.85, -1.35],
    [0.85, -1.35],
  ]) {
    const w = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14), tire, x, 0.33, z, id);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  return g;
}

function buildParking(p: ParkingEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  const asphalt = solid(ctx, "parkingAsphalt", "#45474a", "asphalt");
  const line = solid(ctx, "parkingLine", "#f4f4f0");
  g.add(box(p.w, 0.05, p.d, asphalt, p.w / 2, 0.025, p.d / 2, p.id, 2, 2));
  const rows = Math.max(1, Math.round(p.rows));
  const cols = Math.max(1, Math.round(p.cols));
  const depth = Math.min(5, p.d / rows);
  const aisle = rows > 1 ? Math.max(0, (p.d - rows * depth) / (rows - 1)) : 0;
  const sw = p.w / cols;
  for (let j = 0; j < rows; j++) {
    const z0 = j * (depth + aisle);
    g.add(
      box(p.w, 0.012, 0.1, line, p.w / 2, 0.056, z0 + 0.05, p.id),
      box(p.w, 0.012, 0.1, line, p.w / 2, 0.056, z0 + depth - 0.05, p.id),
    );
    for (let i = 0; i <= cols; i++)
      g.add(
        box(0.1, 0.012, depth, line, clamp(i * sw, 0.05, p.w - 0.05), 0.056, z0 + depth / 2, p.id),
      );
    if (p.cars)
      for (let i = 0; i < cols; i++)
        if ((i + j * 2) % 3 !== 2) {
          const car = carGroup(ctx, CAR_COLORS[(i * 5 + j * 3) % CAR_COLORS.length], p.id);
          car.position.set(i * sw + sw / 2, 0.05, z0 + depth / 2);
          car.rotation.y = j % 2 ? Math.PI : 0;
          g.add(car);
        }
  }
  return g;
}

function buildProp(p: PropEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = (p.rotation * Math.PI) / 180;
  const id = p.id;
  const B = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
    g.add(box(w, h, d, mat, x, y, z, id));
  const cyl = (r1: number, r2: number, h: number, mat: THREE.Material, x: number, y: number, z: number) =>
    g.add(mesh(new THREE.CylinderGeometry(r1, r2, h, 16), mat, x, y, z, id));
  const sph = (r: number, mat: THREE.Material, x: number, y: number, z: number) =>
    g.add(mesh(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z, id));
  const col = solid(ctx, `prop:${p.kind}:${p.color}`, p.color, undefined, { roughness: 0.7 });
  const dark = solid(ctx, "propDark", "#2f3338", undefined, { roughness: 0.6 });
  const metal = solid(ctx, "propMetal", "#9aa0a6", undefined, { metalness: 0.6, roughness: 0.4 });
  const wood = solid(ctx, "propWood", "#b98a5e", "wood", { roughness: 0.7 });
  const green = solid(ctx, "propGreen", "#5f9a52", undefined, { roughness: 0.95 });
  const white = solid(ctx, "propWhite", "#f3f1ec");

  switch (p.kind) {
    case "mobil":
      g.add(carGroup(ctx, p.color, id));
      break;
    case "truk": {
      const paint = solid(ctx, `car:${p.color}`, p.color, undefined, { roughness: 0.4, metalness: 0.3 });
      B(2.2, 1.9, 1.7, paint, 0, 1.45, -2.4);
      B(2.0, 0.7, 0.05, dark, 0, 1.9, -3.26);
      B(2.3, 2.3, 4.4, white, 0, 1.75, 0.75);
      B(2.0, 0.3, 6.4, dark, 0, 0.6, -0.2);
      for (const z of [-2.4, 0.6, 1.9])
        for (const x of [-1.0, 1.0]) {
          const w = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14), dark, x, 0.45, z, id);
          w.rotation.z = Math.PI / 2;
          g.add(w);
        }
      break;
    }
    case "meja":
      B(1.4, 0.05, 0.7, wood, 0, 0.74, 0);
      for (const x of [-0.65, 0.65]) for (const z of [-0.3, 0.3]) B(0.05, 0.72, 0.05, dark, x, 0.36, z);
      break;
    case "kursi":
      B(0.45, 0.06, 0.45, col, 0, 0.45, 0);
      B(0.45, 0.45, 0.05, col, 0, 0.72, -0.2);
      for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) B(0.04, 0.42, 0.04, dark, x, 0.21, z);
      break;
    case "lemari":
      B(1.2, 2.0, 0.5, col, 0, 1.0, 0);
      B(0.02, 1.9, 0.01, dark, 0, 1.0, 0.256);
      break;
    case "rak": {
      for (const x of [-1.3, 1.3]) for (const z of [-0.4, 0.4]) B(0.06, 2.4, 0.06, col, x, 1.2, z);
      for (const y of [0.3, 1.2, 2.1]) B(2.7, 0.04, 0.9, col, 0, y, 0);
      for (const [x, y] of [
        [-0.8, 0.6],
        [0.3, 0.65],
        [0.9, 1.5],
        [-0.4, 1.55],
        [0.1, 2.4],
      ])
        B(0.7, 0.5, 0.7, solid(ctx, "cardboard", "#c8a97e"), x, y, 0);
      break;
    }
    case "mesin":
      B(2.4, 1.1, 1.3, col, 0, 0.55, 0);
      B(1.2, 0.7, 1.0, col, -0.4, 1.45, 0);
      B(0.5, 0.6, 0.08, dark, 0.7, 1.4, 0.55);
      cyl(0.25, 0.25, 0.9, metal, 0.75, 1.55, -0.2);
      break;
    case "pohon":
      cyl(0.1, 0.14, 1.6, solid(ctx, "trunk", "#7a5a3c"), 0, 0.8, 0);
      sph(1.0, col, 0, 2.4, 0);
      sph(0.7, col, 0.55, 2.0, 0.3);
      sph(0.65, col, -0.5, 2.1, -0.25);
      break;
    case "lampu": {
      cyl(0.05, 0.07, 3.6, dark, 0, 1.8, 0);
      B(0.6, 0.05, 0.05, dark, 0.25, 3.55, 0);
      const lamp = solid(ctx, `lamp:${p.color}`, p.color, undefined, {
        emissive: new THREE.Color(p.color),
        emissiveIntensity: 0.7,
      });
      B(0.3, 0.08, 0.18, lamp, 0.5, 3.5, 0);
      break;
    }
    case "sofa":
      B(2.0, 0.4, 0.85, col, 0, 0.2, 0);
      B(2.0, 0.5, 0.2, col, 0, 0.6, -0.325);
      B(0.2, 0.6, 0.85, col, -0.9, 0.3, 0);
      B(0.2, 0.6, 0.85, col, 0.9, 0.3, 0);
      break;
    case "kasur":
      B(1.6, 0.3, 2.0, wood, 0, 0.15, 0);
      B(1.56, 0.2, 1.96, col, 0, 0.4, 0);
      B(0.6, 0.12, 0.35, white, 0, 0.56, -0.7);
      B(1.6, 0.9, 0.08, wood, 0, 0.45, -1.0);
      break;
    case "counter":
      B(2.0, 0.95, 0.6, col, 0, 0.475, 0);
      B(2.1, 0.05, 0.7, dark, 0, 0.975, 0);
      break;
    case "palet":
      B(1.2, 0.14, 1.0, wood, 0, 0.07, 0);
      B(1.0, 0.7, 0.85, solid(ctx, "cardboard", "#c8a97e"), 0, 0.49, 0);
      break;
    case "palang":
      B(0.2, 1.1, 0.2, dark, 0, 0.55, 0);
      for (let i = 0; i < 6; i++) B(0.6, 0.1, 0.08, i % 2 ? white : col, 0.3 + i * 0.6, 1.0, 0);
      break;
    case "pot":
      cyl(0.35, 0.25, 0.5, col, 0, 0.25, 0);
      sph(0.45, green, 0, 0.85, 0);
      break;
  }
  return g;
}

function buildSpawn(s: SpawnEl, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = (s.rotation * Math.PI) / 180;
  if (ctx.walk) return g;
  const m = M(ctx, "spawn", () => new THREE.MeshBasicMaterial({ color: ctx.accent }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 28), m);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 14), m);
  cone.rotation.x = -Math.PI / 2;
  cone.position.set(0, 0.14, -0.72);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.7, 6, 12), m);
  body.position.y = 0.6;
  for (const o of [ring, cone, body]) {
    o.userData.elementId = s.id;
    g.add(o);
  }
  return g;
}

// ---------- Perakitan ----------

export function levelOf(e: Element): number {
  switch (e.type) {
    case "wall":
    case "column":
      return e.baseY > 2 ? 2 : 1;
    case "slab":
      return e.y > 2 ? 2 : 1;
    case "ceiling":
      return e.y > 4 ? 2 : 1;
    case "roof":
      return e.baseY > 2 ? 2 : 1;
    case "duct":
      return e.y > 3.5 ? 2 : 1;
    case "prop":
    case "spawn":
      return e.y > 2 ? 2 : 1;
    default:
      return 1;
  }
}

/** Mode potongan: menyembunyikan atap, plafon, dan elemen lantai 2 saat mengedit lantai 1. */
export function hiddenByCutaway(e: Element, cutaway: boolean, level: number): boolean {
  if (!cutaway) return false;
  if (e.type === "roof") return true;
  if (e.type === "ceiling") return level === 1 || e.y > 4;
  return level === 1 && levelOf(e) === 2;
}

export function buildElement(e: Element, ctx: BuildCtx): THREE.Group | null {
  let g: THREE.Group | null = null;
  switch (e.type) {
    case "wall":
      g = buildWall(e, (ctx as BuildCtx & { ops?: Map<string, (DoorEl | WindowEl)[]> }).ops?.get(e.id) ?? [], ctx);
      break;
    case "door": {
      const w = (ctx as BuildCtx & { walls?: Map<string, WallEl> }).walls?.get(e.wallId);
      if (w) g = buildDoor(e, w, ctx);
      break;
    }
    case "window": {
      const w = (ctx as BuildCtx & { walls?: Map<string, WallEl> }).walls?.get(e.wallId);
      if (w) g = buildWindow(e, w, ctx);
      break;
    }
    case "slab":
      g = buildSlab(e, ctx);
      break;
    case "roof":
      g = buildRoof(e, ctx);
      break;
    case "ceiling":
      g = buildCeiling(e, ctx);
      break;
    case "column":
      g = buildColumn(e, ctx);
      break;
    case "footing":
      g = buildFooting(e, ctx);
      break;
    case "duct":
      g = buildDuct(e, ctx);
      break;
    case "stairs":
      g = buildStairs(e, ctx);
      break;
    case "parking":
      g = buildParking(e, ctx);
      break;
    case "prop":
      g = buildProp(e, ctx);
      break;
    case "spawn":
      g = buildSpawn(e, ctx);
      break;
  }
  if (g) g.userData.elementId = e.id;
  return g;
}

export function buildScene(els: Element[], ctx: BuildCtx): THREE.Group {
  const root = new THREE.Group();
  const walls = new Map<string, WallEl>();
  const ops = new Map<string, (DoorEl | WindowEl)[]>();
  for (const e of els) {
    if (e.type === "wall") walls.set(e.id, e);
    else if (e.type === "door" || e.type === "window") {
      const a = ops.get(e.wallId) ?? [];
      a.push(e);
      ops.set(e.wallId, a);
    }
  }
  const c = { ...ctx, walls, ops } as BuildCtx & {
    walls: Map<string, WallEl>;
    ops: Map<string, (DoorEl | WindowEl)[]>;
  };
  const hiddenWalls = new Set<string>();
  for (const e of els)
    if (e.type === "wall" && hiddenByCutaway(e, ctx.cutaway, ctx.level)) hiddenWalls.add(e.id);
  for (const e of els) {
    if (hiddenByCutaway(e, ctx.cutaway, ctx.level)) continue;
    if ((e.type === "door" || e.type === "window") && hiddenWalls.has(e.wallId)) continue;
    const g = buildElement(e, c);
    if (g) root.add(g);
  }
  return root;
}

export function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}
