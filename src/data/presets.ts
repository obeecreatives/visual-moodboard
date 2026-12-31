import { BriefProject, PackagingShapeKey, UserProfile } from '../types';

export const PERSONALITY_PAIRS = [
  { key: 'ekonomisMewah', left: 'Ekonomis', right: 'Mewah' },
  { key: 'feminimMaskulin', left: 'Feminim', right: 'Maskulin' },
  { key: 'tradisionalModern', left: 'Tradisional', right: 'Modern' },
  { key: 'simpleRumit', left: 'Simple', right: 'Rumit' },
  { key: 'monoFullcolor', left: 'Monochrome', right: 'Full Color' },
  { key: 'anakDewasa', left: 'Anak', right: 'Dewasa' },
  { key: 'funSerius', left: 'Fun', right: 'Serius' }
] as const;

export const LOOK_AND_FEEL_OPTIONS = [
  'Minimalist', 'Feminim', 'Maskulin', 'Modern', 'Elegan',
  'Mewah', 'Futuristik', 'Playful', 'Organik', 'Heritage',
  'Premium', 'Clean'
];
export const LOOKFEEL_TAGS = LOOK_AND_FEEL_OPTIONS;

export const LOGO_TYPES = ['Logotype', 'Logogram', 'Kombinasi', 'Inisial / Monogram', 'Emblem'];
export const ICON_SHAPES = ['Abstrak', 'Natural / Organik', 'Geometris', 'Maskot / Karakter', 'Simbol Produk'];
export const PHOTO_CHARACTERS = ['Low Key', 'High Key', 'Normal', 'Moody / Dramatic', 'Clean Minimalist'] as const;
export const PHOTO_RATIOS = ['Square 1:1', 'Landscape 16:9', 'Potrait 4:3', 'Story / Reels 9:16'] as const;
export const PACKAGING_CATEGORIES = [
  'Food & Beverages',
  'Skincare & Beauty',
  'Fashion & Apparel',
  'Herbal & Wellness',
  'Coffee & Roastery',
  'Snack & Confectionery',
  'Corporate Merchandise'
];

export const SHAPE_LABELS: Record<PackagingShapeKey, { name: string; label: string; category: string; desc: string }> = {
  box: { name: 'Kotak Karton Box (Folding Box)', label: 'Kotak Karton Box', category: 'Rigid & Cartons', desc: 'Kotak kardus standar untuk produk pangan, kosmetik, obat' },
  pouch: { name: 'Standing Pouch Standar', label: 'Standing Pouch', category: 'Flexible Pouches', desc: 'Kemasan fleksibel berdiri untuk kopi, snack, teh' },
  bottle: { name: 'Botol Kaca Minuman & Madu', label: 'Botol Kaca', category: 'Bottles & Jars', desc: 'Botol minuman dingin, sirup, madu, kombucha' },
  jar: { name: 'Jar Kaca / Pot Kosmetik', label: 'Jar Kosmetik', category: 'Bottles & Jars', desc: 'Wadah krim wajah, selai, sambal premium, lilin' },
  tube: { name: 'Tube Krim & Lotion', label: 'Tube Lotion', category: 'Tubes', desc: 'Kemasan facial wash, sunblock, hand cream, odol' },
  paperbag: { name: 'Paper Bag Butik / Tali', label: 'Paper Bag Butik', category: 'Shopping Bags', desc: 'Tas belanja kertas premium untuk fashion & oleh-oleh' },
  kraftbag: { name: 'Kraft Paper Bag Polos', label: 'Kraft Paper Bag', category: 'Shopping Bags', desc: 'Tas kertas coklat ramah lingkungan untuk bakery/kopi' },
  giftbox: { name: 'Hardbox / Rigid Gift Box', label: 'Rigid Gift Box', category: 'Rigid & Cartons', desc: 'Kotak kado tutup terpisah untuk hampers & luxury goods' },
  mailerbox: { name: 'Corrugated Mailer Box', label: 'Mailer Box', category: 'Shipping & E-Com', desc: 'Kotak pengiriman paket online & unboxing e-commerce' },
  canister: { name: 'Tabung Kaleng / Paper Canister', label: 'Paper Canister', category: 'Cylinders', desc: 'Tabung silinder teh premium, keripik, kopi bubuk' },
  standpouch: { name: 'Standing Pouch Window', label: 'Pouch Window', category: 'Flexible Pouches', desc: 'Pouch berdiri dengan jendela transparan melihat isi' },
  flowbag: { name: 'Gusset Coffee Bag / Flow Bag', label: 'Gusset Bag', category: 'Flexible Pouches', desc: 'Kemasan biji kopi sangrai atau camilan bervolume' },
  zipperpouch: { name: 'Pouch Zipper Klip (Resealable Doypack)', label: 'Zipper Doypack', category: 'Flexible Pouches', desc: 'Pouch kedap udara dengan penutup klip ulang' },
  gabletop: { name: 'Gable Top Carton (Susu/Jus)', label: 'Gable Top', category: 'Beverage Cartons', desc: 'Karton atap lancip untuk susu segar, jus, yogurt' },
  handlebag: { name: 'Takeaway Carrier / Handle Bag', label: 'Handle Bag', category: 'Shopping Bags', desc: 'Kemasan jinjing makanan ringan & kopi kekinian' },
  sachet: { name: 'Sachet Sachet / Sample Pack', label: 'Sachet Pack', category: 'Flexible Pouches', desc: 'Kemasan sekali pakai untuk masker, bubuk minuman, saus' },
  flatpillow: { name: 'Pillow Pack / Snack Bag', label: 'Pillow Pack', category: 'Flexible Pouches', desc: 'Kemasan bantal untuk keripik, permen, biskuit' }
};

