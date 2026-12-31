export type RGB = [number, number, number];
export function parseHexRGB(h: string): RGB | null {
  const m = /^#([0-9a-f]{3,6})$/i.exec(h.trim());
  if (!m) return null;
  const x = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as RGB;
}
export const rgbToHex = (r: RGB) => `#${r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const darkenHex = (h: string, a = 20) => { const r = parseHexRGB(h); return r ? rgbToHex(r.map((v) => v - a) as RGB) : h; };
export function relLum(r: RGB): number {
  const [R, G, B] = r.map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}
export const isLightColor = (h: string) => { const r = parseHexRGB(h); return r ? relLum(r) > 0.2 : false; };
export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function accentFor(fg: RGB, bg: RGB): string {
  const bl = relLum(bg), cr = (c: RGB) => { const l = relLum(c); return (Math.max(l, bl) + 0.05) / (Math.min(l, bl) + 0.05); };
  if (cr(fg) >= 4.5) return rgbToHex(fg);
  const t: RGB = bl > 0.2 ? [17, 24, 39] : [255, 255, 255];
  for (let i = 1; i <= 8; i++) { const c = mixRgb(fg, t, i / 8); if (cr(c) >= 4.5) return rgbToHex(c); }
  return rgbToHex(t);
}
