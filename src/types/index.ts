export type Role = 'developer' | 'bendahara' | 'admin' | 'client';

export interface UserProfile {
  id: string;
  name: string;
  role: Role;
  email: string;
  division: string;
  avatarText: string;
}

export type BriefStatus = 
  | 'draft'
  | 'review_internal'
  | 'waiting_client'
  | 'revision'
  | 'approved';

export interface PersonalityScores {
  ekonomisMewah: number;     // 1: Ekonomis, 5: Mewah
  feminimMaskulin: number;   // 1: Feminim, 5: Maskulin
  tradisionalModern: number; // 1: Tradisional, 5: Modern
  simpleRumit: number;       // 1: Simple, 5: Rumit
  monoFullcolor: number;     // 1: Monochrome, 5: Full Color
  anakDewasa: number;        // 1: Anak, 5: Dewasa
  funSerius: number;         // 1: Fun, 5: Serius
}

export type PackagingShapeKey =
  | 'box'
  | 'pouch'
  | 'bottle'
  | 'jar'
  | 'tube'
  | 'paperbag'
  | 'kraftbag'
  | 'giftbox'
  | 'mailerbox'
  | 'canister'
  | 'standpouch'
  | 'flowbag'
  | 'zipperpouch'
  | 'gabletop'
  | 'handlebag'
  | 'sachet'
  | 'flatpillow';

export type MaterialStyle = 'glossy' | 'matte' | 'kraft';

export type TextureType = 'none' | 'kraft-grain' | 'linen' | 'canvas' | 'dots';

export interface ExtraImageLayer {
  id: string | number;
  src: string;
  x: number;      // 0 - 100 percentage
  y: number;      // 0 - 100 percentage
  scale: number;
  rot: number;
}

export interface ExtraTextLayer {
  id: string | number;
  text: string;
  font: string;
  size: number;
  color: string;
  x: number;      // 0 - 100 percentage
  y: number;      // 0 - 100 percentage
  rot: number;
}

export interface MockupConfig {
  shape: PackagingShapeKey;
  color: string;
  scene: 'studio-light' | 'studio-dark' | 'kraft';
  logo: string | null;
  logoScale: number;
  logoX: number;
  logoY: number;
  logoRot: number;
  prodName: string;
  prodTag: string;
  textFont: string;
  textColor: string;
  textSize: number;
  textY: number;
  texture: TextureType;
  textureOpacity: number;
  materialStyle: MaterialStyle;
  windowEnabled: boolean;
  extraImages: ExtraImageLayer[];
  extraTexts: ExtraTextLayer[];
}

export interface SceneItem {
  id: number;
  shape: PackagingShapeKey;
  color: string;
}

export interface SceneConfig {
  items: SceneItem[];
  showLogo: boolean;
  scene: 'studio-light' | 'studio-dark' | 'kraft';
}

export interface TargetMarket {
  economy: 'Menengah Bawah' | 'Menengah Atas' | 'Premium / Luxury';
  age: 'Anak-anak' | 'Remaja' | 'Dewasa' | 'Semua Usia';
}

export interface VisualPhotoGuide {
  character: 'Low Key' | 'High Key' | 'Normal' | 'Moody / Dramatic' | 'Clean Minimalist';
  ratio: 'Square 1:1' | 'Landscape 16:9' | 'Potrait 4:3' | 'Story / Reels 9:16';
}

