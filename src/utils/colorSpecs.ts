export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface CMYKColor {
  c: number;
  m: number;
  y: number;
  k: number;
}

export function normalizeHex(hex: string): string {
  const clean = (hex || '#000000').trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return '#' + clean.toUpperCase();
  }
  return '#1F2937';
}

export function hexToRgb(hex: string): RGBColor {
  const h = normalizeHex(hex).replace('#', '');
  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 0;
  const b = parseInt(h.slice(4, 6), 16) || 0;
  return { r, g, b };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToCmyk(hex: string): CMYKColor {
  const { r, g, b } = hexToRgb(hex);
  const r1 = r / 255;
  const g1 = g / 255;
  const b1 = b / 255;
  const k = 1 - Math.max(r1, g1, b1);
  if (k >= 0.999) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const c = Math.round(((1 - r1 - k) / (1 - k)) * 100);
  const m = Math.round(((1 - g1 - k) / (1 - k)) * 100);
  const y = Math.round(((1 - b1 - k) / (1 - k)) * 100);
  return {
    c: Math.max(0, Math.min(100, c)),
    m: Math.max(0, Math.min(100, m)),
    y: Math.max(0, Math.min(100, y)),
    k: Math.max(0, Math.min(100, Math.round(k * 100))),
  };
}

export function formatCmykString(hex: string): string {
  const { c, m, y, k } = hexToCmyk(hex);
  return `C${c} M${m} Y${y} K${k}`;
}

export function getLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const conv = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

export function getContrastTextColor(hex: string, darkColor = '#141414', lightColor = '#F8FAFC'): string {
  return getLuminance(hex) > 0.42 ? darkColor : lightColor;
}

export function mixColors(hex1: string, hex2: string, weight2 = 0.5): string {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  const w1 = 1 - weight2;
  return rgbToHex(
    c1.r * w1 + c2.r * weight2,
    c1.g * w1 + c2.g * weight2,
    c1.b * w1 + c2.b * weight2
  );
}

interface PantoneSwatchRef {
  code: string;
  hex: string;
  finish: string;
}

const PANTONE_REFS: PantoneSwatchRef[] = [
  { code: 'Pantone Black 6 C', hex: '#101820', finish: 'Rich Matte Black / Soft-Touch' },
  { code: 'Pantone 419 C', hex: '#212322', finish: 'Charcoal Doff Laminate' },
  { code: 'Pantone 5743 C', hex: '#3D441E', finish: 'Matte Earthy Olive Ink' },
  { code: 'Pantone 5753 C', hex: '#5C6233', finish: 'Natural Botanical Ink' },
  { code: 'Pantone 7536 C', hex: '#A99C7C', finish: 'Uncoated Kraft Tone' },
  { code: 'Pantone 7502 C', hex: '#CEB888', finish: 'Warm Cream Paper Base' },
  { code: 'Pantone 871 C (Metallic Gold)', hex: '#C9A24B', finish: 'Hot Stamp Foil Emas / Spot Metallic' },
  { code: 'Pantone 876 C (Metallic Copper)', hex: '#B46A3C', finish: 'Hot Stamp Foil Tembaga' },
  { code: 'Pantone 186 C', hex: '#C8102E', finish: 'Spot Gloss Varnish Red' },
  { code: 'Pantone 1665 C', hex: '#DC4405', finish: 'Vibrant Semi-Gloss Ink' },
  { code: 'Pantone 4695 C', hex: '#512B2B', finish: 'Roast Espresso Matte Ink' },
  { code: 'Pantone 4635 C', hex: '#8A4F2B', finish: 'Warm Terracotta Kraft' },
  { code: 'Pantone 289 C', hex: '#0C2340', finish: 'Deep Navy Velvet Doff' },
  { code: 'Pantone 2728 C', hex: '#0047BB', finish: 'Precision Cobalt Spot UV' },
  { code: 'Pantone 3272 C', hex: '#00A398', finish: 'Fresh Mint Spot Ink' },
  { code: 'Pantone Warm Gray 1 C', hex: '#D7D2CB', finish: 'Tactile Matte Paper' },
  { code: 'Pantone White / Unbleached', hex: '#F5F1E8', finish: 'Opaque White Underbase' },
];

export function matchPantoneAndFinishing(hex: string, roleHint?: 'base' | 'highlight' | 'foil' | 'text'): {
  pantone: string;
  finishing: string;
} {
  const target = hexToRgb(hex);
  let best = PANTONE_REFS[0];
  let bestDist = Number.POSITIVE_INFINITY;

  for (const ref of PANTONE_REFS) {
    const c = hexToRgb(ref.hex);
    const dist =
      Math.pow(target.r - c.r, 2) +
      Math.pow(target.g - c.g, 2) +
      Math.pow(target.b - c.b, 2);
    if (dist < bestDist) {
      bestDist = dist;
      best = ref;
    }
  }

  let finishing = best.finish;
  if (roleHint === 'foil') {
    finishing = 'Hot Stamping Foil / Raised Spot UV Metallic';
  } else if (roleHint === 'base') {
    finishing = 'Laminasi Matte Doff / Soft-Touch Velvet';
  } else if (roleHint === 'highlight') {
    finishing = 'Overprint Matte Varnish + Soft Radial Tint';
  } else if (roleHint === 'text') {
    finishing = getLuminance(hex) > 0.6 ? 'Opaque White / Foil Accent Ink' : 'High-Density Offset Black/Spot Ink';
  }

  return {
    pantone: best.code,
    finishing,
  };
}

// ---------- EAN-13 Barcode Encoder (ISO/IEC 15420) ----------
const EAN_L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];
const EAN_G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
];
const EAN_R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
];
const EAN_PARITY_TABLE = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

export function normalizeEan13(rawCode: string): string {
  const digits = (rawCode || '8992775210018').replace(/\D/g, '');
  const base12 = (digits + '899277521001').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = parseInt(base12[i], 10) || 0;
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return base12 + String(check);
}

export function encodeEan13Bars(rawCode: string): {
  code: string;
  modules: string; // length 95: '1' = black bar, '0' = white space
  leftDigits: string;
  rightDigits: string;
  firstDigit: string;
} {
  const code = normalizeEan13(rawCode);
  const firstDigit = code[0];
  const d0 = parseInt(firstDigit, 10) || 0;
  const parity = EAN_PARITY_TABLE[d0];
  const leftDigits = code.slice(1, 7);
  const rightDigits = code.slice(7, 13);

  let bits = '101'; // Left guard
  for (let i = 0; i < 6; i++) {
    const val = parseInt(leftDigits[i], 10) || 0;
    bits += parity[i] === 'L' ? EAN_L_CODES[val] : EAN_G_CODES[val];
  }
  bits += '01010'; // Center guard
  for (let i = 0; i < 6; i++) {
    const val = parseInt(rightDigits[i], 10) || 0;
    bits += EAN_R_CODES[val];
  }
  bits += '101'; // Right guard

  return {
    code,
    modules: bits,
    leftDigits,
    rightDigits,
    firstDigit,
  };
}
