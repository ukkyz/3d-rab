import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { clamp } from "@/lib/format";
import {
  levelBaseY,
  newDuct,
  newOpening,
  newPoint,
  newRect,
  newWall,
  type ToolDefaults,
} from "@/lib/defaults";
import type { Element, ToolId, Vec2, WallEl } from "@/lib/types";
import { boxGeo, buildScene, disposeGroup, wallFrame } from "./builder";
import { Walker } from "./walker";

export interface EditorCallbacks {
  onSelect(id: string | null): void;
  onPreview(els: Element[]): void;
  onCommit(els: Element[], base?: Element[]): void;
  onCursor(p: Vec2 | null): void;
  onWalkExit(): void;
  onWalkPerson(p: 1 | 3): void;
  onWalkCollide?(v: boolean): void;
}

type DragKind = "move" | "a" | "b" | "opening";

interface Drag {
  id: string;
  kind: DragKind;
  start: Vec2;
  planeY: number;
  orig: Element;
  base: Element[];
  moved: boolean;
  grabT: number;
  wall: WallEl | null;
}

const WALK_KEYS = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "Space",
];

export class Editor {
  cb: EditorCallbacks;
  private canvas: HTMLCanvasElement;
  private label: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private root: THREE.Group | null = null;
  private ghost = new THREE.Group();
  private sel = new THREE.Group();
  private grids: THREE.GridHelper[] = [];
  private sky: THREE.Mesh;
  private ground: THREE.Mesh;
  private sun: THREE.DirectionalLight;
  private walker: Walker;
  private mats = new Map<string, THREE.Material>();
  private texs = new Map<string, THREE.Texture>();
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private ghostMat: THREE.MeshBasicMaterial;
  private handleMat: THREE.MeshBasicMaterial;

  private els: Element[] = [];
  private selectedId: string | null = null;
  private tool: ToolId = "select";
  private defaults: ToolDefaults;
  private level = 1;
  private accent = "#f4a261";
  private dark = false;
  private cutaway = false;
  private mode: "edit" | "walk" = "edit";
  private person: 1 | 3 = 1;
  private gridStep = 0.25;
  private draft: Vec2 | null = null;
  private hoverWall: { id: string; t: number } | null = null;
  private drag: Drag | null = null;
  private dragNext: Element[] | null = null;
  private handles: THREE.Mesh[] = [];
  private downPos: { x: number; y: number } | null = null;
  private pendingDeselect = false;
  private lookDrag: { x: number; y: number } | null = null;
  private locked = false;
  private savedCam: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private raf = 0;
  private last = 0;
  private disposed = false;
  private ro: ResizeObserver;