export const FONT_PAIRINGS = [
  { id: 'modern-geo', name: 'Modern Geometric', display: 'Space Grotesk', body: 'Inter', mood: 'Clean, Tech, Contemporary' },
  { id: 'luxury-serif', name: 'Editorial Luxury', display: 'Playfair Display', body: 'Plus Jakarta Sans', mood: 'Mewah, Elegan, Klasik' },
  { id: 'bold-impact', name: 'Bold Retail Impact', display: 'Syne', body: 'Inter', mood: 'Berani, Enerjik, Distro' },
  { id: 'clean-minimal', name: 'Swiss Minimalist', display: 'Inter', body: 'Inter', mood: 'Fungsional, Netral, Medis' },
  { id: 'craft-organic', name: 'Craft & Heritage', display: 'DM Serif Display', body: 'Plus Jakarta Sans', mood: 'Organik, UMKM Naik Kelas, Hangat' },
  { id: 'playful-pop', name: 'Playful & Friendly', display: 'Fredoka', body: 'Plus Jakarta Sans', mood: 'Ceria, Anak Muda, F&B Ringan' }
];

export const PALETTE_PRESETS = [
  { name: 'Editorial Crimson (Default)', colors: ['#0d0d0d', '#e31e2b', '#f8f9fa', '#334155', '#94a3b8'] },
  { name: 'Organic Honey & Kraft', colors: ['#3d2b1f', '#d97706', '#f59e0b', '#fef3c7', '#fffbeb'] },
  { name: 'Botanical Skincare', colors: ['#1b4332', '#40916c', '#95d5b2', '#d8f3dc', '#ffffff'] },
  { name: 'Luxury Gold & Noir', colors: ['#0a0a0a', '#262626', '#d4af37', '#f5e1a4', '#fafafa'] },
  { name: 'Matcha & Cream', colors: ['#2d3a2d', '#5c7c54', '#a3b18a', '#dad7cd', '#f4f1de'] },
  { name: 'Vibrant Snack Pop', colors: ['#ff4d24', '#ffb703', '#2ec4b6', '#011627', '#ffffff'] },
  { name: 'Coastal Pastel', colors: ['#1d3557', '#457b9d', '#a8dadc', '#f1faee', '#e63946'] },
  { name: 'Coffee Roastery Earth', colors: ['#2b1b17', '#6f4e37', '#a67b5b', '#e6ccb2', '#f8f4f0'] }
];

export interface DesignPresetItem {
  label: string;
  palette: string[];
  fontDisplay: string;
  fontBody: string;
  keywords: string[];
}

