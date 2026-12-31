export type RGB = [number, number, number];

export function parseHexRGB(hex: string): RGB | null {
  const m = /^#([0-9a-f]{3,6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

export function rgbToHex(rgb: RGB): string {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

export function darkenHex(hex: string, amount = 20): string {
  const rgb = parseHexRGB(hex);
  return rgb ? rgbToHex(rgb.map((v) => v - amount) as RGB) : hex;
}

export function relLum(rgb: RGB): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightColor(hex: string): boolean {
  const rgb = parseHexRGB(hex);
  return rgb ? relLum(rgb) > 0.2 : false;
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function accentFor(fg: RGB, bg: RGB): string {
  const bgL = relLum(bg);
  const ratio = (c: RGB) => {
    const l = relLum(c);
    return (Math.max(l, bgL) + 0.05) / (Math.min(l, bgL) + 0.05);
  };
  if (ratio(fg) >= 4.5) return rgbToHex(fg);
  const target: RGB = bgL > 0.2 ? [17, 24, 39] : [255, 255, 255];
  for (let i = 1; i <= 8; i++) {
    const c = mixRgb(fg, target, i / 8);
    if (ratio(c) >= 4.5) return rgbToHex(c);
  }
  return rgbToHex(target);
}
