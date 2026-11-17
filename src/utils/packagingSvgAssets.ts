import { OrnamentStyleId, PackagingProject } from '../types';
import { encodeEan13Bars } from './colorSpecs';

export interface KitAssetDefinition {
  id: string;
  title: string;
  category: 'Ornamen' | 'Emblem' | 'Stempel' | 'Ikon' | 'Barcode';
  description: string;
  width: number;
  height: number;
  buildSvg: (uid: string) => string;
}

let svgInstanceCounter = 0;
export function nextSvgUid(prefix = 'obee'): string {
  svgInstanceCounter += 1;
  return `${prefix}-${svgInstanceCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

export function buildOrnamentFrameSvg(
  style: OrnamentStyleId,
  foilColor: string,
  textColor: string,
  uid: string
): string {
  const gradId = `ornGrad-${uid}`;
  const clipId = `ornClip-${uid}`;

  if (style === 'heritage-mandala') {
    const petals = Array.from({ length: 16 })
      .map((_, i) => {
        const angle = i * 22.5;
        return `<path d="M 150 62 C 160 88 158 110 150 124 C 142 110 140 88 150 62 Z" fill="url(#${gradId})" fill-opacity="0.28" stroke="url(#${gradId})" stroke-width="1.2" transform="rotate(${angle} 150 150)" />`;
      })
      .join('');
    const innerTicks = Array.from({ length: 24 })
      .map((_, i) => {
        const angle = i * 15;
        return `<line x1="150" y1="36" x2="150" y2="44" stroke="url(#${gradId})" stroke-width="1.4" stroke-linecap="round" transform="rotate(${angle} 150 150)" />`;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${foilColor}" />
          <stop offset="50%" stop-color="#FFF0C2" />
          <stop offset="100%" stop-color="${foilColor}" />
        </linearGradient>
        <clipPath id="${clipId}"><rect x="0" y="0" width="300" height="300" /></clipPath>
      </defs>
      <g clip-path="url(#${clipId})">
        <circle cx="150" cy="150" r="128" fill="none" stroke="url(#${gradId})" stroke-width="2" stroke-dasharray="6 4" />
        <circle cx="150" cy="150" r="118" fill="none" stroke="url(#${gradId})" stroke-width="1.2" />
        ${innerTicks}
        ${petals}
        <circle cx="150" cy="150" r="54" fill="none" stroke="url(#${gradId})" stroke-width="2.2" />
        <circle cx="150" cy="150" r="46" fill="none" stroke="${textColor}" stroke-opacity="0.35" stroke-width="1" />
        <polygon points="150,12 158,28 150,36 142,28" fill="url(#${gradId})" />
        <polygon points="150,288 158,272 150,264 142,272" fill="url(#${gradId})" />
        <polygon points="12,150 28,142 36,150 28,158" fill="url(#${gradId})" />
        <polygon points="288,150 272,142 264,150 272,158" fill="url(#${gradId})" />
      </g>
    </svg>`;
  }

  if (style === 'botanical-foil') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360" width="300" height="360">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${foilColor}" />
          <stop offset="55%" stop-color="#FCEBB6" />
          <stop offset="100%" stop-color="${foilColor}" />
        </linearGradient>
      </defs>
      <rect x="18" y="18" width="264" height="324" rx="22" fill="none" stroke="url(#${gradId})" stroke-width="2" />
      <rect x="26" y="26" width="248" height="308" rx="16" fill="none" stroke="url(#${gradId})" stroke-width="0.9" stroke-opacity="0.7" />
      <!-- Top Botanical Arch -->
      <path d="M 85 52 Q 150 18 215 52" fill="none" stroke="url(#${gradId})" stroke-width="1.6" />
      <path d="M 150 36 C 142 22 126 20 118 28 C 128 36 140 38 150 36 Z" fill="url(#${gradId})" />
      <path d="M 150 36 C 158 22 174 20 182 28 C 172 36 160 38 150 36 Z" fill="url(#${gradId})" />
      <path d="M 118 44 C 106 34 94 38 92 48 C 103 52 112 50 118 44 Z" fill="url(#${gradId})" opacity="0.85" />
      <path d="M 182 44 C 194 34 206 38 208 48 C 197 52 188 50 182 44 Z" fill="url(#${gradId})" opacity="0.85" />
      <!-- Corner Botanical Sprigs -->
      <path d="M 26 92 Q 54 64 78 26" fill="none" stroke="url(#${gradId})" stroke-width="1.3" />
      <circle cx="44" cy="70" r="3.5" fill="url(#${gradId})" />
      <circle cx="62" cy="48" r="2.8" fill="url(#${gradId})" />
      <path d="M 274 92 Q 246 64 222 26" fill="none" stroke="url(#${gradId})" stroke-width="1.3" />
      <circle cx="256" cy="70" r="3.5" fill="url(#${gradId})" />
      <circle cx="238" cy="48" r="2.8" fill="url(#${gradId})" />
      <!-- Bottom Flourish -->
      <path d="M 85 308 Q 150 342 215 308" fill="none" stroke="url(#${gradId})" stroke-width="1.6" />
      <polygon points="150,318 157,326 150,334 143,326" fill="url(#${gradId})" />
    </svg>`;
  }

  // geometric-sash
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360" width="300" height="360">
    <defs>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${foilColor}" />
        <stop offset="50%" stop-color="#FFE8A3" />
        <stop offset="100%" stop-color="${foilColor}" />
      </linearGradient>
    </defs>
    <!-- Diagonal Sash -->
    <polygon points="0,235 300,155 300,205 0,285" fill="url(#${gradId})" fill-opacity="0.22" />
    <line x1="0" y1="235" x2="300" y2="155" stroke="url(#${gradId})" stroke-width="2" />
    <line x1="0" y1="285" x2="300" y2="205" stroke="url(#${gradId})" stroke-width="2" />
    <!-- Precision Architectural Border -->
    <rect x="16" y="16" width="268" height="328" fill="none" stroke="url(#${gradId})" stroke-width="2" />
    <polygon points="16,16 42,16 16,42" fill="url(#${gradId})" />
    <polygon points="284,16 258,16 284,42" fill="url(#${gradId})" />
    <polygon points="16,344 42,344 16,318" fill="url(#${gradId})" />
    <polygon points="284,344 258,344 284,318" fill="url(#${gradId})" />
    <!-- Center Diamond Crest -->
    <polygon points="150,38 182,70 150,102 118,70" fill="none" stroke="url(#${gradId})" stroke-width="2" />
    <polygon points="150,48 172,70 150,92 128,70" fill="url(#${gradId})" fill-opacity="0.22" stroke="url(#${gradId})" stroke-width="1" />
  </svg>`;
}