export interface PackagingLegalAndContent {
  talentaName: string;         // e.g. "Desainer Kemasan"
  mentorName: string;          // e.g. "Creative Director"
  businessName: string;        // e.g. "CV Rimba Nusantara (Demo)"
  phone: string;               // e.g. "0812-0000-0000"
  productName: string;         // e.g. "Sari Rimba Pure Honey"
  pirtNumber: string;          // e.g. "[Contoh / Verifikasi Klien]"
  halalNumber: string;         // e.g. "[Contoh / Verifikasi Klien]"
  bpomNumber: string;          // e.g. "[Contoh / Verifikasi Klien]"
  producedIn: string;          // e.g. "Indonesia"
  tagline: string;             // e.g. "Madu Murni Alami dari Hutan Tropis"
  netto: string;               // e.g. "250 ml / 350 gram"
  nutritionFacts: string;      // Informasi Nilai Gizi
  ingredients: string;         // Komposisi Bahan
  productPhotoRef: string;     // URL atau catatan foto produk
  socialMedia: string;         // e.g. "@contohbrand · contohbrand.id"
  // Halaman 2: Spesifikasi Fisik & Labeling
  targetMarketDesc: string;    // e.g. "Keluarga modern & pecinta produk kesehatan alami usia 25-45"
  priceRange: string;          // e.g. "Rp 45.000 - Rp 65.000"
  labelDimensions: string;     // e.g. "18 cm x 6.5 cm (Full Wrap Jar)"
  packagingType: string;       // e.g. "Jar Kaca Segi Enam (Hexagonal Glass Jar)"
  colorNotes: string;          // e.g. "Kuning Keemasan (#F59E0B), Hitam Slate (#1E293B), Emas Foil"
  labelMaterial: string;       // e.g. "Stiker Vinyl Matte + Spot UV Foil Emas"
  logoReadiness: 'Sudah Ada Siap Pakai' | 'Perlu Redesign' | 'Belum Ada (Dibuatkan Baru)';
  // Strip Approval Formal
  accDate?: string;            // e.g. "2026-11-04"
  accTalentaSignature?: string;// e.g. "Desainer Kemasan"
  accClientSignature?: string; // e.g. "Perwakilan Klien"
}

export type PouchShapeId = 'box-pouch' | 'standup-doypack' | 'tall-gusset';

export type OrnamentStyleId = 'heritage-mandala' | 'botanical-foil' | 'geometric-sash';

export interface PackagingDimensions {
  widthMm: number;
  heightMm: number;
  gussetMm: number;
  bleedMm: number;
  safeMarginMm: number;
  sealMarginMm: number;
  zipperOffsetMm: number;
  valveDiameterMm?: number;
  valveTopOffsetMm?: number;
}

export interface PackagingThemeColors {
  canvasBase: string;
  highlightGrad: string;
  foilAccent: string;
  textPrimary: string;
  textSecondary: string;
  surfaceDark: string;
}

export interface PackagingBrandCopy {
  brandTitle: string;
  brandSubtitle: string;
  tagline: string;
  variantName: string;
  flavorNotes: string;
  backStory: string;
  servingSuggestion: string;
  ingredients: string;
  manufacturer: string;
  certifications: string;
  ean13Code: string;
}

export interface PackagingImageBindings {
  topAtmosphereUrl: string | null;
  bottomProductUrl: string | null;
  naturalAccentUrl: string | null;
  topOpacity: number;
  bottomOpacity: number;
  accentOpacity: number;
}

export interface PackagingComparisonSnapshot {
  id: string;
  label: string;
  pouchShape: PouchShapeId;
  ornamentStyle: OrnamentStyleId;
  dimensions: PackagingDimensions;
  netWeight: string;
  themeColors: PackagingThemeColors;
  createdAt: string;
}

export interface PackagingProject {
  pouchShape: PouchShapeId;
  ornamentStyle: OrnamentStyleId;
  dimensions: PackagingDimensions;
  netWeight: string;
  showPrintMarks: boolean;
  previewMode: 'full' | 'background-only';
  laminationMaterial: string;
  spotFinishing: string;
  themeColors: PackagingThemeColors;
  brandCopy: PackagingBrandCopy;
  imageBindings: PackagingImageBindings;
  comparisonSnapshots?: PackagingComparisonSnapshot[];
}

