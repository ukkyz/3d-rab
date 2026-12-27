export const idr = (n: number) =>
  "Rp " +
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(n) ? n : 0),
  );

export const idrShort = (n: number) => {
  const v = Number.isFinite(n) ? n : 0;
  const abs = Math.abs(v);
  if (abs >= 1e12) return "Rp " + (v / 1e12).toFixed(2).replace(".", ",") + " T";
  if (abs >= 1e9) return "Rp " + (v / 1e9).toFixed(2).replace(".", ",") + " M";
  if (abs >= 1e6) return "Rp " + (v / 1e6).toFixed(1).replace(".", ",") + " jt";
  return idr(v);
};

export const num = (n: number, digits = 2) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(
    Number.isFinite(n) ? n : 0,
  );

export const clamp = (v: number, a: number, b: number) =>
  Math.min(b, Math.max(a, v));

export const round2 = (v: number) => Math.round(v * 100) / 100;

let counter = 0;
export const uid = (p = "e") =>
  `${p}_${Date.now().toString(36)}_${(counter++).toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) return [244, 162, 97];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToHex = (r: number, g: number, b: number) =>
  "#" +
  [r, g, b]
    .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
    .join("");

export const mix = (
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
