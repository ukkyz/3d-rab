import * as THREE from "three";

type Rng = () => number;

function mulberry(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Ukuran satu ubin tekstur dalam meter (u, v). */
export const TILE: Record<string, [number, number]> = {
  brick: [1, 1],
  block: [1.2, 0.8],
  concrete: [2, 2],
  tile: [1.2, 1.2],
  granite: [1.2, 1.2],
  asphalt: [2, 2],
  grass: [2, 2],
  paving: [1, 1],
  genteng: [1, 1],
  spandek: [1, 1],
  metal: [1.2, 1.2],
  wood: [1.2, 1.2],
  galv: [1.2, 1.2],
  slats: [1, 1],
};

export const COLORED = new Set(["tile", "genteng", "spandek", "metal", "wood", "slats"]);

function speck(c: CanvasRenderingContext2D, s: number, r: Rng, n: number, a: number, dark: boolean) {
  const v = dark ? 0 : 255;
  for (let i = 0; i < n; i++) {
    c.fillStyle = `rgba(${v},${v},${v},${(r() * a).toFixed(3)})`;
    const z = 1 + r() * 2.5;
    c.fillRect(r() * s, r() * s, z, z);
  }
}

function shade(hex: string, f: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${cl((n >> 16) & 255)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

const DRAW: Record<string, (c: CanvasRenderingContext2D, s: number, r: Rng, color: string) => void> = {
  brick(c, s, r) {
    c.fillStyle = "#c9c0b3";
    c.fillRect(0, 0, s, s);
    const rows = 16, cols = 4, bh = s / rows, bw = s / cols;
    for (let j = 0; j < rows; j++)
      for (let i = -1; i <= cols; i++) {
        const x = i * bw + (j % 2 ? bw / 2 : 0);
        const v = 0.85 + r() * 0.3;
        c.fillStyle = `rgb(${Math.round(176 * v)},${Math.round(92 * v)},${Math.round(68 * v)})`;
        c.fillRect(x + 1.5, j * bh + 1.5, bw - 3, bh - 3);
      }
  },
  block(c, s, r) {
    c.fillStyle = "#cfcbc4";
    c.fillRect(0, 0, s, s);
    const rows = 4, cols = 2, bh = s / rows, bw = s / cols;
    for (let j = 0; j < rows; j++)
      for (let i = -1; i <= cols; i++) {
        const x = i * bw + (j % 2 ? bw / 2 : 0);
        const v = 0.93 + r() * 0.1;
        c.fillStyle = `rgb(${Math.round(234 * v)},${Math.round(231 * v)},${Math.round(225 * v)})`;
        c.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4);
      }
  },
  concrete(c, s, r) {
    c.fillStyle = "#b9b9b6";
    c.fillRect(0, 0, s, s);
    speck(c, s, r, 2200, 0.12, false);
    speck(c, s, r, 2200, 0.14, true);
  },
  tile(c, s, r, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, s, s);
    const n = 3, t = s / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${(r() * 0.08).toFixed(3)})` : `rgba(0,0,0,${(r() * 0.05).toFixed(3)})`;
        c.fillRect(i * t, j * t, t, t);
      }
    c.strokeStyle = "rgba(70,58,46,0.38)";
    c.lineWidth = 2;
    for (let k = 0; k <= n; k++) {
      c.beginPath();
      c.moveTo(k * t, 0);
      c.lineTo(k * t, s);
      c.moveTo(0, k * t);
      c.lineTo(s, k * t);
      c.stroke();
    }
  },
  granite(c, s, r) {
    c.fillStyle = "#cbc7c1";
    c.fillRect(0, 0, s, s);
    speck(c, s, r, 2400, 0.2, true);
    speck(c, s, r, 2400, 0.25, false);
    c.strokeStyle = "rgba(60,55,50,0.3)";
    c.lineWidth = 2;
    for (let k = 0; k <= 2; k++) {
      c.beginPath();
      c.moveTo((k * s) / 2, 0);
      c.lineTo((k * s) / 2, s);
      c.moveTo(0, (k * s) / 2);
      c.lineTo(s, (k * s) / 2);
      c.stroke();
    }
  },
  asphalt(c, s, r) {
    c.fillStyle = "#414346";
    c.fillRect(0, 0, s, s);
    speck(c, s, r, 2600, 0.1, false);
    speck(c, s, r, 1600, 0.28, true);
  },
  grass(c, s, r) {
    c.fillStyle = "#6f9a55";
    c.fillRect(0, 0, s, s);
    speck(c, s, r, 2400, 0.14, false);
    speck(c, s, r, 2400, 0.18, true);
  },
  paving(c, s, r) {
    c.fillStyle = "#8f887d";
    c.fillRect(0, 0, s, s);
    const rows = 8, cols = 4, bh = s / rows, bw = s / cols;
    for (let j = 0; j < rows; j++)
      for (let i = -1; i <= cols; i++) {
        const v = 0.9 + r() * 0.16;
        c.fillStyle = `rgb(${Math.round(184 * v)},${Math.round(176 * v)},${Math.round(164 * v)})`;
        c.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 1.5, j * bh + 1.5, bw - 3, bh - 3);
      }
  },
  genteng(c, s, r, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, s, s);
    const rows = 4, rh = s / rows;
    for (let j = 0; j < rows; j++) {
      const g = c.createLinearGradient(0, j * rh, 0, (j + 1) * rh);
      g.addColorStop(0, "rgba(255,255,255,0.10)");
      g.addColorStop(1, "rgba(0,0,0,0.22)");
      c.fillStyle = g;
      c.fillRect(0, j * rh, s, rh);
      c.fillStyle = "rgba(0,0,0,0.32)";
      c.fillRect(0, (j + 1) * rh - 3, s, 3);
      for (let i = -1; i <= 4; i++) {
        c.fillStyle = "rgba(0,0,0,0.2)";
        c.fillRect(i * (s / 4) + (j % 2 ? s / 8 : 0), j * rh, 2, rh);
      }
    }
    speck(c, s, r, 500, 0.08, true);
  },
  spandek(c, s, _r, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) {
      const x = (i * s) / 5;
      c.fillStyle = "rgba(255,255,255,0.24)";
      c.fillRect(x, 0, 5, s);
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(x + 5, 0, 4, s);
    }
  },
  metal(c, s, _r, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = "rgba(0,0,0,0.12)";
      c.fillRect((i * s) / 6, 0, 2, s);
      c.fillStyle = "rgba(255,255,255,0.12)";
      c.fillRect((i * s) / 6 + 2, 0, 2, s);
    }
  },
  wood(c, s, r, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(90,55,20,${(0.03 + r() * 0.09).toFixed(3)})`;
      c.fillRect(0, r() * s, s, 1 + r() * 2);
    }
    c.fillStyle = "rgba(70,40,15,0.25)";
    c.fillRect(0, 0, s, 2);
    c.fillRect(0, s / 2, s, 2);
  },
  galv(c, s, r) {
    c.fillStyle = "#c4c9cc";
    c.fillRect(0, 0, s, s);
    speck(c, s, r, 900, 0.1, false);
    speck(c, s, r, 900, 0.08, true);
    c.fillStyle = "rgba(0,0,0,0.2)";
    c.fillRect(0, 0, s, 2);
    c.fillRect(0, s / 2, s, 2);
    c.fillRect(0, 0, 2, s);
    c.fillRect(s / 2, 0, 2, s);
  },
  slats(c, s, _r, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, s, s);
    const n = 8;
    for (let i = 0; i < n; i++) {
      c.fillStyle = "rgba(0,0,0,0.3)";
      c.fillRect(0, (i * s) / n, s, 3);
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.fillRect(0, (i * s) / n + 3, s, 2);
    }
  },
};

export function getTexture(
  texs: Map<string, THREE.Texture>,
  name: string,
  color = "#ffffff",
): THREE.Texture {
  const key = COLORED.has(name) ? `${name}:${color}` : name;
  let t = texs.get(key);
  if (!t) {
    const size = 256;
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const c = cv.getContext("2d")!;
    (DRAW[name] ?? ((ctx: CanvasRenderingContext2D, s: number) => {
      ctx.fillStyle = shade(color, 1);
      ctx.fillRect(0, 0, s, s);
    }))(c, size, mulberry(hash(key)), color);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    texs.set(key, tex);
    t = tex;
  }
  return t;
}
