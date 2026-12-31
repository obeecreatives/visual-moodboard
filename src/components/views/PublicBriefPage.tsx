import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PackagingShapeKey,
  PersonalityScores,
  TargetMarket,
} from '../../types';
import {
  APP_BRAND,
  buildBriefStudioCtaLink,
  buildInstagramProfileLink,
} from '../../config/appBrand';
import {
  LOOK_AND_FEEL_OPTIONS,
  PACKAGING_CATEGORIES,
  PALETTE_PRESETS,
  PERSONALITY_PAIRS,
  SHAPE_LABELS,
} from '../../data/presets';
import { compressImageFile } from '../../utils/brandBrainDefaults';
import {
  buildMiniBriefBrandProfileV1,
  exportMiniBriefPdf,
  MiniBriefFormData,
} from '../../utils/miniBriefPdf';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileJson,
  Instagram,
  MessageCircle,
  Package,
  Pencil,
  Upload,
  X,
} from 'lucide-react';

const CURATED_PUBLIC_SHAPES: PackagingShapeKey[] = [
  'box',
  'zipperpouch',
  'pouch',
  'standpouch',
  'bottle',
  'jar',
  'tube',
  'canister',
  'giftbox',
  'mailerbox',
  'paperbag',
  'sachet',
];

const ECONOMY_OPTIONS: TargetMarket['economy'][] = [
  'Menengah Bawah',
  'Menengah Atas',
  'Premium / Luxury',
];

const AGE_OPTIONS: TargetMarket['age'][] = [
  'Anak-anak',
  'Remaja',
  'Dewasa',
  'Semua Usia',
];

const STEP_LABELS = [
  { num: 1, title: 'Identitas & Produk' },
  { num: 2, title: 'Target Pasar & 7 Personality' },
  { num: 3, title: 'Kemasan & Foto Produk' },
] as const;

const INITIAL_FORM_DATA: MiniBriefFormData = {
  brandName: '',
  contactName: '',
  category: PACKAGING_CATEGORIES[0],
  productDescription: '',
  usp: '',
  instagramOrContact: '',
  targetMarket: {
    economy: 'Menengah Atas',
    age: 'Dewasa',
  },
  audienceNotes: '',
  personality: {
    ekonomisMewah: 3,
    feminimMaskulin: 3,
    tradisionalModern: 4,
    simpleRumit: 2,
    monoFullcolor: 3,
    anakDewasa: 4,
    funSerius: 3,
  },
  lookfeel: ['Modern', 'Clean'],
  paletteName: PALETTE_PRESETS[0].name,
  palette: PALETTE_PRESETS[0].colors,
  packagingShape: 'box',
  estimatedNetto: '',
  packagingNotes: '',
  productPhoto: null,
  logoAsset: null,
};

/**
 * Mode Publik Ringan `/brief` — 100% terisolasi dari workspace internal, pipeline,
 * konfigurasi Apps Script, dan data proyek tim. Berjalan penuh di sisi client.
 */