export const DESIGN_PRESETS: Record<string, DesignPresetItem> = {
  natural: {
    label: 'Natural & Organic Craft',
    palette: ['#2F3B25', '#6B7A4A', '#C9A24B', '#EDE6D6', '#FFFFFF'],
    fontDisplay: 'DM Serif Display',
    fontBody: 'Plus Jakarta Sans',
    keywords: ['natural', 'organic', 'artisan', 'warm', 'authentic'],
  },
  luxury: {
    label: 'Editorial Luxury & Gold',
    palette: ['#0D0D0D', '#262626', '#D4AF37', '#F5E1A4', '#FAFAFA'],
    fontDisplay: 'Playfair Display',
    fontBody: 'Plus Jakarta Sans',
    keywords: ['luxury', 'refined', 'timeless', 'premium', 'prestige'],
  },
  modern: {
    label: 'Modern Bold Retail',
    palette: ['#0D0D0D', '#E31E2B', '#F8F9FA', '#334155', '#94A3B8'],
    fontDisplay: 'Space Grotesk',
    fontBody: 'Inter',
    keywords: ['modern', 'bold', 'clean', 'confident', 'sharp'],
  },
  playful: {
    label: 'Vibrant Snack & Youth',
    palette: ['#FF4D24', '#FFB703', '#2EC4B6', '#011627', '#FFFFFF'],
    fontDisplay: 'Syne',
    fontBody: 'Inter',
    keywords: ['playful', 'crunchy', 'energetic', 'fresh', 'fun'],
  },
  botanical: {
    label: 'Botanical Skincare Minimal',
    palette: ['#1B4332', '#40916C', '#95D5B2', '#D8F3DC', '#FFFFFF'],
    fontDisplay: 'Playfair Display',
    fontBody: 'Inter',
    keywords: ['clean beauty', 'calm', 'botanical', 'gentle', 'pure'],
  },
  coffee: {
    label: 'Coffee Roastery Earth',
    palette: ['#2B1B17', '#6F4E37', '#A67B5B', '#E6CCB2', '#F8F4F0'],
    fontDisplay: 'Space Grotesk',
    fontBody: 'Inter',
    keywords: ['roasted', 'craft', 'specialty', 'earthy', 'rich'],
  },
};

export const PRESETS = DESIGN_PRESETS;

// Preset profil pengguna demo netral (mode lokal / standalone — tanpa data email internal)
export const INITIAL_USERS: UserProfile[] = [
  {
    id: 'usr_lead_01',
    name: 'Lead Creative (Demo)',
    role: 'developer',
    email: 'studio@example.com',
    division: 'Creative Lead & System',
    avatarText: 'LC'
  },
  {
    id: 'usr_director_01',
    name: 'Creative Director (Demo)',
    role: 'bendahara',
    email: 'director@example.com',
    division: 'Brand Strategy & QA',
    avatarText: 'CD'
  },
  {
    id: 'usr_designer_01',
    name: 'Packaging Designer (Demo)',
    role: 'admin',
    email: 'designer@example.com',
    division: 'Logo & Packaging Design',
    avatarText: 'PD'
  },
  {
    id: 'usr_client_01',
    name: 'Perwakilan Klien (Demo)',
    role: 'client',
    email: 'client@example.com',
    division: 'Brand Owner / Reviewer',
    avatarText: 'KL'
  }
];