export interface MoodNoteItem {
  id: string;
  title: string;
  content: string;
  category: 'Tagline' | 'Story Belakang' | 'Saran Penyajian' | 'Catatan Rasa' | 'Arahan Visual';
  createdAt: string;
}

export interface BriefProject {
  id: string;
  briefNumber: string;         // e.g. "OBEE-2026-001"
  clientName: string;          // e.g. "CV Rimba Nusantara (Demo)"
  brandName: string;           // e.g. "Sari Rimba Honey"
  packageName: string;         // e.g. "Full Branding & Foto Produk"
  category: string;            // e.g. "Food & Beverages"
  status: BriefStatus;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
  personality: PersonalityScores;
  lookfeel: string[];
  jenisLogo: string;
  bentukIcon: string;
  targetMarket: TargetMarket;
  visualPhoto: VisualPhotoGuide;
  captionStyle: string;
  notes: string;
  moodNotes?: MoodNoteItem[];
  palette: string[];
  fontDisplay: string;
  fontBody: string;
  keywords: string[];
  refImages: string[];
  mockupConfig: MockupConfig;
  sceneConfig: SceneConfig;
  packagingSpec?: PackagingLegalAndContent;
  packagingProject?: PackagingProject;
  brandBrain?: BrandBrainProfile;
  brandAudits?: BrandAuditRecord[];
  auditRevisionNote?: string;
  approvalNotes?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  slidesUrl?: string;
  pdfUrl?: string;
}

export type BrandProfileMode = 'business' | 'personal' | 'community';

export interface BrandBrainKnowledgeDoc {
  id: string;
  title: string;
  sourceType: 'brandbook' | 'website' | 'brief' | 'notes';
  summary: string;
  addedAt: string;
}

export interface PackagingSegmentFocus {
  retail: string;
  giftHampers: string;
  b2bWholesale: string;
}

export interface FrontOfPackHierarchy {
  primaryHook: string;        // 3-6 kata hook pembeda nyata (anti-klise)
  technicalProof: string;     // Bukti teknis / material singkat
  trustBadgeSlots: string[];  // BPOM / P-IRT / Halal (atau [Wajib Verifikasi Klien])
  netWeightSlot: string;      // Netto / berat bersih jelas
}

export interface BackOfPackCompliance {
  measuredUsageSteps: string[]; // Cara pakai terukur dengan takaran pasti
  ethicsDisclaimer: string;     // Batas etika & anti-overclaim medis
  verificationFlags: string[];  // Daftar data yang masih [Wajib Verifikasi Klien]
}

export interface PackagingValueProposition {
  segments: PackagingSegmentFocus;
  vpOneLiner: string;
  frontOfPack: FrontOfPackHierarchy;
  backOfPack: BackOfPackCompliance;
}

export type BrandProfileFontStyle =
  | 'modern-sans'
  | 'editorial-serif'
  | 'editorial-soft'
  | 'bold-promo';

export type BrandProfileLayoutStyle =
  | 'editorial-card'
  | 'minimal-frame'
  | 'bold-split';

export interface BrandProfileTargetAudienceV1 {
  demographics: string;
  psychographics: string;
  corePainPoints: string[];
}

export interface BrandProfileVisualIdentityV1 {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  fontStyle: BrandProfileFontStyle;
  layoutStyle: BrandProfileLayoutStyle;
  logoDataUrl?: string;
  watermarkHandle?: string;
  canvaWorkspaceUrl?: string;
}

