import * as THREE from "three";
import { clamp } from "@/lib/format";
import { EYE } from "@/lib/types";
import type { Element, PropKind, WallEl } from "@/lib/types";
import { type Rect, wallFrame, wallPieces } from "./builder";

interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  y0: number;
  y1: number;
  r: number;
}
interface Circ {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}
interface SlabTop {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  hole?: Rect | null;
}
interface Ramp {
  x: number;
  z: number;
  baseY: number;
  width: number;
  length: number;
  rise: number;
  sin: number;
  cos: number;
}

const PROP_R: Partial<Record<PropKind, number>> = {
  mobil: 1.0,
  truk: 1.25,
  lemari: 0.6,
  rak: 1.3,
  mesin: 1.3,
  pohon: 0.3,
  counter: 1.0,
  palet: 0.7,
  sofa: 1.0,
  kasur: 1.0,
  meja: 0.6,
  palang: 0.3,
  pot: 0.4,
};

const R = 0.28; // radius pemain

export class Walker {
  pos = new THREE.Vector3(0, 0, 0);
  yaw = 0;
  pitch = 0;
  vy = 0;
  grounded = true;
  collide = true;
  keys = new Set<string>();
  avatar: THREE.Group;
  light: THREE.PointLight;

  private segs: Seg[] = [];
  private circs: Circ[] = [];
  private slabs: SlabTop[] = [];
  private ramps: Ramp[] = [];