export function buildBrandEmblemSvg(
  brandTitle: string,
  foilColor: string,
  surfaceDark: string,
  uid: string
): string {
  const gradId = `embGrad-${uid}`;
  const initial = (brandTitle || 'O').trim().charAt(0).toUpperCase();
  const safeName = (brandTitle || 'ARTISAN').replace(/[<>&"]/g, '').slice(0, 14);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">
    <defs>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${foilColor}" />
        <stop offset="50%" stop-color="#FFF0C2" />
        <stop offset="100%" stop-color="${foilColor}" />
      </linearGradient>
    </defs>
    <circle cx="110" cy="110" r="96" fill="${surfaceDark}" stroke="url(#${gradId})" stroke-width="4" />
    <circle cx="110" cy="110" r="84" fill="none" stroke="url(#${gradId})" stroke-width="1.2" stroke-dasharray="4 3" />
    <polygon points="110,32 118,44 110,50 102,44" fill="url(#${gradId})" />
    <text x="110" y="128" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="74" fill="url(#${gradId})">${initial}</text>
    <rect x="44" y="144" width="132" height="22" rx="11" fill="url(#${gradId})" />
    <text x="110" y="159" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="10.5" letter-spacing="1.6" fill="${surfaceDark}">${safeName}</text>
  </svg>`;
}

export function buildOriginStampSvg(
  foilColor: string,
  textColor: string,
  labelTop: string,
  labelBottom: string,
  uid: string
): string {
  const pathTopId = `stampTop-${uid}`;
  const pathBotId = `stampBot-${uid}`;
  const safeTop = (labelTop || '100% NUSANTARA ORIGIN').replace(/[<>&"]/g, '').slice(0, 22);
  const safeBot = (labelBottom || 'ARTISAN SMALL BATCH').replace(/[<>&"]/g, '').slice(0, 22);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">
    <defs>
      <path id="${pathTopId}" d="M 38,110 A 72,72 0 1,1 182,110" />
      <path id="${pathBotId}" d="M 184,116 A 74,74 0 0,1 36,116" />
    </defs>
    <circle cx="110" cy="110" r="98" fill="none" stroke="${foilColor}" stroke-width="3" />
    <circle cx="110" cy="110" r="90" fill="none" stroke="${foilColor}" stroke-width="1" stroke-dasharray="3 3" />
    <circle cx="110" cy="110" r="54" fill="none" stroke="${foilColor}" stroke-width="1.8" />
    <text font-family="sans-serif" font-weight="bold" font-size="11.5" letter-spacing="2" fill="${textColor}">
      <textPath href="#${pathTopId}" startOffset="50%" text-anchor="middle">${safeTop}</textPath>
    </text>
    <text font-family="sans-serif" font-weight="bold" font-size="10.5" letter-spacing="2" fill="${foilColor}">
      <textPath href="#${pathBotId}" startOffset="50%" text-anchor="middle">${safeBot}</textPath>
    </text>
    <polygon points="110,72 117,96 142,96 122,110 129,134 110,120 91,134 98,110 78,96 103,96" fill="${foilColor}" />
  </svg>`;
}

export function buildCertificationBadgeSvg(
  foilColor: string,
  surfaceDark: string,
  uid: string
): string {
  const gradId = `certGrad-${uid}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" width="240" height="120">
    <defs>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${foilColor}" />
        <stop offset="100%" stop-color="#FCE79C" />
      </linearGradient>
    </defs>
    <rect x="6" y="6" width="228" height="108" rx="16" fill="${surfaceDark}" stroke="url(#${gradId})" stroke-width="2.5" />
    <!-- Leaf / Natural Icon -->
    <path d="M 48 82 C 30 62 34 36 68 28 C 72 56 62 76 48 82 Z" fill="url(#${gradId})" />
    <path d="M 48 82 Q 55 56 66 32" fill="none" stroke="${surfaceDark}" stroke-width="2" stroke-linecap="round" />
    <text x="90" y="52" font-family="sans-serif" font-weight="800" font-size="17" fill="#FFFFFF" letter-spacing="0.8">100% NATURAL</text>
    <text x="90" y="74" font-family="monospace" font-weight="600" font-size="11" fill="url(#${gradId})" letter-spacing="1.2">HALAL · FOOD GRADE</text>
    <line x1="90" y1="84" x2="212" y2="84" stroke="url(#${gradId})" stroke-opacity="0.5" stroke-width="1" />
  </svg>`;
}

export function buildServingIconsSvg(foilColor: string, textColor: string, uid: string): string {
  const ringId = `srvRing-${uid}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 110" width="320" height="110">
    <defs>
      <linearGradient id="${ringId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${foilColor}" />
        <stop offset="100%" stop-color="#FDE68A" />
      </linearGradient>
    </defs>
    <!-- Step 1: Dose / Spoon -->
    <g transform="translate(52, 42)">
      <circle cx="0" cy="0" r="28" fill="none" stroke="url(#${ringId})" stroke-width="2" />
      <ellipse cx="-6" cy="-4" rx="9" ry="6" fill="none" stroke="${textColor}" stroke-width="2" />
      <line x1="2" y1="-1" x2="15" y2="10" stroke="${textColor}" stroke-width="2.5" stroke-linecap="round" />
      <text x="0" y="46" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="${textColor}">15-20g</text>
    </g>
    <!-- Step 2: Temperature / Cup -->
    <g transform="translate(160, 42)">
      <circle cx="0" cy="0" r="28" fill="none" stroke="url(#${ringId})" stroke-width="2" />
      <path d="M -11 -6 H 9 V 6 C 9 12 -11 12 -11 6 Z" fill="none" stroke="${textColor}" stroke-width="2" />
      <path d="M 9 -3 H 14 C 17 -3 17 5 14 5 H 9" fill="none" stroke="${textColor}" stroke-width="2" />
      <path d="M -5 -13 Q -2 -18 -5 -21 M 3 -13 Q 6 -18 3 -21" fill="none" stroke="${foilColor}" stroke-width="1.6" stroke-linecap="round" />
      <text x="0" y="46" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="${textColor}">90°C</text>
    </g>
    <!-- Step 3: Reseal / Store -->
    <g transform="translate(268, 42)">
      <circle cx="0" cy="0" r="28" fill="none" stroke="url(#${ringId})" stroke-width="2" />
      <rect x="-12" y="-12" width="24" height="26" rx="3" fill="none" stroke="${textColor}" stroke-width="2" />
      <line x1="-12" y1="-5" x2="12" y2="-5" stroke="${foilColor}" stroke-width="2" stroke-dasharray="3 2" />
      <text x="0" y="46" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="${textColor}">SIMPAN RAPAT</text>
    </g>
  </svg>`;
}

export function buildEan13BarcodeSvg(rawCode: string, uid: string): string {
  const { code, modules, leftDigits, rightDigits, firstDigit } = encodeEan13Bars(rawCode);
  const bgId = `barBg-${uid}`;
  const quietLeft = 18;
  const modW = 2.2;
  const barTop = 10;
  const regularH = 62;
  const guardH = 70;

  let rects = '';
  for (let i = 0; i < modules.length; i++) {
    if (modules[i] === '1') {
      const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
      const x = (quietLeft + i * modW).toFixed(2);
      const h = isGuard ? guardH : regularH;
      rects += `<rect x="${x}" y="${barTop}" width="${modW.toFixed(2)}" height="${h}" fill="#111827" />`;
    }
  }

  const totalW = Math.round(quietLeft * 2 + modules.length * modW);
  const totalH = 98;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
    <rect id="${bgId}" x="0" y="0" width="${totalW}" height="${totalH}" rx="6" fill="#FFFFFF" />
    ${rects}
    <text x="7" y="88" font-family="monospace" font-weight="bold" font-size="13" fill="#111827">${firstDigit}</text>
    <text x="58" y="88" font-family="monospace" font-weight="bold" font-size="13" letter-spacing="3" fill="#111827">${leftDigits}</text>
    <text x="158" y="88" font-family="monospace" font-weight="bold" font-size="13" letter-spacing="3" fill="#111827">${rightDigits}</text>
    <text x="${totalW - 14}" y="94" font-family="monospace" font-size="7" fill="#9CA3AF" text-anchor="end">EAN-13 ${code}</text>
  </svg>`;
}

export function buildKitAssets(pkg: PackagingProject): KitAssetDefinition[] {
  const { themeColors, brandCopy, ornamentStyle } = pkg;
  return [
    {
      id: 'ornament-active',
      title: `Ornamen Aktif (${ornamentStyle})`,
      category: 'Ornamen',
      description: 'Bingkai dekoratif foil vektor presisi untuk panel depan.',
      width: 300,
      height: ornamentStyle === 'heritage-mandala' ? 300 : 360,
      buildSvg: (uid) =>
        buildOrnamentFrameSvg(ornamentStyle, themeColors.foilAccent, themeColors.textPrimary, uid),
    },
    {
      id: 'brand-emblem',
      title: 'Emblem & Monogram Merek',
      category: 'Emblem',
      description: 'Logo crest bulat siap cetak untuk segel penutup & header.',
      width: 220,
      height: 220,
      buildSvg: (uid) =>
        buildBrandEmblemSvg(brandCopy.brandTitle, themeColors.foilAccent, themeColors.surfaceDark, uid),
    },
    {
      id: 'origin-stamp',
      title: 'Stempel Kualitas & Asal',
      category: 'Stempel',
      description: 'Stempel melingkar otentikasi origin produk.',
      width: 220,
      height: 220,
      buildSvg: (uid) =>
        buildOriginStampSvg(
          themeColors.foilAccent,
          themeColors.surfaceDark,
          '100% NUSANTARA ORIGIN',
          brandCopy.variantName || 'SMALL BATCH CRAFT',
          uid
        ),
    },
    {
      id: 'certification-badge',
      title: 'Lencana Sertifikasi & Natural',
      category: 'Ikon',
      description: 'Lencana sertifikasi bahan alami & food grade.',
      width: 240,
      height: 120,
      buildSvg: (uid) =>
        buildCertificationBadgeSvg(themeColors.foilAccent, themeColors.surfaceDark, uid),
    },
    {
      id: 'serving-icons',
      title: 'Ikon Saran Penyajian (3 Step)',
      category: 'Ikon',
      description: 'Set ikon takaran, suhu penyajian, dan penyimpanan rapat.',
      width: 320,
      height: 110,
      buildSvg: (uid) =>
        buildServingIconsSvg(themeColors.foilAccent, themeColors.surfaceDark, uid),
    },
    {
      id: 'ean13-barcode',
      title: `Barcode EAN-13 (${normalizeCodeDisplay(brandCopy.ean13Code)})`,
      category: 'Barcode',
      description: 'Barcode standar retail ISO/IEC 15420 siap scan kasir.',
      width: 245,
      height: 98,
      buildSvg: (uid) => buildEan13BarcodeSvg(brandCopy.ean13Code, uid),
    },
  ];
}

function normalizeCodeDisplay(code: string): string {
  const { code: normalized } = encodeEan13Bars(code);
  return normalized;
}

export function downloadSvgAsset(svgString: string, fileName: string): void {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const serializer = new XMLSerializer();
  const serialized = serializer.serializeToString(doc.documentElement);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.svg') ? fileName : `${fileName}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export async function downloadSvgAssetAsTransparentPng(
  svgString: string,
  width: number,
  height: number,
  fileName: string,
  scale = 4
): Promise<void> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const serialized = new XMLSerializer().serializeToString(doc.documentElement);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
    a.click();
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