// Preset proyek contoh fiktif netral (aman untuk mode standalone / demo / lisensi white-label)
export const INITIAL_BRIEFS: BriefProject[] = [
  {
    id: 'proj_demo_01',
    briefNumber: 'OBEE-2026-001',
    clientName: 'CV Rimba Nusantara (Contoh)',
    brandName: 'Sari Rimba Honey',
    packageName: 'Full Branding & Kemasan Premium',
    category: 'Herbal & Wellness',
    status: 'approved',
    creatorName: 'Packaging Designer (Demo)',
    createdAt: '2026-02-18T08:30:00Z',
    updatedAt: '2026-02-20T14:20:00Z',
    personality: {
      ekonomisMewah: 4,
      feminimMaskulin: 3,
      tradisionalModern: 4,
      simpleRumit: 2,
      monoFullcolor: 3,
      anakDewasa: 4,
      funSerius: 4
    },
    lookfeel: ['Organik', 'Premium', 'Minimalist', 'Elegan'],
    jenisLogo: 'Kombinasi',
    bentukIcon: 'Natural / Organik',
    targetMarket: {
      economy: 'Premium / Luxury',
      age: 'Dewasa'
    },
    visualPhoto: {
      character: 'Moody / Dramatic',
      ratio: 'Square 1:1'
    },
    captionStyle: 'Storytelling hangat tentang kemurnian madu hutan tropis & proses panen alami.',
    notes: 'Contoh proyek kemasan botol kaca 250 ml dengan aksen foil emas dan label tahan lembap.',
    palette: ['#2c221e', '#d97706', '#f59e0b', '#fef3c7', '#ffffff'],
    fontDisplay: 'Playfair Display',
    fontBody: 'Plus Jakarta Sans',
    keywords: ['Pure Honey', 'Raw Nectar', 'Organic', 'Natural', 'Artisan'],
    refImages: [],
    mockupConfig: {
      shape: 'jar',
      color: '#d97706',
      scene: 'kraft',
      logo: null,
      logoScale: 0.9,
      logoX: 0,
      logoY: -5,
      logoRot: 0,
      prodName: 'SARI RIMBA',
      prodTag: 'RAW FOREST HONEY • 250 ML',
      textFont: 'Playfair Display',
      textColor: '#ffffff',
      textSize: 16,
      textY: 28,
      texture: 'kraft-grain',
      textureOpacity: 25,
      materialStyle: 'matte',
      windowEnabled: false,
      extraImages: [],
      extraTexts: []
    },
    sceneConfig: {
      items: [
        { id: 1, shape: 'jar', color: '#d97706' },
        { id: 2, shape: 'box', color: '#2c221e' },
        { id: 3, shape: 'kraftbag', color: '#b45309' }
      ],
      showLogo: true,
      scene: 'kraft'
    },
    packagingSpec: {
      talentaName: 'Packaging Designer (Demo)',
      mentorName: 'Creative Director (Demo)',
      businessName: 'CV Rimba Nusantara (Contoh)',
      phone: '0812-0000-0001',
      productName: 'Sari Rimba Raw Forest Honey',
      pirtNumber: '[Contoh / Wajib Verifikasi Klien]',
      halalNumber: '[Contoh / Wajib Verifikasi Klien]',
      bpomNumber: '[Contoh / Wajib Verifikasi Klien]',
      producedIn: 'Indonesia (Contoh Lokasi Produksi)',
      tagline: '100% Madu Hutan Murni · Panen Lestari',
      netto: '250 ml / 350 gram',
      nutritionFacts: 'Energi Total: 60 kkal | Karbohidrat Total: 17g | Gula Alami: 16g (per 21g saji)',
      ingredients: '100% Madu Hutan Murni Raw (Tanpa Pemanis Tambahan & Tanpa Pengawet).',
      productPhotoRef: 'Cahaya pagi hangat (golden backlight), alas kayu natural, sendok madu kayu.',
      socialMedia: '@saririmba.demo · contohbrand.id',
      targetMarketDesc: 'Keluarga modern & konsumen gaya hidup sehat usia 25–48 tahun.',
      priceRange: 'Rp 85.000 - Rp 120.000',
      labelDimensions: '18.5 cm x 6.5 cm (Full Wrap Jar) + Segel Tutup 2.5 cm x 9 cm',
      packagingType: 'Jar Kaca 250 ml Tutup Metal Hitam Matte + Kotak Giftbox Kraft',
      colorNotes: 'Coklat Gelap (#2C221E), Amber Madu (#D97706), Emas Foil (#F59E0B), Krem Hangat (#FEF3C7)',
      labelMaterial: 'Stiker Vinyl Matte Tahan Air + Spot UV Emas',
      logoReadiness: 'Sudah Ada Siap Pakai',
      accDate: '2026-02-20',
      accTalentaSignature: 'Packaging Designer',
      accClientSignature: 'Perwakilan Klien'
    },
    verifiedBy: 'Creative Director (Demo)',
    verifiedAt: '2026-02-20T14:20:00Z'
  },
  {
    id: 'proj_demo_02',
    briefNumber: 'OBEE-2026-002',
    clientName: 'PT Cemilan Kreasi (Contoh)',
    brandName: 'Kriuk Rasa Nusantara',
    packageName: 'Packaging Standing Pouch & Visual Guideline',
    category: 'Snack & Confectionery',
    status: 'waiting_client',
    creatorName: 'Packaging Designer (Demo)',
    createdAt: '2026-02-22T10:15:00Z',
    updatedAt: '2026-02-24T11:00:00Z',
    personality: {
      ekonomisMewah: 2,
      feminimMaskulin: 3,
      tradisionalModern: 5,
      simpleRumit: 2,
      monoFullcolor: 5,
      anakDewasa: 2,
      funSerius: 1
    },
    lookfeel: ['Playful', 'Modern', 'Clean'],
    jenisLogo: 'Logotype',
    bentukIcon: 'Maskot / Karakter',
    targetMarket: {
      economy: 'Menengah Bawah',
      age: 'Remaja'
    },
    visualPhoto: {
      character: 'High Key',
      ratio: 'Story / Reels 9:16'
    },
    captionStyle: 'Santai, ringkas, dan mudah dibaca untuk audiens muda & camilan harian.',
    notes: 'Fokus keterbacaan rasa & berat bersih dari jarak 1,5 meter di rak minimarket.',
    palette: ['#ff4d24', '#ffb703', '#2ec4b6', '#011627', '#ffffff'],
    fontDisplay: 'Syne',
    fontBody: 'Inter',
    keywords: ['Crunchy', 'Spicy', 'Fun', 'Vibrant', 'Youth'],
    refImages: [],
    mockupConfig: {
      shape: 'zipperpouch',
      color: '#ff4d24',
      scene: 'studio-light',
      logo: null,
      logoScale: 1.0,
      logoX: 0,
      logoY: -10,
      logoRot: 0,
      prodName: 'KRIUK RASA',
      prodTag: 'BALADO PEDAS MANIS • 100G',
      textFont: 'Syne',
      textColor: '#ffffff',
      textSize: 18,
      textY: 32,
      texture: 'none',
      textureOpacity: 0,
      materialStyle: 'glossy',
      windowEnabled: true,
      extraImages: [],
      extraTexts: []
    },
    sceneConfig: {
      items: [
        { id: 1, shape: 'zipperpouch', color: '#ff4d24' },
        { id: 2, shape: 'zipperpouch', color: '#ffb703' },
        { id: 3, shape: 'zipperpouch', color: '#2ec4b6' }
      ],
      showLogo: true,
      scene: 'studio-light'
    }
  },
  {
    id: 'proj_demo_03',
    briefNumber: 'OBEE-2026-003',
    clientName: 'Liora Skincare Studio (Contoh)',
    brandName: 'Liora Botanical Care',
    packageName: 'Logo Rebranding & Skincare Packaging Set',
    category: 'Skincare & Beauty',
    status: 'review_internal',
    creatorName: 'Lead Creative (Demo)',
    createdAt: '2026-02-25T09:00:00Z',
    updatedAt: '2026-02-25T16:40:00Z',
    personality: {
      ekonomisMewah: 5,
      feminimMaskulin: 1,
      tradisionalModern: 5,
      simpleRumit: 1,
      monoFullcolor: 2,
      anakDewasa: 4,
      funSerius: 4
    },
    lookfeel: ['Minimalist', 'Feminim', 'Clean', 'Elegan'],
    jenisLogo: 'Logotype',
    bentukIcon: 'Geometris',
    targetMarket: {
      economy: 'Premium / Luxury',
      age: 'Dewasa'
    },
    visualPhoto: {
      character: 'Clean Minimalist',
      ratio: 'Potrait 4:3'
    },
    captionStyle: 'Edukatif, tenang, berbasis manfaat bahan aktif tanpa klaim berlebihan.',
    notes: 'Kemasan matte lembut dengan aksen huruf bersih dan hierarki komposisi yang mudah dibaca.',
    palette: ['#1b4332', '#40916c', '#95d5b2', '#d8f3dc', '#ffffff'],
    fontDisplay: 'Playfair Display',
    fontBody: 'Inter',
    keywords: ['Clean Beauty', 'Botanical', 'Serene', 'Calm', 'Minimal'],
    refImages: [],
    mockupConfig: {
      shape: 'bottle',
      color: '#40916c',
      scene: 'studio-light',
      logo: null,
      logoScale: 0.85,
      logoX: 0,
      logoY: -8,
      logoRot: 0,
      prodName: 'LIORA CARE',
      prodTag: 'HYDRATING BOTANICAL SERUM • 30 ML',
      textFont: 'Playfair Display',
      textColor: '#ffffff',
      textSize: 15,
      textY: 30,
      texture: 'linen',
      textureOpacity: 20,
      materialStyle: 'matte',
      windowEnabled: false,
      extraImages: [],
      extraTexts: []
    },
    sceneConfig: {
      items: [
        { id: 1, shape: 'bottle', color: '#40916c' },
        { id: 2, shape: 'tube', color: '#95d5b2' },
        { id: 3, shape: 'jar', color: '#1b4332' }
      ],
      showLogo: true,
      scene: 'studio-light'
    }
  }
];