  constructor(scene: THREE.Scene, accent: string) {
    this.avatar = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.6 });
    const skin = new THREE.MeshStandardMaterial({ color: "#e8b796", roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: "#3b3f46", roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 14), bodyMat);
    body.position.y = 0.98;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), skin);
    head.position.y = 1.56;
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.45, 4, 10), dark);
    legs.position.y = 0.4;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), dark);
    nose.position.set(0, 1.56, -0.17);
    for (const m of [body, head, legs, nose]) {
      m.castShadow = true;
      this.avatar.add(m);
    }
    this.avatar.visible = false;
    this.light = new THREE.PointLight(0xffffff, 0, 16, 1.4);
    scene.add(this.avatar, this.light);
  }

  setAccent(accent: string) {
    const m = (this.avatar.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    m.color.set(accent);
  }

  setWorld(els: Element[]) {
    this.segs = [];
    this.circs = [];
    this.slabs = [];
    this.ramps = [];
    const walls = new Map<string, WallEl>();
    const ops = new Map<string, Element[]>();
    for (const e of els) {
      if (e.type === "wall") walls.set(e.id, e);
      else if (e.type === "door" || e.type === "window") {
        const a = ops.get(e.wallId) ?? [];
        a.push(e);
        ops.set(e.wallId, a);
      }
    }
    for (const e of els) {
      switch (e.type) {
        case "wall": {
          const { ux, uz } = wallFrame(e);
          const list = (ops.get(e.id) ?? []) as Parameters<typeof wallPieces>[1];
          for (const p of wallPieces(e, list))
            this.segs.push({
              ax: e.a.x + ux * p.x0,
              az: e.a.z + uz * p.x0,
              bx: e.a.x + ux * p.x1,
              bz: e.a.z + uz * p.x1,
              y0: e.baseY + p.y0,
              y1: e.baseY + p.y1,
              r: e.thickness / 2,
            });
          break;
        }
        case "door": {
          const w = walls.get(e.wallId);
          if (!w || e.open) break;
          const { len, ux, uz } = wallFrame(w);
          const half = Math.min(e.width / 2, len / 2);
          const c = clamp(e.t * len, half, len - half);
          this.segs.push({
            ax: w.a.x + ux * (c - half),
            az: w.a.z + uz * (c - half),
            bx: w.a.x + ux * (c + half),
            bz: w.a.z + uz * (c + half),
            y0: w.baseY,
            y1: w.baseY + e.height,
            r: 0.05,
          });
          break;
        }
        case "slab":
          this.slabs.push({ x0: e.x, z0: e.z, x1: e.x + e.w, z1: e.z + e.d, y: e.y, hole: e.hole });
          break;
        case "column":
          this.circs.push({ x: e.x, z: e.z, r: e.size * 0.6, y0: e.baseY, y1: e.baseY + e.height });
          break;
        case "stairs": {
          const a = (e.rotation * Math.PI) / 180;
          this.ramps.push({
            x: e.x,
            z: e.z,
            baseY: e.baseY,
            width: e.width,
            length: e.length,
            rise: e.rise,
            sin: Math.sin(a),
            cos: Math.cos(a),
          });
          break;
        }
        case "prop": {
          const r = PROP_R[e.kind];
          if (!r) break;
          const a = (e.rotation * Math.PI) / 180;
          const offs = e.kind === "mobil" ? [-1.1, 1.1] : e.kind === "truk" ? [-2.2, 0, 2.2] : [0];
          for (const o of offs)
            this.circs.push({
              x: e.x + Math.sin(a) * o,
              z: e.z + Math.cos(a) * o,
              r,
              y0: e.y,
              y1: e.y + 1.6,
            });
          break;
        }
      }
    }
  }

  spawnAt(x: number, y: number, z: number, rotationDeg: number) {
    this.pos.set(x, y, z);
    this.yaw = (rotationDeg * Math.PI) / 180;
    this.pitch = 0;
    this.vy = 0;
    this.grounded = true;
  }

  look(dx: number, dy: number) {
    const s = 0.0024;
    this.yaw -= dx * s;
    this.pitch = clamp(this.pitch - dy * s, -1.35, 1.35);
  }

  private rampLocal(r: Ramp, x: number, z: number) {
    const dx = x - r.x;
    const dz = z - r.z;
    return { al: dx * r.sin + dz * r.cos, ac: dx * r.cos - dz * r.sin };
  }

  /** Ketinggian pijakan di bawah pemain (lantai, dak, tangga). */
  groundAt(x: number, z: number, py: number): number {
    let best = 0;
    for (const s of this.slabs) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      if (s.hole) {
        const hx0 = s.x0 + s.hole.x;
        const hx1 = hx0 + s.hole.w;
        const hz0 = s.z0 + s.hole.z;
        const hz1 = hz0 + s.hole.d;
        if (x > hx0 && x < hx1 && z > hz0 && z < hz1) continue;
      }
      if (s.y <= py + 0.6 && s.y > best) best = s.y;
    }
    for (const r of this.ramps) {
      const { al, ac } = this.rampLocal(r, x, z);
      if (al < -0.25 || al > r.length + 0.25 || Math.abs(ac) > r.width / 2) continue;
      const h = r.baseY + clamp(al / r.length, 0, 1) * r.rise;
      if (h <= py + 0.6 && h > best) best = h;
    }
    return best;
  }

  private resolve(x: number, z: number, y: number): [number, number] {
    const lo = y + 0.35;
    const hi = y + 1.65;
    for (let it = 0; it < 3; it++) {
      for (const s of this.segs) {
        if (hi < s.y0 || lo > s.y1) continue;
        const dx = s.bx - s.ax;
        const dz = s.bz - s.az;
        const l2 = dx * dx + dz * dz;
        const t = l2 ? clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1) : 0;
        const qx = s.ax + dx * t;
        const qz = s.az + dz * t;
        let ex = x - qx;
        let ez = z - qz;
        let d = Math.hypot(ex, ez);
        const min = R + s.r;
        if (d >= min) continue;
        if (d < 1e-6) {
          ex = -dz;
          ez = dx;
          d = Math.hypot(ex, ez) || 1;
        }
        x = qx + (ex / d) * min;
        z = qz + (ez / d) * min;
      }
      for (const c of this.circs) {
        if (hi < c.y0 || lo > c.y1) continue;
        let ex = x - c.x;
        let ez = z - c.z;
        let d = Math.hypot(ex, ez);
        const min = R + c.r;
        if (d >= min) continue;
        if (d < 1e-6) {
          ex = 1;
          ez = 0;
          d = 1;
        }
        x = c.x + (ex / d) * min;
        z = c.z + (ez / d) * min;
      }
      for (const r of this.ramps) {
        const { al, ac } = this.rampLocal(r, x, z);
        const la = al - r.length / 2;
        const hl = r.length / 2 + R;
        const hc = r.width / 2 + R;
        if (Math.abs(la) >= hl || Math.abs(ac) >= hc) continue;
        const hHere = r.baseY + clamp(al / r.length, 0, 1) * r.rise;
        if (hHere <= y + 0.6) continue;
        let na = al;
        let nc = ac;
        if (hl - Math.abs(la) < hc - Math.abs(ac)) na = r.length / 2 + Math.sign(la || 1) * hl;
        else nc = Math.sign(ac || 1) * hc;
        x = r.x + na * r.sin + nc * r.cos;
        z = r.z + na * r.cos - nc * r.sin;
      }
    }
    return [x, z];
  }

  /** Jarak bebas dari kepala ke kamera (untuk kamera orang ke-3). */
  private cameraClear(hx: number, hz: number, cx: number, cz: number, cy: number): number {
    const dx = cx - hx;
    const dz = cz - hz;
    let best = 1;
    for (const s of this.segs) {
      if (cy + 0.2 < s.y0 || cy - 0.2 > s.y1) continue;
      const ex = s.bx - s.ax;
      const ez = s.bz - s.az;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - hx) * ez - (s.az - hz) * ex) / den;
      const u = ((s.ax - hx) * dz - (s.az - hz) * dx) / den;
      if (t > 0 && t < best && u >= -0.05 && u <= 1.05) best = t;
    }
    return best;
  }

  update(dt: number, camera: THREE.PerspectiveCamera, person: 1 | 3) {
    const k = this.keys;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const str = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const run = k.has("ShiftLeft") || k.has("ShiftRight");
    const speed = run ? 4.8 : 1.9;
    let vx = 0;
    let vz = 0;
    if (fwd || str) {
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      vx = fx * fwd + rx * str;
      vz = fz * fwd + rz * str;
      const l = Math.hypot(vx, vz) || 1;
      vx = (vx / l) * speed;
      vz = (vz / l) * speed;
    }
    const dist = Math.hypot(vx, vz) * dt;
    const steps = Math.max(1, Math.ceil(dist / 0.12));
    for (let i = 0; i < steps; i++) {
      let nx = this.pos.x + (vx * dt) / steps;
      let nz = this.pos.z + (vz * dt) / steps;
      if (this.collide) [nx, nz] = this.resolve(nx, nz, this.pos.y);
      this.pos.x = nx;
      this.pos.z = nz;
    }
    const h = this.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.grounded) {
      if (h < this.pos.y - 0.65) {
        this.grounded = false;
        this.vy = 0;
      } else {
        this.pos.y += (h - this.pos.y) * Math.min(1, dt * 16);
        if (k.has("Space")) {
          this.vy = 4.6;
          this.grounded = false;
        }
      }
    } else {
      this.vy -= 11 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= h) {
        this.pos.y = h;
        this.vy = 0;
        this.grounded = true;
      }
    }

    this.avatar.position.copy(this.pos);
    this.avatar.rotation.y = this.yaw;
    this.avatar.visible = person === 3;
    this.light.position.set(this.pos.x, this.pos.y + 2.1, this.pos.z);
    this.light.intensity = 7;

    if (person === 1) {
      camera.position.set(this.pos.x, this.pos.y + EYE, this.pos.z);
      camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    } else {
      const headY = this.pos.y + 1.55;
      const e = clamp(0.3 - this.pitch * 0.8, -0.05, 1.25);
      const ce = Math.cos(e);
      const se = Math.sin(e);
      const dist3 = 4.2;
      const bx = Math.sin(this.yaw) * ce;
      const bz = Math.cos(this.yaw) * ce;
      const cx = this.pos.x + bx * dist3;
      const cz = this.pos.z + bz * dist3;
      const cy = headY + se * dist3;
      let f = this.collide ? this.cameraClear(this.pos.x, this.pos.z, cx, cz, cy) : 1;
      f = Math.max(0.12, f - 0.08);
      camera.position.set(
        this.pos.x + bx * dist3 * f,
        headY + se * dist3 * f,
        this.pos.z + bz * dist3 * f,
      );
      camera.lookAt(
        this.pos.x - Math.sin(this.yaw) * 2,
        headY + Math.tan(this.pitch) * 2 - 0.2,
        this.pos.z - Math.cos(this.yaw) * 2,
      );
    }
  }
}