  constructor(
    canvas: HTMLCanvasElement,
    label: HTMLDivElement,
    cb: EditorCallbacks,
    defaults: ToolDefaults,
  ) {
    this.canvas = canvas;
    this.label = label;
    this.cb = cb;
    this.defaults = defaults;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1500);
    this.camera.position.set(16, 14, 26);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xcdbfae, 1.15);
    this.sun = new THREE.DirectionalLight(0xfff3e2, 2.1);
    this.sun.position.set(28, 44, 24);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -45;
    sc.right = 45;
    sc.top = 45;
    sc.bottom = -45;
    sc.near = 1;
    sc.far = 160;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(hemi, this.sun, this.sun.target);

    const skyGeo = new THREE.SphereGeometry(900, 24, 16);
    skyGeo.setAttribute(
      "color",
      new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3),
    );
    this.sky = new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    );
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400),
      new THREE.MeshStandardMaterial({ color: "#e9e1d3", roughness: 1, depthWrite: false }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.sky.renderOrder = -10;
    this.ground.renderOrder = -5;
    this.scene.add(this.sky, this.ground);

    const g1 = new THREE.GridHelper(100, 100, 0xb9a995, 0xd6cbbb);
    const g2 = new THREE.GridHelper(100, 20, 0xa08c76, 0xa08c76);
    for (const g of [g1, g2]) {
      g.position.y = 0.004;
      const m = g.material as THREE.LineBasicMaterial;
      m.transparent = true;
      m.opacity = g === g1 ? 0.35 : 0.5;
      m.depthWrite = false;
      this.grids.push(g);
      this.scene.add(g);
    }

    this.ghostMat = new THREE.MeshBasicMaterial({
      color: this.accent,
      transparent: true,
      opacity: 0.5,
      depthTest: false,
      depthWrite: false,
    });
    this.handleMat = new THREE.MeshBasicMaterial({ color: this.accent, depthTest: false });
    this.scene.add(this.ghost, this.sel);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 220;
    this.controls.target.set(4, 1.5, 4);
    this.controls.update();

    this.walker = new Walker(this.scene, this.accent);
    this.applyTheme();
    this.applyMouse();

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", this.onUp);
    canvas.addEventListener("pointerleave", this.onLeave);
    canvas.addEventListener("dblclick", this.onDbl);
    canvas.addEventListener("contextmenu", this.onContext);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    document.addEventListener("pointerlockchange", this.onLock);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement ?? canvas);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------- Pengaturan dari React ----------

  setElements(els: Element[]) {
    if (els === this.els) return;
    this.els = els;
    this.rebuild();
  }

  setSelected(id: string | null) {
    if (id === this.selectedId) return;
    this.selectedId = id;
    this.updateSelection();
  }

  setTool(tool: ToolId) {
    if (tool === this.tool) return;
    this.tool = tool;
    this.draft = null;
    this.applyMouse();
    this.updateHover();
  }

  setDefaults(d: ToolDefaults) {
    this.defaults = d;
    this.updateHover();
  }

  setLevel(level: number) {
    if (level === this.level) return;
    this.level = level;
    this.draft = null;
    this.rebuild();
  }

  setTheme(accent: string, dark: boolean) {
    if (accent === this.accent && dark === this.dark) return;
    this.accent = accent;
    this.dark = dark;
    this.applyTheme();
    this.rebuild();
  }

  setCutaway(v: boolean) {
    if (v === this.cutaway) return;
    this.cutaway = v;
    this.rebuild();
  }

  setGridStep(g: number) {
    this.gridStep = g;
  }

  setPerson(p: 1 | 3) {
    this.person = p;
    this.camera.fov = p === 1 ? 72 : 60;
    this.camera.updateProjectionMatrix();
  }

  setMode(mode: "edit" | "walk") {
    if (mode === this.mode) return;
    this.mode = mode;
    this.draft = null;
    this.clearGhost();
    this.hideLabel();
    if (mode === "walk") {
      this.savedCam = {
        pos: this.camera.position.clone(),
        target: this.controls.target.clone(),
      };
      this.controls.enabled = false;
      this.ghost.visible = false;
      this.sel.visible = false;
      for (const g of this.grids) g.visible = false;
      const sp = this.els.find((e) => e.type === "spawn");
      if (sp && sp.type === "spawn") this.walker.spawnAt(sp.x, sp.y, sp.z, sp.rotation);
      else {
        const b = this.bounds();
        this.walker.spawnAt((b.min.x + b.max.x) / 2, 0, b.max.z + 4, 0);
      }
      this.walker.keys.clear();
      this.setPerson(this.person);
      this.rebuild();
    } else {
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      this.walker.keys.clear();
      this.walker.avatar.visible = false;
      this.walker.light.intensity = 0;
      this.ghost.visible = true;
      this.sel.visible = true;
      for (const g of this.grids) g.visible = true;
      if (this.savedCam) {
        this.camera.position.copy(this.savedCam.pos);
        this.controls.target.copy(this.savedCam.target);
      }
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      this.controls.enabled = true;
      this.controls.update();
      this.rebuild();
    }
  }

  toggleCollide(): boolean {
    this.walker.collide = !this.walker.collide;
    return this.walker.collide;
  }

  setWalkKey(code: string, down: boolean) {
    if (down) this.walker.keys.add(code);
    else this.walker.keys.delete(code);
  }

  // ---------- Tampilan ----------

  private applyMouse() {
    const select = this.tool === "select";
    this.controls.mouseButtons = select
      ? { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
      : { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = select
      ? { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
      : { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN };
  }

  private applyTheme() {
    const dark = this.dark;
    const horizon = new THREE.Color(dark ? "#3a3340" : "#fbeee0");
    const top = new THREE.Color(dark ? "#12121a" : "#b9daf0");
    const pos = this.sky.geometry.attributes.position;
    const col = this.sky.geometry.attributes.color as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.pow(clamp(pos.getY(i) / 900, 0, 1), 0.55);
      c.copy(horizon).lerp(top, t);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    (this.ground.material as THREE.MeshStandardMaterial).color.set(dark ? "#2a2623" : "#e9e1d3");
    this.scene.fog = new THREE.Fog(horizon.getHex(), 90, 520);
    const [g1, g2] = this.grids;
    if (g1) {
      (g1.material as THREE.LineBasicMaterial).color.set(dark ? "#4a423b" : "#d6cbbb");
      (g2.material as THREE.LineBasicMaterial).color.set(dark ? "#6a5e53" : "#a08c76");
    }
    this.ghostMat.color.set(this.accent);
    this.handleMat.color.set(this.accent);
    this.walker?.setAccent(this.accent);
  }

  private resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private bounds() {
    const b = new THREE.Box3();
    if (this.root && this.root.children.length) b.setFromObject(this.root);
    else b.set(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(10, 4, 10));
    return b;
  }

  private frame(b: THREE.Box3, dir?: THREE.Vector3) {
    const c = b.getCenter(new THREE.Vector3());
    const s = b.getSize(new THREE.Vector3());
    const d = Math.max(s.x, s.y, s.z, 2);
    const dist = d * 1.0 + 2;
    const v = dir
      ? dir.clone().normalize()
      : this.camera.position.clone().sub(this.controls.target).normalize();
    this.controls.target.copy(c);
    this.camera.position.copy(c).addScaledVector(v, dist);
    this.controls.update();
  }

  frameAll() {
    this.frame(this.bounds());
  }

  focusSelection() {
    if (!this.root || !this.selectedId) return this.frameAll();
    const g = this.root.children.find((c) => c.userData.elementId === this.selectedId);
    if (!g) return this.frameAll();
    this.frame(new THREE.Box3().setFromObject(g));
  }

  setView(v: "iso" | "top" | "front" | "side") {
    const dir =
      v === "top"
        ? new THREE.Vector3(0, 1, 0.001)
        : v === "front"
          ? new THREE.Vector3(0, 0.3, 1)
          : v === "side"
            ? new THREE.Vector3(1, 0.3, 0)
            : new THREE.Vector3(1, 0.75, 1.2);
    this.frame(this.bounds(), dir);
  }

  private rebuild() {
    if (this.root) {
      this.scene.remove(this.root);
      disposeGroup(this.root);
    }
    this.root = buildScene(this.els, {
      mats: this.mats,
      texs: this.texs,
      accent: this.accent,
      walk: this.mode === "walk",
      cutaway: this.mode === "walk" ? false : this.cutaway,
      level: this.level,
    });
    this.scene.add(this.root);
    this.updateSelection();
    this.walker.setWorld(this.els);
  }

  private updateSelection() {
    (this.sel.userData.helper as THREE.BoxHelper | undefined)?.dispose();
    disposeGroup(this.sel);
    this.sel.clear();
    this.handles = [];
    if (this.mode !== "edit" || !this.selectedId || !this.root) return;
    const g = this.root.children.find((c) => c.userData.elementId === this.selectedId);
    if (!g) return;
    g.updateWorldMatrix(true, true);
    const helper = new THREE.BoxHelper(g, this.accent);
    const hm = helper.material as THREE.LineBasicMaterial;
    hm.depthTest = false;
    hm.transparent = true;
    helper.renderOrder = 20;
    this.sel.add(helper);
    this.sel.userData.helper = helper;
    const el = this.els.find((e) => e.id === this.selectedId);
    if (el && el.type === "wall") {
      for (const k of ["a", "b"] as const) {
        const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), this.handleMat);
        h.position.set(el[k].x, el.baseY + 0.15, el[k].z);
        h.userData.handle = k;
        h.renderOrder = 21;
        this.sel.add(h);
        this.handles.push(h);
      }
    }
  }

  // ---------- Raycast & snapping ----------

  private updatePointer(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    this.ray.setFromCamera(this.ndc, this.camera);
  }

  private groundPoint(y: number): Vec2 | null {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
    const out = new THREE.Vector3();
    return this.ray.ray.intersectPlane(plane, out) ? { x: out.x, z: out.z } : null;
  }

  private pick(): { id: string; point: THREE.Vector3 } | null {
    if (!this.root) return null;
    const hits = this.ray.intersectObjects(this.root.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.elementId) o = o.parent;
      if (o) return { id: o.userData.elementId as string, point: h.point };
    }
    return null;
  }

  private pickHandle(): THREE.Mesh | null {
    if (!this.handles.length) return null;
    const hits = this.ray.intersectObjects(this.handles, false);
    return hits.length ? (hits[0].object as THREE.Mesh) : null;
  }

  private snap(p: Vec2, ignoreWall?: string): Vec2 {
    const g = this.gridStep;
    let best: Vec2 | null = null;
    let bd = 0.45;
    const test = (x: number, z: number) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = { x, z };
      }
    };
    for (const e of this.els) {
      if (e.type === "wall") {
        if (e.id === ignoreWall) continue;
        test(e.a.x, e.a.z);
        test(e.b.x, e.b.z);
      } else if (e.type === "slab" || e.type === "roof" || e.type === "ceiling" || e.type === "parking") {
        test(e.x, e.z);
        test(e.x + e.w, e.z);
        test(e.x, e.z + e.d);
        test(e.x + e.w, e.z + e.d);
      } else if (e.type === "column" || e.type === "footing") {
        test(e.x, e.z);
      }
    }
    if (best) return best as Vec2;
    let x = Math.round(p.x / g) * g;
    let z = Math.round(p.z / g) * g;
    if (this.draft) {
      if (Math.abs(x - this.draft.x) < 0.3) x = this.draft.x;
      if (Math.abs(z - this.draft.z) < 0.3) z = this.draft.z;
    }
    let bw: Vec2 | null = null;
    bd = 0.3;
    for (const e of this.els) {
      if (e.type !== "wall" || e.id === ignoreWall) continue;
      const { len, ux, uz } = wallFrame(e);
      if (len < 0.01) continue;
      let t = (p.x - e.a.x) * ux + (p.z - e.a.z) * uz;
      t = clamp(Math.round(t / g) * g, 0, len);
      const qx = e.a.x + ux * t;
      const qz = e.a.z + uz * t;
      const d = Math.hypot(p.x - qx, p.z - qz);
      if (d < bd) {
        bd = d;
        bw = { x: qx, z: qz };
      }
    }
    return bw ?? { x, z };
  }

  // ---------- Label & ghost ----------

  private showLabel(text: string, world: THREE.Vector3) {
    const v = world.clone().project(this.camera);
    if (v.z > 1) return this.hideLabel();
    const r = this.canvas.getBoundingClientRect();
    const x = (v.x * 0.5 + 0.5) * r.width;
    const y = (-v.y * 0.5 + 0.5) * r.height;
    this.label.textContent = text;
    this.label.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -150%)`;
    this.label.style.display = "block";
  }

  private hideLabel() {
    this.label.style.display = "none";
  }

  private clearGhost() {
    disposeGroup(this.ghost);
    this.ghost.clear();
  }

  private ghostBox(w: number, h: number, d: number, x: number, y: number, z: number, ang = 0) {
    const m = new THREE.Mesh(boxGeo(w, h, d), this.ghostMat);
    m.position.set(x, y, z);
    m.rotation.y = ang;
    m.renderOrder = 10;
    this.ghost.add(m);
    return m;
  }

  private updateHover() {
    const tool = this.tool;
    const d = this.defaults;
    this.clearGhost();
    this.hoverWall = null;
    if (this.mode !== "edit") return this.hideLabel();
    if (tool === "select") {
      this.hideLabel();
      this.cb.onCursor(null);
      const hit = this.pick();
      this.canvas.style.cursor = hit ? "move" : "grab";
      return;
    }
    this.canvas.style.cursor = "crosshair";
    const baseY = levelBaseY(this.level);

    if (tool === "door" || tool === "window") {
      const hit = this.pick();
      const w = hit && this.els.find((e): e is WallEl => e.type === "wall" && e.id === hit.id);
      if (!w) {
        this.cb.onCursor(null);
        return this.showLabel("Arahkan ke dinding", this.controls.target);
      }
      const { len, ux, uz, ang } = wallFrame(w);
      const width = tool === "door" ? d.doorWidth : d.windowWidth;
      const height = tool === "door" ? d.doorHeight : d.windowHeight;
      const sill = tool === "door" ? 0 : d.windowSill;
      const half = Math.min(width / 2, len / 2);
      const along = clamp(Math.round(((hit.point.x - w.a.x) * ux + (hit.point.z - w.a.z) * uz) / 0.05) * 0.05, half, len - half);
      this.hoverWall = { id: w.id, t: along / len };
      const px = w.a.x + ux * along;
      const pz = w.a.z + uz * along;
      this.ghostBox(width, height, w.thickness + 0.14, px, w.baseY + sill + height / 2, pz, ang);
      this.showLabel(`${width.toFixed(2)} m`, new THREE.Vector3(px, w.baseY + sill + height, pz));
      return;
    }

    const p = this.groundPoint(baseY);
    if (!p) return this.hideLabel();
    const q = this.snap(p);
    this.cb.onCursor(q);
    if (tool === "wall" || tool === "duct") {
      const h = tool === "wall" ? (d.wallHeight > 0 ? d.wallHeight : this.level === 2 ? 2.8 : 3) : d.ductHeight;
      const th = tool === "wall" ? d.wallThickness + 0.04 : d.ductWidth;
      if (!this.draft) {
        this.ghostBox(0.4, 0.06, 0.4, q.x, baseY + 0.03, q.z);
        return this.hideLabel();
      }
      const { len, ang } = wallFrame({ a: this.draft, b: q });
      const y = tool === "wall" ? baseY + h / 2 : baseY + 2.35 + h / 2;
      this.ghostBox(Math.max(len, 0.01), h, th, (this.draft.x + q.x) / 2, y, (this.draft.z + q.z) / 2, ang);
      this.showLabel(`${len.toFixed(2)} m`, new THREE.Vector3((this.draft.x + q.x) / 2, y + h / 2, (this.draft.z + q.z) / 2));
      return;
    }
    if (tool === "slab" || tool === "dak" || tool === "roof" || tool === "ceiling" || tool === "parking") {
      const y =
        tool === "slab"
          ? baseY + (this.level === 1 ? 0.1 : 0.02)
          : tool === "dak"
            ? baseY + 3.15
            : tool === "roof"
              ? baseY + (this.level === 2 ? 2.8 : 3)
              : tool === "ceiling"
                ? baseY + (this.level === 1 ? 2.85 : 2.65)
                : 0.03;
      if (!this.draft) {
        this.ghostBox(0.4, 0.06, 0.4, q.x, y, q.z);
        return this.hideLabel();
      }
      const w = Math.abs(q.x - this.draft.x);
      const dd = Math.abs(q.z - this.draft.z);
      this.ghostBox(Math.max(w, 0.01), 0.08, Math.max(dd, 0.01), (this.draft.x + q.x) / 2, y, (this.draft.z + q.z) / 2);
      this.showLabel(`${w.toFixed(2)} × ${dd.toFixed(2)} m`, new THREE.Vector3((this.draft.x + q.x) / 2, y, (this.draft.z + q.z) / 2));
      return;
    }
    const size = tool === "column" ? d.columnSize : tool === "footing" ? d.footingSize : tool === "stairs" ? 1 : 0.5;
    this.ghostBox(size, 0.06, size, q.x, baseY + 0.03, q.z);
    this.hideLabel();
  }

  // ---------- Interaksi ----------

  private commitAdd(el: Element) {
    this.cb.onCommit([...this.els, el]);
    this.cb.onSelect(el.id);
  }

  private place() {
    const tool = this.tool;
    const d = this.defaults;
    const baseY = levelBaseY(this.level);
    if (tool === "door" || tool === "window") {
      const hw = this.hoverWall;
      const w = hw && this.els.find((e): e is WallEl => e.type === "wall" && e.id === hw.id);
      if (hw && w) this.commitAdd(newOpening(tool, w, hw.t, d));
      return;
    }
    const p = this.groundPoint(baseY);
    if (!p) return;
    const q = this.snap(p);
    switch (tool) {
      case "wall":
        if (!this.draft) this.draft = q;
        else {
          const w = newWall(this.draft, q, d, baseY, this.level);
          if (wallFrame(w).len >= 0.3) {
            this.commitAdd(w);
            this.draft = q;
          }
        }
        break;
      case "duct":
        if (!this.draft) this.draft = q;
        else {
          const u = newDuct(this.draft, q, d, baseY);
          if (wallFrame(u).len >= 0.3) {
            this.commitAdd(u);
            this.draft = null;
          }
        }
        break;
      case "slab":
      case "dak":
      case "roof":
      case "ceiling":
      case "parking": {
        if (!this.draft) {
          this.draft = q;
          break;
        }
        const w = Math.abs(q.x - this.draft.x);
        const dd = Math.abs(q.z - this.draft.z);
        if (w >= 0.5 && dd >= 0.5) {
          this.commitAdd(
            newRect(tool, Math.min(this.draft.x, q.x), Math.min(this.draft.z, q.z), w, dd, d, baseY, this.level),
          );
          this.draft = null;
        }
        break;
      }
      case "spawn": {
        const el = newPoint("spawn", q.x, q.z, d, baseY, this.level);
        this.cb.onCommit([...this.els.filter((e) => e.type !== "spawn"), el]);
        this.cb.onSelect(el.id);
        break;
      }
      case "column":
      case "footing":
      case "stairs":
      case "prop":
        this.commitAdd(newPoint(tool, q.x, q.z, d, baseY, this.level));
        break;
    }
    this.updateHover();
  }

  cancelDraft(): boolean {
    if (!this.draft) return false;
    this.draft = null;
    this.updateHover();
    return true;
  }

  private startDrag(id: string, kind: DragKind, point: THREE.Vector3) {
    const el = this.els.find((e) => e.id === id);
    if (!el) return;
    const drag: Drag = {
      id,
      kind,
      start: { x: point.x, z: point.z },
      planeY: point.y,
      orig: el,
      base: this.els,
      moved: false,
      grabT: 0,
      wall: null,
    };
    if (kind === "opening" && (el.type === "door" || el.type === "window")) {
      const w = this.els.find((e): e is WallEl => e.type === "wall" && e.id === el.wallId);
      if (!w) return;
      const { len, ux, uz } = wallFrame(w);
      drag.wall = w;
      drag.grabT = el.t - ((point.x - w.a.x) * ux + (point.z - w.a.z) * uz) / len;
    }
    this.drag = drag;
    this.dragNext = null;
  }

  private dragMove() {
    const d = this.drag;
    if (!d) return;
    const p = this.groundPoint(d.planeY);
    if (!p) return;
    const el = d.orig;
    let next: Element = el;
    if ((d.kind === "a" || d.kind === "b") && el.type === "wall") {
      const q = this.snap(p, el.id);
      next = { ...el, [d.kind]: q };
    } else if (d.kind === "opening" && d.wall && (el.type === "door" || el.type === "window")) {
      const { len, ux, uz } = wallFrame(d.wall);
      const half = Math.min(el.width / 2, len / 2);
      const t = clamp((Math.round(((p.x - d.wall.a.x) * ux + (p.z - d.wall.a.z) * uz) / 0.05) * 0.05 + d.grabT * len) / len, half / len, 1 - half / len);
      next = { ...el, t };
    } else if (d.kind === "move") {
      const g = this.gridStep;
      const dx = Math.round((p.x - d.start.x) / g) * g;
      const dz = Math.round((p.z - d.start.z) / g) * g;
      if (el.type === "wall" || el.type === "duct")
        next = { ...el, a: { x: el.a.x + dx, z: el.a.z + dz }, b: { x: el.b.x + dx, z: el.b.z + dz } };
      else if ("x" in el) next = { ...el, x: el.x + dx, z: el.z + dz };
    }
    const same = JSON.stringify(next) === JSON.stringify(el);
    if (same && !d.moved) return;
    if (!same) d.moved = true;
    this.dragNext = same ? d.base : this.els.map((e) => (e.id === d.id ? next : e));
    this.cb.onPreview(this.dragNext);
  }

  private onDown = (e: PointerEvent) => {
    this.downPos = { x: e.clientX, y: e.clientY };
    if (this.mode === "walk") {
      if (e.pointerType === "mouse" && !this.locked) {
        try {
          const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
          p?.catch?.(() => undefined);
        } catch {
          /* pointer lock tidak tersedia */
        }
      }
      this.lookDrag = { x: e.clientX, y: e.clientY };
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        /* abaikan */
      }
      return;
    }
    if (e.button !== 0) return;
    this.updatePointer(e);
    if (this.tool === "select") {
      const h = this.pickHandle();
      const sel = this.selectedId && this.els.find((e) => e.id === this.selectedId);
      if (h && sel && sel.type === "wall") {
        const k = h.userData.handle as "a" | "b";
        this.startDrag(sel.id, k, new THREE.Vector3(sel[k].x, sel.baseY, sel[k].z));
        this.controls.enabled = false;
      } else {
        const hit = this.pick();
        if (hit) {
          this.cb.onSelect(hit.id);
          const el = this.els.find((x) => x.id === hit.id);
          const kind: DragKind = el && (el.type === "door" || el.type === "window") ? "opening" : "move";
          this.startDrag(hit.id, kind, hit.point);
          this.controls.enabled = false;
        } else {
          this.pendingDeselect = true;
        }
      }
      if (this.drag) {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          /* abaikan */
        }
      }
    } else {
      this.place();
    }
  };

  private onMove = (e: PointerEvent) => {
    if (this.mode === "walk") {
      if (this.locked) this.walker.look(e.movementX, e.movementY);
      else if (this.lookDrag) {
        this.walker.look(e.clientX - this.lookDrag.x, e.clientY - this.lookDrag.y);
        this.lookDrag = { x: e.clientX, y: e.clientY };
      }
      return;
    }
    this.updatePointer(e);
    if (this.drag) this.dragMove();
    else this.updateHover();
  };

  private onUp = (e: PointerEvent) => {
    const moved = this.downPos
      ? Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y)
      : 99;
    if (this.mode === "walk") {
      this.lookDrag = null;
      return;
    }
    if (e.button === 2) {
      if (moved < 4) this.cancelDraft();
      return;
    }
    if (this.drag) {
      const d = this.drag;
      this.drag = null;
      this.controls.enabled = true;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* abaikan */
      }
      if (d.moved && this.dragNext) this.cb.onCommit(this.dragNext, d.base);
      this.dragNext = null;
      return;
    }
    if (this.pendingDeselect && moved < 4) this.cb.onSelect(null);
    this.pendingDeselect = false;
  };

  private onLeave = () => {
    if (this.mode !== "edit" || this.drag) return;
    this.clearGhost();
    this.hideLabel();
  };

  private onDbl = () => {
    if (this.mode === "edit") this.cancelDraft();
  };

  private onContext = (e: Event) => e.preventDefault();

  private onLock = () => {
    this.locked = document.pointerLockElement === this.canvas;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.mode !== "walk") return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === "Escape") {
      if (!this.locked) this.cb.onWalkExit();
      return;
    }
    if (e.code === "KeyV") {
      this.cb.onWalkPerson(this.person === 1 ? 3 : 1);
      return;
    }
    if (e.code === "KeyC") {
      this.walker.collide = !this.walker.collide;
      this.cb.onWalkCollide?.(this.walker.collide);
      return;
    }
    if (WALK_KEYS.includes(e.code)) {
      this.walker.keys.add(e.code);
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (this.mode === "walk") this.walker.keys.delete(e.code);
  };

  private loop = (t: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    if (this.mode === "walk") this.walker.update(dt, this.camera, this.person);
    else this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerup", this.onUp);
    c.removeEventListener("pointercancel", this.onUp);
    c.removeEventListener("pointerleave", this.onLeave);
    c.removeEventListener("dblclick", this.onDbl);
    c.removeEventListener("contextmenu", this.onContext);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    document.removeEventListener("pointerlockchange", this.onLock);
    if (document.pointerLockElement === c) document.exitPointerLock();
    this.controls.dispose();
    if (this.root) disposeGroup(this.root);
    disposeGroup(this.ghost);
    disposeGroup(this.sel);
    for (const t of this.texs.values()) t.dispose();
    for (const m of this.mats.values()) m.dispose();
    this.renderer.dispose();
  }
}