export const PublicBriefPage: React.FC = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showResult, setShowResult] = useState(false);
  const [form, setForm] = useState<MiniBriefFormData>(INITIAL_FORM_DATA);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Pastikan halaman publik selalu tampil pada kanvas terang yang bersih
  useEffect(() => {
    const hadDark = document.documentElement.classList.contains('dark');
    document.documentElement.classList.remove('dark');
    const prevTitle = document.title;
    document.title = `Mini Brand & Packaging Brief — ${APP_BRAND.appName}`;
    return () => {
      document.title = prevTitle;
      if (hadDark) {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  const shapeInfo = useMemo(() => SHAPE_LABELS[form.packagingShape], [form.packagingShape]);
  const studioCtaHref = useMemo(
    () => buildBriefStudioCtaLink(form.brandName),
    [form.brandName]
  );
  const instagramHref = useMemo(() => buildInstagramProfileLink(), []);

  const notifyAction = (msg: string) => {
    setDownloadNote(msg);
    setTimeout(() => setDownloadNote(null), 3200);
  };

  const handleToggleLookFeel = (tag: string) => {
    setForm(prev => {
      const exists = prev.lookfeel.includes(tag);
      if (exists) {
        return { ...prev, lookfeel: prev.lookfeel.filter(item => item !== tag) };
      }
      if (prev.lookfeel.length >= 5) return prev;
      return { ...prev, lookfeel: [...prev.lookfeel, tag] };
    });
  };

  const handlePersonalityChange = (key: keyof PersonalityScores, value: number) => {
    setForm(prev => ({
      ...prev,
      personality: {
        ...prev.personality,
        [key]: value,
      },
    }));
  };

  const handleImageUpload = async (
    file: File,
    field: 'productPhoto' | 'logoAsset'
  ) => {
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Format gambar harus PNG, JPG, atau WEBP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      const maxDim = field === 'logoAsset' ? 800 : 1200;
      const compressed = await compressImageFile(file, maxDim, 0.85);
      setForm(prev => ({
        ...prev,
        [field]: {
          dataUrl: compressed.dataUrl,
          mimeType: compressed.mimeType,
          fileName: file.name,
        },
      }));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file gambar.');
    }
  };

  const handleNextStep = () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!form.brandName.trim()) {
        setErrorMsg('Isi nama brand atau produk terlebih dahulu.');
        return;
      }
      if (!form.productDescription.trim()) {
        setErrorMsg('Tuliskan deskripsi singkat produk Anda agar brief lebih informatif.');
        return;
      }
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (step === 2) {
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setShowResult(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdf = () => {
    exportMiniBriefPdf(form);
    notifyAction('PDF 1 halaman Mini Brand & Packaging Brief berhasil diunduh.');
  };

  const handleDownloadJson = () => {
    const doc = buildMiniBriefBrandProfileV1(form);
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const slug =
      (form.brandName || 'brand')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'brand';
    const a = document.createElement('a');
    a.href = url;
    a.download = `brand-profile.v1-${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifyAction('Brief JSON standar (brand-profile.v1.json) berhasil diunduh.');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col">
      {/* Top Bar — 3-zone clean editorial header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {APP_BRAND.logoUrl ? (
              <img
                src={APP_BRAND.logoUrl}
                alt={APP_BRAND.appName}
                className="h-7 w-7 rounded-lg object-contain shrink-0"
              />
            ) : (
              <div
                className="h-7 w-7 rounded-lg flex items-center justify-center text-white text-sm font-black shrink-0"
                style={{ backgroundColor: APP_BRAND.accentColor }}
              >
                {APP_BRAND.logoInitial}
              </div>
            )}
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {APP_BRAND.wordmarkPrefix}
              {APP_BRAND.wordmarkSuffix && (
                <span style={{ color: APP_BRAND.accentColor }}>{APP_BRAND.wordmarkSuffix}</span>
              )}
            </span>
          </div>

          <span className="hidden sm:inline text-xs font-medium text-slate-500">
            Mini Brand &amp; Packaging Brief · Gratis &amp; Instan
          </span>

          <a
            href={studioCtaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            style={{ backgroundColor: APP_BRAND.accentColor }}
          >
            <MessageCircle size={14} />
            <span>{APP_BRAND.briefCtaLabel}</span>
          </a>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 sm:py-10">
        {/* Quiet unboxed intro line */}
        <div className="mb-6">
          <p className="text-xs font-medium text-slate-500">
            Formulir Ringkas 3 Langkah · Hasil PDF 1 Halaman di Browser · Tanpa Login
          </p>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
            style={{ textWrap: 'balance' }}
          >
            {showResult
              ? 'Mini Brand & Packaging Brief Anda Siap Diunduh'
              : 'Susun Mini Brand & Packaging Brief dalam 3 Menit'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
            {showResult
              ? 'Simpan dokumen ringkas 1 halaman ini sebagai pegangan saat berdiskusi dengan desainer kemasan, percetakan, atau tim studio.'
              : 'Cocok untuk UMKM dan pemilik produk yang ingin merapikan arah visual, karakter merek, dan pilihan kemasan sebelum masuk tahap desain.'}
          </p>
        </div>

        {/* Stepper Bar (only in form mode) */}
        {!showResult && (
          <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
            {STEP_LABELS.map(item => {
              const isCurrent = step === item.num;
              const isCompleted = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => {
                    if (item.num < step) {
                      setErrorMsg(null);
                      setStep(item.num as 1 | 2 | 3);
                    }
                  }}
                  className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                    isCurrent
                      ? 'bg-white border-slate-900 shadow-xs'
                      : isCompleted
                        ? 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
                        : 'bg-slate-100/70 border-slate-200/80 cursor-default'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        isCurrent
                          ? 'text-slate-900'
                          : isCompleted
                            ? 'text-emerald-700'
                            : 'text-slate-400'
                      }`}
                    >
                      0{item.num}
                    </span>
                    {isCompleted && <Check size={13} className="text-emerald-600" />}
                  </div>
                  <p
                    className={`mt-1 text-xs sm:text-sm font-semibold truncate ${
                      isCurrent || isCompleted ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {item.title}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {downloadNote && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
            <Check size={14} />
            <span>{downloadNote}</span>
          </div>
        )}

        {/* ==================== FORM MODE ==================== */}
        {!showResult ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-8 shadow-xs">
            {/* STEP 1: IDENTITAS & PRODUK */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Langkah 1 · Identitas &amp; Produk
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Ceritakan merek dan produk utama yang sedang Anda siapkan kemasannya.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="brief-brand-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nama Brand / Produk <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="brief-brand-name"
                      type="text"
                      maxLength={100}
                      value={form.brandName}
                      onChange={e => setForm(prev => ({ ...prev, brandName: e.target.value }))}
                      placeholder="Contoh: Kopi Lembah Hijau / Sari Madu Alam"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="brief-category"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Kategori Produk
                    </label>
                    <select
                      id="brief-category"
                      value={form.category}
                      onChange={e => setForm(prev => ({ ...prev, category: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {PACKAGING_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="brief-contact-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nama Pemilik / PIC <span className="font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                      id="brief-contact-name"
                      type="text"
                      maxLength={80}
                      value={form.contactName}
                      onChange={e => setForm(prev => ({ ...prev, contactName: e.target.value }))}
                      placeholder="Nama Anda atau nama usaha"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="brief-ig"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Akun Instagram / Kontak <span className="font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                      id="brief-ig"
                      type="text"
                      maxLength={80}
                      value={form.instagramOrContact}
                      onChange={e => setForm(prev => ({ ...prev, instagramOrContact: e.target.value }))}
                      placeholder="Contoh: @namabrand atau 0812xxxx"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="brief-desc"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Deskripsi Singkat Produk <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="brief-desc"
                    rows={3}
                    maxLength={400}
                    value={form.productDescription}
                    onChange={e =>
                      setForm(prev => ({ ...prev, productDescription: e.target.value }))
                    }
                    placeholder="Jelaskan apa produknya, varian rasa/jenisnya, serta kisaran harga jual."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none resize-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brief-usp"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Keunggulan Utama (USP) <span className="font-normal text-slate-400">(opsional)</span>
                  </label>
                  <input
                    id="brief-usp"
                    type="text"
                    maxLength={220}
                    value={form.usp}
                    onChange={e => setForm(prev => ({ ...prev, usp: e.target.value }))}
                    placeholder="Contoh: 100% bahan lokal tanpa pengawet, tahan 6 bulan, sudah bersertifikat Halal"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* STEP 2: TARGET PASAR & 7 PERSONALITY VISUAL */}
            {step === 2 && (
              <div className="space-y-7">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Langkah 2 · Target Pasar &amp; 7 Personality Visual
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Tentukan siapa pembeli utama produk Anda dan geser skala karakter visual yang diinginkan.
                  </p>
                </div>

                {/* Target Market */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-2">
                      Segmen Harga / Ekonomi
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {ECONOMY_OPTIONS.map(opt => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setForm(prev => ({
                              ...prev,
                              targetMarket: { ...prev.targetMarket, economy: opt },
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                            form.targetMarket.economy === opt
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-2">
                      Rentang Usia Pembeli
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {AGE_OPTIONS.map(opt => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setForm(prev => ({
                              ...prev,
                              targetMarket: { ...prev.targetMarket, age: opt },
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                            form.targetMarket.age === opt
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="brief-audience-notes"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Kebiasaan / Karakter Pembeli <span className="font-normal text-slate-400">(opsional)</span>
                  </label>
                  <input
                    id="brief-audience-notes"
                    type="text"
                    maxLength={220}
                    value={form.audienceNotes}
                    onChange={e => setForm(prev => ({ ...prev, audienceNotes: e.target.value }))}
                    placeholder="Contoh: Ibu muda belanja di minimarket/marketplace, suka kemasan praktis & bersih"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                {/* 7 Personality Sliders */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-900">Skala 7 Personality Brand</h3>
                    <span className="text-[11px] font-mono text-slate-500">Skala 1 – 5</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    {PERSONALITY_PAIRS.map(pair => {
                      const val = form.personality[pair.key];
                      return (
                        <div key={pair.key}>
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                            <span>{pair.left}</span>
                            <span className="font-mono text-[11px] text-slate-500">{val}/5</span>
                            <span>{pair.right}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={5}
                            step={1}
                            value={val}
                            onChange={e =>
                              handlePersonalityChange(pair.key, Number(e.target.value))
                            }
                            aria-label={`${pair.left} ke ${pair.right}`}
                            className="w-full accent-slate-900 cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Look & Feel + Initial Palette */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Nuansa Visual (Look &amp; Feel)
                      </span>
                      <span className="text-[11px] text-slate-400">Maks. 5 pilihan</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {LOOK_AND_FEEL_OPTIONS.map(tag => {
                        const selected = form.lookfeel.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleLookFeel(tag)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-2">
                      Arah Palet Warna Awal
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {PALETTE_PRESETS.slice(0, 6).map(preset => {
                        const active = form.paletteName === preset.name;
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() =>
                              setForm(prev => ({
                                ...prev,
                                paletteName: preset.name,
                                palette: preset.colors,
                              }))
                            }
                            className={`rounded-lg border p-2.5 text-left transition-colors ${
                              active
                                ? 'border-slate-900 bg-slate-50'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-1 mb-1.5">
                              {preset.colors.map((hex, i) => (
                                <span
                                  key={`${preset.name}-${i}`}
                                  className="h-4 flex-1 rounded-xs border border-black/10"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                            <span className="block text-[11px] font-semibold text-slate-800 truncate">
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: JENIS KEMASAN & UPLOAD FOTO / LOGO */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Langkah 3 · Pilih Jenis Kemasan &amp; Unggah Referensi
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Pilih bentuk wadah utama dan lampirkan foto produk atau logo (jika sudah ada) untuk dimuat pada PDF 1 halaman.
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2.5">
                    Bentuk Kemasan Utama
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {CURATED_PUBLIC_SHAPES.map(shapeKey => {
                      const info = SHAPE_LABELS[shapeKey];
                      const active = form.packagingShape === shapeKey;
                      return (
                        <button
                          key={shapeKey}
                          type="button"
                          onClick={() =>
                            setForm(prev => ({ ...prev, packagingShape: shapeKey }))
                          }
                          className={`rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <Package
                              size={15}
                              className={active ? 'text-white' : 'text-slate-500'}
                            />
                            {active && <Check size={14} className="text-emerald-400" />}
                          </div>
                          <p className="mt-2 text-xs font-bold leading-snug">{info.label}</p>
                          <p
                            className={`mt-0.5 text-[10px] leading-snug line-clamp-2 ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {info.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="brief-netto"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Estimasi Berat Bersih / Ukuran <span className="font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                      id="brief-netto"
                      type="text"
                      maxLength={80}
                      value={form.estimatedNetto}
                      onChange={e =>
                        setForm(prev => ({ ...prev, estimatedNetto: e.target.value }))
                      }
                      placeholder="Contoh: 250 ml · atau pouch 14 x 20 cm"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="brief-pack-notes"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Catatan Kemasan / Legalitas <span className="font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                      id="brief-pack-notes"
                      type="text"
                      maxLength={220}
                      value={form.packagingNotes}
                      onChange={e =>
                        setForm(prev => ({ ...prev, packagingNotes: e.target.value }))
                      }
                      placeholder="Contoh: Butuh jendela transparan, ruang logo Halal & P-IRT"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Upload Foto Produk & Logo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Foto Produk */}
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-bold text-slate-900">
                        Foto Produk Saat Ini <span className="font-normal text-slate-400">(opsional)</span>
                      </span>
                      {form.productPhoto && (
                        <button
                          type="button"
                          onClick={() => setForm(prev => ({ ...prev, productPhoto: null }))}
                          className="text-[11px] font-semibold text-red-600 hover:underline flex items-center gap-1"
                        >
                          <X size={12} /> Hapus
                        </button>
                      )}
                    </div>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) void handleImageUpload(f, 'productPhoto');
                        e.target.value = '';
                      }}
                    />
                    {!form.productPhoto ? (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 px-4 py-7 flex flex-col items-center justify-center text-center transition-colors"
                      >
                        <Upload size={18} className="text-slate-500 mb-2" />
                        <span className="text-xs font-semibold text-slate-800">
                          Unggah Foto Produk / Kemasan Lama
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500">
                          PNG, JPG, WEBP · diproses lokal di perangkat Anda
                        </span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-3">
                        <img
                          src={form.productPhoto.dataUrl}
                          alt="Foto produk"
                          className="h-20 w-20 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <p className="font-semibold text-slate-800 truncate">
                            {form.productPhoto.fileName}
                          </p>
                          <button
                            type="button"
                            onClick={() => photoInputRef.current?.click()}
                            className="mt-1.5 text-[11px] font-semibold text-slate-700 underline"
                          >
                            Ganti Foto
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Logo */}
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-bold text-slate-900">
                        Logo Brand <span className="font-normal text-slate-400">(opsional)</span>
                      </span>
                      {form.logoAsset && (
                        <button
                          type="button"
                          onClick={() => setForm(prev => ({ ...prev, logoAsset: null }))}
                          className="text-[11px] font-semibold text-red-600 hover:underline flex items-center gap-1"
                        >
                          <X size={12} /> Hapus
                        </button>
                      )}
                    </div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) void handleImageUpload(f, 'logoAsset');
                        e.target.value = '';
                      }}
                    />
                    {!form.logoAsset ? (
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 px-4 py-7 flex flex-col items-center justify-center text-center transition-colors"
                      >
                        <Upload size={18} className="text-slate-500 mb-2" />
                        <span className="text-xs font-semibold text-slate-800">
                          Unggah File Logo (jika sudah ada)
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500">
                          PNG transparan atau JPG resolusi jelas
                        </span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-3">
                        <img
                          src={form.logoAsset.dataUrl}
                          alt="Logo brand"
                          className="h-20 w-20 rounded-lg object-contain border border-slate-200 bg-white p-1.5 shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <p className="font-semibold text-slate-800 truncate">
                            {form.logoAsset.fileName}
                          </p>
                          <button
                            type="button"
                            onClick={() => logoInputRef.current?.click()}
                            className="mt-1.5 text-[11px] font-semibold text-slate-700 underline"
                          >
                            Ganti Logo
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Form Navigation Bar */}
            <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setStep((step - 1) as 1 | 2 | 3);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <ArrowLeft size={15} />
                  <span>Sebelumnya</span>
                </button>
              ) : (
                <span className="text-xs text-slate-400">
                  Data diproses 100% di browser Anda
                </span>
              )}

              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-95"
                style={{ backgroundColor: APP_BRAND.accentColor }}
              >
                <span>{step === 3 ? 'Buat Preview Mini Brief' : 'Lanjut'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : (
          /* ==================== RESULT & PREVIEW MODE ==================== */
          <div className="space-y-6">
            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-95"
                  style={{ backgroundColor: APP_BRAND.accentColor }}
                >
                  <Download size={15} />
                  <span>Unduh PDF (1 Halaman)</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  <FileJson size={15} />
                  <span>Unduh Brief JSON</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowResult(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <Pencil size={13} />
                <span>Ubah Isian Brief</span>
              </button>
            </div>

            {/* 1-Page Editorial Sheet Preview */}
            <article className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              {/* Sheet Header */}
              <div className="bg-slate-900 text-white px-6 py-5 border-b-4" style={{ borderColor: APP_BRAND.accentColor }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Mini Brand &amp; Packaging Brief · 1 Halaman
                    </p>
                    <h2 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight">
                      {form.brandName}
                    </h2>
                  </div>
                  <div className="text-left sm:text-right text-xs text-slate-300">
                    <p className="font-semibold text-white">{form.category}</p>
                    <p className="text-slate-400">
                      {form.contactName || 'Pemilik Produk'}
                      {form.instagramOrContact ? ` · ${form.instagramOrContact}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {/* Ringkasan Produk + Logo */}
                <div className="flex flex-col sm:flex-row items-start justify-between gap-5 pb-5 border-b border-slate-100">
                  <div className="space-y-2 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      01 · Deskripsi &amp; Keunggulan Produk
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {form.productDescription}
                    </p>
                    {form.usp.trim() && (
                      <p className="text-xs font-semibold text-slate-900">
                        Keunggulan Utama (USP): <span className="font-normal text-slate-700">{form.usp}</span>
                      </p>
                    )}
                  </div>
                  {form.logoAsset && (
                    <div className="h-20 w-20 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center shrink-0">
                      <img
                        src={form.logoAsset.dataUrl}
                        alt="Logo brand"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  )}
                </div>

                {/* Grid 2 Kolom: 7 Personality + Target & Palet */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 border-b border-slate-100">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                      02 · 7 Personality Visual
                    </p>
                    <div className="space-y-3">
                      {PERSONALITY_PAIRS.map(pair => {
                        const score = form.personality[pair.key];
                        const pct = ((score - 1) / 4) * 100;
                        return (
                          <div key={pair.key}>
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                              <span>{pair.left}</span>
                              <span className="font-mono text-[11px] text-slate-400">{score}/5</span>
                              <span>{pair.right}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.max(10, pct)}%`,
                                  backgroundColor: APP_BRAND.accentColor,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        03 · Target Pasar &amp; Look/Feel
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        {form.targetMarket.economy} · {form.targetMarket.age}
                      </p>
                      {form.audienceNotes.trim() && (
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {form.audienceNotes}
                        </p>
                      )}
                      {form.lookfeel.length > 0 && (
                        <p className="mt-2 text-xs text-slate-700">
                          <span className="font-semibold">Look &amp; Feel:</span>{' '}
                          {form.lookfeel.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Palet Warna Awal ({form.paletteName})
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {form.palette.slice(0, 5).map((hex, idx) => (
                          <div key={`${hex}-${idx}`} className="text-center">
                            <div
                              className="h-10 rounded-lg border border-black/10"
                              style={{ backgroundColor: hex }}
                            />
                            <span className="mt-1 block font-mono text-[10px] font-semibold text-slate-600">
                              {hex.toUpperCase()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Kemasan & Foto Produk */}
                <div className="flex flex-col sm:flex-row items-start justify-between gap-5">
                  <div className="space-y-1.5 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      04 · Pilihan Kemasan
                    </p>
                    <p className="text-base font-bold text-slate-900">{shapeInfo.name}</p>
                    <p className="text-xs text-slate-600">{shapeInfo.desc}</p>
                    {form.estimatedNetto.trim() && (
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Estimasi Netto / Ukuran:</span>{' '}
                        {form.estimatedNetto}
                      </p>
                    )}
                    {form.packagingNotes.trim() && (
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Catatan:</span> {form.packagingNotes}
                      </p>
                    )}
                  </div>
                  {form.productPhoto && (
                    <div className="w-full sm:w-40 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shrink-0">
                      <img
                        src={form.productPhoto.dataUrl}
                        alt="Foto produk"
                        className="w-full h-32 object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>
            </article>

            {/* Configurable Studio CTA Block */}
            <section className="rounded-2xl bg-slate-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-slate-400">
                  Lanjut ke Mockup 3D, Dieline Presisi &amp; File Siap Cetak
                </p>
                <h3 className="mt-1 text-lg sm:text-xl font-bold tracking-tight">
                  Ingin Brief Ini Langsung Dieksekusi oleh Tim {APP_BRAND.appName}?
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Kirimkan file PDF atau JSON brief yang baru Anda unduh agar tim desain langsung memahami arah visual, target pembeli, dan bentuk kemasan produk Anda.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <a
                  href={studioCtaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95 whitespace-nowrap"
                  style={{ backgroundColor: APP_BRAND.accentColor }}
                >
                  <MessageCircle size={16} />
                  <span>{APP_BRAND.briefCtaLabel}</span>
                </a>
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <Instagram size={16} />
                  <span>@{APP_BRAND.instagramHandle}</span>
                </a>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            © {new Date().getFullYear()}{' '}
            <strong className="font-semibold text-slate-800">{APP_BRAND.appName}</strong> ·{' '}
            {APP_BRAND.productSubtitle}
          </span>
          {APP_BRAND.showEcosystemBadge && (
            <span className="text-[11px] text-slate-400">
              Format ekspor kompatibel standar terbuka brand-profile.v1.json
            </span>
          )}
        </div>
      </footer>
    </div>
  );
};