export interface BrandBrainProfile {
  profileMode: BrandProfileMode;
  industryNiche?: string;
  defaultLanguage?: 'id' | 'en';
  brandSummary: string;
  tagline: string;
  usp: string;
  brandPromise: string;
  coreValues: string[];
  targetAudience: string;
  targetAudienceDetail?: BrandProfileTargetAudienceV1;
  audiencePainPoints: string[];
  competitors: string[];
  marketDifferentiator: string;
  toneOfVoice: string;
  doUseWords: string[];
  avoidWords: string[];
  samplePhrases: string[];
  visualStyleRules: string;
  photographyDirection: string;
  visualDonts: string[];
  primaryColors: string[];
  typographyDisplay: string;
  typographyBody: string;
  visualIdentityV1?: BrandProfileVisualIdentityV1;
  logoReferenceUrl: string | null;
  websiteUrl: string;
  instagramHandle: string;
  packagingVP?: PackagingValueProposition;
  knowledgeDocs: BrandBrainKnowledgeDoc[];
  /** Field opsional lanjutan dari workflow lintas-tool yang dijaga utuh saat round-trip Export/Import */
  personalProfile?: Record<string, unknown>;
  showcaseProjects?: unknown[];
  characterAssets?: unknown[];
  valuePropositionArchitecture?: Record<string, unknown>;
  researchMemory?: Record<string, unknown>;
  updatedAt: string;
}

export type BrandAuditChannel =
  | 'logo'
  | 'photo'
  | 'poster'
  | 'instagram-feed'
  | 'website'
  | 'packaging'
  | 'other';

export type BrandAuditVerdict = 'on-brand' | 'needs-adjustment' | 'off-brand';

export interface BrandAuditDimensionScore {
  key: 'color' | 'typography' | 'visual-style' | 'identity' | 'tone-copy' | 'audience';
  label: string;
  score: number; // 0 - 100
  note: string;
}

export type SilentSellingDimensionKey =
  | 'hook-3s'
  | 'segment-clash'
  | 'rational-value'
  | 'trust-ethics'
  | 'cta-mobile';

export interface SilentSellingDimensionScore {
  key: SilentSellingDimensionKey;
  label: string;
  score: number; // 0 - 100
  note: string;
}

export type VpTestVerdict = 'LOLOS' | 'SETENGAH LOLOS' | 'BELUM LOLOS';

export interface VpTestItem {
  verdict: VpTestVerdict;
  reason: string;
}

export interface ThreeVpTestsResult {
  soWhat: VpTestItem;              // 1. Uji "Lalu Kenapa?"
  provable: VpTestItem;            // 2. Uji "Bisa Dibantah?"
  competitorCopyable: VpTestItem;  // 3. Uji "Bisa Ditiru Pesaing?"
}

export interface CopyBeforeAfterPair {
  before: string;
  after: string;
}

export interface CopyRevisionKit {
  frontHeadline: CopyBeforeAfterPair;
  proofSubheadline: CopyBeforeAfterPair;
  priceVariantLabel: CopyBeforeAfterPair;
  trustSignals: CopyBeforeAfterPair;
  footerCta: CopyBeforeAfterPair;
}

export interface BrandAuditDeviation {
  severity: 'high' | 'medium' | 'low';
  area: string;
  issue: string;
  evidence: string;
}

export interface BrandAuditActionItem {
  id: string;
  title: string;
  detail: string;
  priority: 'high' | 'medium' | 'low';
  done: boolean;
}

export interface VisualAuditAnnotation {
  id: string;
  pinNumber: number;
  kind: 'fix' | 'keep';
  priority: 'high' | 'medium' | 'low';
  areaLabel: string;
  instruction: string;
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 image coordinates */
  box: [number, number, number, number];
}

export interface BrandAuditRecord {
  id: string;
  channel: BrandAuditChannel;
  assetTitle: string;
  assetPreviewUrl: string | null;
  websiteUrl?: string;
  copyText?: string;
  overallScore: number; // 0 - 100 (combined average for backward compat)
  visualConsistencyScore?: number; // Skor 1: Estetika & Konsistensi Identitas Visual (0 - 100)
  silentSellingScore?: number;     // Skor 2: Kekuatan Value Proposition & Silent Selling (0 - 100)
  verdict: BrandAuditVerdict;
  executiveSummary: string;
  dimensions: BrandAuditDimensionScore[];
  silentSellingDimensions?: SilentSellingDimensionScore[];
  segmentClashDetected?: boolean;
  segmentClashRecommendation?: string;
  vpTests?: ThreeVpTestsResult;
  copyRevisionKit?: CopyRevisionKit;
  visualAnnotations?: VisualAuditAnnotation[];
  detectedColors: string[];
  strengths: string[];
  deviations: BrandAuditDeviation[];
  avoidWordsDetected: string[];
  actionItems: BrandAuditActionItem[];
  analyzedAt: string;
}

