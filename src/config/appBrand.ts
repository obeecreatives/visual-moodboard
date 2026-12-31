export interface AppBrandSubBrands {
  photography: string;
  academy: string;
  video: string;
  videography: string;
}

export interface AppBrandConfig {
  /** Nama resmi aplikasi / studio (default: "obeecreatives" huruf kecil menyatu) */
  appName: string;
  /** Bagian awal wordmark sebelum aksen */
  wordmarkPrefix: string;
  /** Bagian akhir wordmark yang diberi warna aksen */
  wordmarkSuffix: string;
  /** Sub-judul produk di header & dokumen */
  productSubtitle: string;
  /** Tagline singkat untuk halaman publik & PDF */
  tagline: string;
  /** Inisial logo saat tidak memakai gambar logo eksternal */
  logoInitial: string;
  /** URL gambar logo opsional untuk white-label (kosongkan jika pakai wordmark teks) */
  logoUrl: string;
  /** Warna aksen utama (HEX) */
  accentColor: string;
  /** Warna aksen saat hover (HEX) */
  accentHoverColor: string;
  /** Handle watermark standar (@obeecreatives) */
  watermarkHandle: string;
  /** Nomor WhatsApp CTA format internasional tanpa + (misal: 6281234567890) */
  whatsappNumber: string;
  /** Username Instagram tanpa @ */
  instagramHandle: string;
  /** URL CTA eksternal alternatif untuk halaman /brief jika tidak memakai WhatsApp */
  briefCtaUrl: string;
  /** Label tombol CTA utama pada halaman /brief */
  briefCtaLabel: string;
  /** URL situs utama untuk footer & tautan legal */
  footerUrl: string;
  /** Teks hak cipta untuk PDF & footer */
  copyrightLabel: string;
  /** Prefix default untuk nomor proyek (misal: "OBEE" atau "STD") */
  projectCodePrefix: string;
  /** Tampilkan/sembunyikan badge ekosistem lintas workflow (dapat dimatikan saat white-label) */
  showEcosystemBadge: boolean;
  /** Catatan opsional kompatibilitas format terbuka */
  ecosystemNote: string;
  /** Nama resmi unit layanan */
  subBrands: AppBrandSubBrands;
}

function readEnv(key: string): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return typeof env?.[key] === 'string' ? env[key]!.trim() : '';
  } catch {
    return '';
  }
}

function readEnvBool(key: string, fallback: boolean): boolean {
  const raw = readEnv(key).toLowerCase();
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  return fallback;
}

export function sanitizePhoneDigits(value: string): string {
  return value.replace(/[^\d]/g, '').slice(0, 18);
}

export function sanitizeHandle(value: string, fallback = 'obeecreatives'): string {
  return value.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48) || fallback;
}

export function sanitizeSafeHttpUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const envBrandName = readEnv('VITE_APP_BRAND_NAME');
const envAccent = readEnv('VITE_APP_ACCENT_COLOR');
const envInstagram = sanitizeHandle(readEnv('VITE_BRAND_INSTAGRAM'), 'obeecreatives');
const envWhatsapp = sanitizePhoneDigits(readEnv('VITE_BRAND_WHATSAPP'));
const envBriefCtaUrl = sanitizeSafeHttpUrl(readEnv('VITE_BRIEF_CTA_URL'));
const envFooterUrl = sanitizeSafeHttpUrl(readEnv('VITE_BRAND_FOOTER_URL'));
const envLogoUrl = sanitizeSafeHttpUrl(readEnv('VITE_APP_LOGO_URL'));

export const APP_BRAND: AppBrandConfig = {
  appName: envBrandName || 'obeecreatives',
  wordmarkPrefix: envBrandName ? envBrandName : 'obee',
  wordmarkSuffix: envBrandName ? '' : 'creatives',
  productSubtitle: readEnv('VITE_APP_PRODUCT_SUBTITLE') || 'Logo & Packaging Toolkit',
  tagline:
    readEnv('VITE_APP_TAGLINE') ||
    'Workspace mandiri untuk merancang identitas visual, kemasan, dieline siap cetak, dan brand audit.',
  logoInitial: (envBrandName || 'obeecreatives').slice(0, 1).toLowerCase(),
  logoUrl: envLogoUrl,
  accentColor: /^#[0-9a-fA-F]{6}$/.test(envAccent) ? envAccent : '#e31e2b',
  accentHoverColor: '#c81925',
  watermarkHandle: readEnv('VITE_BRAND_WATERMARK') || `@${envInstagram}`,
  whatsappNumber: envWhatsapp,
  instagramHandle: envInstagram,
  briefCtaUrl: envBriefCtaUrl,
  briefCtaLabel: readEnv('VITE_BRIEF_CTA_LABEL') || 'Konsultasi Eksekusi Studio',
  footerUrl: envFooterUrl || `https://instagram.com/${envInstagram}`,
  copyrightLabel: readEnv('VITE_BRAND_COPYRIGHT') || `${envBrandName || 'obeecreatives'} — All Rights Reserved`,
  projectCodePrefix: readEnv('VITE_PROJECT_CODE_PREFIX') || 'OBEE',
  showEcosystemBadge: readEnvBool('VITE_SHOW_ECOSYSTEM_BADGE', true),
  ecosystemNote:
    'Format standar terbuka brand-profile.v1.json — kompatibel lintas workflow konten, kampanye, dan studio desain tanpa mengunci data Anda.',
  subBrands: {
    photography: 'obee Photography',
    academy: 'obee Academy',
    video: 'obee Video',
    videography: 'obee Videography',
  },
};

export function buildWhatsAppLink(message: string, customNumber?: string): string {
  const digits = sanitizePhoneDigits(customNumber || APP_BRAND.whatsappNumber);
  const encoded = encodeURIComponent(message);
  if (digits.length >= 9) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildInstagramProfileLink(customHandle?: string): string {
  return `https://instagram.com/${sanitizeHandle(customHandle || APP_BRAND.instagramHandle, APP_BRAND.instagramHandle)}`;
}

export function buildInstagramDmLink(customHandle?: string): string {
  return `https://ig.me/m/${sanitizeHandle(customHandle || APP_BRAND.instagramHandle, APP_BRAND.instagramHandle)}`;
}

export function buildBriefStudioCtaLink(brandName: string): string {
  if (APP_BRAND.briefCtaUrl) {
    return APP_BRAND.briefCtaUrl;
  }
  const cleanName = brandName.trim() || 'produk saya';
  return buildWhatsAppLink(
    `Halo ${APP_BRAND.appName}, saya baru saja membuat Mini Brand & Packaging Brief untuk "${cleanName}". Saya ingin berdiskusi untuk tahap desain kemasan & produksi.`
  );
}