export interface GasConfig {
  webAppUrl: string;
  spreadsheetId: string;
  lastSyncTime: string | null;
  isConnected: boolean;
  autoSync: boolean;
  latencyMs?: number;
}

export type ActiveTab = 
  | 'pipeline'
  | 'brief'
  | 'brand-brain'
  | 'brand-audit'
  | 'mood'
  | 'mockup'
  | 'dieline-studio'
  | 'scene'
  | 'photo-studio'
  | 'client-review';

export type LightType = 'key' | 'fill' | 'rim' | 'back' | 'hair' | 'bounce';
export type LightModifier = 'Softbox Octa' | 'Beauty Dish' | 'Hard Reflector' | 'Snoot' | 'Scrim Diffuser' | 'Stripbox' | 'White Foamcore';

export interface StudioLight {
  id: string;
  name: string;
  type: LightType;
  x: number; // 0 - 100 percentage inside studio floor
  y: number; // 0 - 100 percentage inside studio floor
  angle: number; // 0 - 360 degrees
  power: number; // 1 - 100%
  kelvin: number; // 3200K - 6500K
  modifier: LightModifier;
  active: boolean;
}

export type PhotoAspect = '1:1' | '4:5' | '9:16' | '16:9';
export type PhotoAngle = 'Hero 45°' | 'Flat Lay 90°' | 'Eye Level 0°' | 'Macro Detail' | 'In-Hand Lifestyle' | 'Dynamic Splash/Action';
export type ShotStatus = 'Planned' | 'Tested' | 'Approved' | 'Completed';

export interface PhotoShotItem {
  id: string;
  title: string;
  format: PhotoAspect;
  angle: PhotoAngle;
  platform: 'Instagram Feed' | 'Instagram Reels / TikTok' | 'E-Commerce Catalog' | 'Website Hero Banner' | 'Print Ad / Billboard';
  propNotes: string;
  lightingNotes: string;
  status: ShotStatus;
  refImage?: string;
}

export interface PhotoReferenceImage {
  id: string;
  url: string;
  title: string;
  category: 'Lighting' | 'Framing & Angle' | 'Props & Styling' | 'Color Tone' | 'Other';
  note?: string;
}

export interface PhotoShootConcept {
  id: string;
  briefId?: string; // Optional link to BriefProject
  title: string;
  clientName: string;
  brandName: string;
  campaignType: 'Hybrid Commercial & Social' | 'Commercial Catalog' | 'Social Media Feeds' | 'Reels / Video Campaign';
  themeMood: string; // e.g., 'Earthy Warm & Organic', 'Clean Minimalist Clinical', 'Moody High-End Dark', 'Sunlit Golden Hour'
  surfaceKey: string;
  customSurfaceName?: string;
  selectedProps: string[];
  palette: string[];
  cameraSettings: {
    lens: string; // e.g. 50mm f/1.8, 85mm f/1.4, 100mm Macro
    shutter: string; // e.g. 1/160s, 1/250s
    aperture: string; // e.g. f/2.8, f/5.6, f/8
    iso: string; // e.g. ISO 100
  };
  lights: StudioLight[];
  shots: PhotoShotItem[];
  referenceImages: PhotoReferenceImage[];
  colorGradingNotes: string;
  callSheetDate: string;
  callSheetLocation: string;
  photographerName: string;
  stylistName: string;
  updatedAt: string;
}
