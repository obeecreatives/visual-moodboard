import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_ID = 'gemini-4-hydrogen';
const ALLOWED_CHANNELS = new Set([
  'logo',
  'photo',
  'poster',
  'instagram-feed',
  'website',
  'packaging',
  'other',
]);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
const MAX_BASE64_LENGTH = 14 * 1024 * 1024; // ~10 MB raw binary

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata'
  ) {
    return true;
  }

  // IPv4 private, loopback, link-local, metadata
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // IPv6 unique local & link-local
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }

  return false;
}

function validatePublicHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Format URL website tidak valid.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL harus menggunakan protokol http:// atau https://.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL tidak boleh menyertakan kredensial.');
  }
  if (!parsed.hostname || !parsed.hostname.includes('.') || isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error('URL lokal atau jaringan internal tidak diizinkan untuk analisa.');
  }
  return parsed.toString();
}

function validateBase64Attachment(
  base64: unknown,
  mimeType: unknown,
  label: string
): { data: string; mimeType: string } | null {
  if (!base64 || typeof base64 !== 'string') return null;
  const clean = base64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!clean) return null;
  if (clean.length > MAX_BASE64_LENGTH) {
    throw new Error(`Ukuran file ${label} terlalu besar (maksimal 10 MB).`);
  }
  const cleanMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
    throw new Error(`Format file ${label} tidak didukung (${cleanMime || 'kosong'}). Gunakan PNG, JPG, WEBP, atau PDF.`);
  }
  return { data: clean, mimeType: cleanMime };
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

const CHANNEL_GUIDANCE: Record<string, string> = {
  logo: 'Fokus pada proporsi logogram/logotype, keterbacaan pada skala kecil, kesesuaian warna dengan palet brand, karakter bentuk ikon, dan kesan kepribadian brand.',
  photo: 'Fokus pada pencahayaan, color grading, kesesuaian latar/properti dengan arah fotografi Brand Brain, ketajaman fokus produk, dan harmoni nuansa emosional.',
  poster: 'Fokus pada hierarki tipografi, kontras teks, penempatan logo, kepatuhan palet warna, kekuatan pesan/CTA, dan kepadatan tata letak.',
  'instagram-feed': 'Fokus pada kohesi visual antar-postingan di grid, konsistensi tone warna & font, keseimbangan konten, daya tarik visual untuk target audiens, serta kesesuaian caption dengan Tone of Voice.',
  website: 'Fokus pada kejelasan value proposition di above-the-fold, konsistensi warna/tipografi UI, kredibilitas pesan, keterbacaan CTA, serta kesesuaian keseluruhan pengalaman halaman dengan Brand Brain.',
  packaging: 'Fokus pada daya tarik rak (shelf impact), keterbacaan nama merek & varian, keselarasan palet warna/finishing, hierarki informasi produk, dan konsistensi karakter brand.',
  other: 'Fokus pada keselarasan visual, konsistensi identitas, kejelasan komunikasi, dan kecocokan dengan karakter serta audiens Brand Brain.',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    const configured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, aiConfigured: configured });
  });

  // 1. AI Auto-Extract Client Brand Brain from URL, PDF/Image, or Raw Text
  app.post('/api/brand-brain/extract', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const brandName = typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 120) : 'Brand Klien';
      const category = typeof body.category === 'string' ? body.category.trim().slice(0, 120) : '';
      const rawText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 16000) : '';
      const rawWebsiteUrl = typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : '';

      const attachment = validateBase64Attachment(body.fileBase64, body.fileMimeType, 'dokumen/gambar');

      let validatedUrl = '';
      if (rawWebsiteUrl) {
        validatedUrl = validatePublicHttpUrl(rawWebsiteUrl);
      }

      if (!rawText && !validatedUrl && !attachment) {
        res.status(400).json({
          ok: false,
          error: 'Masukkan minimal satu sumber: URL website, teks profil/catatan, atau file gambar/PDF.',
        });
        return;
      }

      const ai = getAiClient();

      // Step 1 (optional): Gather website context via Gemini urlContext tool
      let websiteContextSummary = '';
      if (validatedUrl) {
        const webResp = await ai.models.generateContent({
          model: MODEL_ID,
          contents: [
            `Pelajari halaman website berikut secara menyeluruh untuk menyusun Brand Brain klien "${brandName}": ${validatedUrl}`,
            'Rangkum dengan akurat: ringkasan bisnis, tagline/slogan, USP (keunggulan unik), nilai inti, target audiens, masalah audiens yang diselesaikan, gaya bahasa/tone of voice, kata khas yang sering dipakai, warna & kesan visual yang tampak, serta kanal sosial jika tercantum.',
          ].join('\n'),
          config: {
            tools: [{ urlContext: {} }],
          },
        });
        websiteContextSummary = (webResp.text || '').trim();
      }

      // Step 2: Structured Brand Brain extraction
      const parts: Part[] = [];
      if (attachment) {
        parts.push({
          inlineData: {
            data: attachment.data,
            mimeType: attachment.mimeType,
          },
        });
      }

      parts.push({
        text: [
          `Kamu adalah Senior Brand Strategist & Art Director. Ekstrak dan susun profil Brand Brain klien secara terstruktur dalam Bahasa Indonesia yang tajam, konkret, dan siap dipakai sebagai acuan audit visual.`,
          `Nama Brand: ${brandName}`,
          category ? `Kategori: ${category}` : '',
          validatedUrl ? `URL Website: ${validatedUrl}` : '',
          websiteContextSummary ? `\n=== HASIL ANALISA WEBSITE ===\n${websiteContextSummary}` : '',
          rawText ? `\n=== TEKS / CATATAN BRANDBOOK ===\n${rawText}` : '',
          attachment ? '\n=== LAMPIRAN VISUAL / DOKUMEN ===\nAnalisis juga elemen visual, warna HEX dominan, tipografi, gaya foto, logo, dan pesan dari lampiran di atas.' : '',
          '\nInstruksi ketat:',
          '- Berikan warna dalam kode HEX valid 6 digit (mis. #2F3B25), minimal 4 dan maksimal 5 warna yang benar-benar mewakili brand.',
          '- Hindari kalimat klise kosong; buat spesifik sesuai data klien.',
          '- Untuk avoidWords dan visualDonts, tulis hal konkret yang berisiko merusak citra brand ini.',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              profileMode: {
                type: Type.STRING,
                enum: ['business', 'personal', 'community'],
              },
              brandSummary: { type: Type.STRING },
              tagline: { type: Type.STRING },
              usp: { type: Type.STRING },
              brandPromise: { type: Type.STRING },
              coreValues: { type: Type.ARRAY, items: { type: Type.STRING } },
              targetAudience: { type: Type.STRING },
              audiencePainPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              competitors: { type: Type.ARRAY, items: { type: Type.STRING } },
              marketDifferentiator: { type: Type.STRING },
              toneOfVoice: { type: Type.STRING },
              doUseWords: { type: Type.ARRAY, items: { type: Type.STRING } },
              avoidWords: { type: Type.ARRAY, items: { type: Type.STRING } },
              samplePhrases: { type: Type.ARRAY, items: { type: Type.STRING } },
              visualStyleRules: { type: Type.STRING },
              photographyDirection: { type: Type.STRING },
              visualDonts: { type: Type.ARRAY, items: { type: Type.STRING } },
              primaryColors: { type: Type.ARRAY, items: { type: Type.STRING } },
              typographyDisplay: { type: Type.STRING },
              typographyBody: { type: Type.STRING },
              instagramHandle: { type: Type.STRING },
              knowledgeSummary: { type: Type.STRING },
            },
            required: [
              'profileMode',
              'brandSummary',
              'tagline',
              'usp',
              'brandPromise',
              'coreValues',
              'targetAudience',
              'audiencePainPoints',
              'marketDifferentiator',
              'toneOfVoice',
              'doUseWords',
              'avoidWords',
              'samplePhrases',
              'visualStyleRules',
              'photographyDirection',
              'visualDonts',
              'primaryColors',
            ],
          },
        },
      });

      const rawJson = (response.text || '').trim();
      if (!rawJson) {
        throw new Error('Model tidak mengembalikan hasil ekstraksi.');
      }

      const extracted = JSON.parse(rawJson) as Record<string, unknown>;
      res.json({
        ok: true,
        extracted: {
          ...extracted,
          websiteUrl: validatedUrl || undefined,
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal mengekstrak Brand Brain.';
      res.status(400).json({ ok: false, error: message });
    }
  });

  // 2. AI Visual & Multi-Channel Brand Consistency Audit
  app.post('/api/brand-audit/analyze', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const channel = typeof body.channel === 'string' ? body.channel.trim() : '';
      if (!ALLOWED_CHANNELS.has(channel)) {
        res.status(400).json({ ok: false, error: 'Kanal publikasi tidak valid.' });
        return;
      }

      const brandName = typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 120) : 'Brand Klien';
      const clientName = typeof body.clientName === 'string' ? body.clientName.trim().slice(0, 120) : '';
      const category = typeof body.category === 'string' ? body.category.trim().slice(0, 120) : '';
      const assetTitle = typeof body.assetTitle === 'string' ? body.assetTitle.trim().slice(0, 160) : `Aset ${channel}`;
      const copyText = typeof body.copyText === 'string' ? body.copyText.trim().slice(0, 8000) : '';
      const rawWebsiteUrl = typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : '';

      const brandBrain = body.brandBrain as Record<string, unknown> | undefined;
      if (!brandBrain || typeof brandBrain !== 'object') {
        res.status(400).json({ ok: false, error: 'Data Brand Brain klien wajib tersedia sebelum analisa.' });
        return;
      }

      const assetAttachment = validateBase64Attachment(body.imageBase64, body.imageMimeType, 'materi audit');
      const logoAttachment = validateBase64Attachment(body.brandLogoBase64, body.brandLogoMimeType, 'logo acuan');

      let validatedUrl = '';
      if (rawWebsiteUrl) {
        validatedUrl = validatePublicHttpUrl(rawWebsiteUrl);
      }

      if (!assetAttachment && !validatedUrl && !copyText) {
        res.status(400).json({
          ok: false,
          error: 'Unggah gambar/screenshot aset, masukkan URL website, atau sertakan teks/caption untuk dianalisa.',
        });
        return;
      }

      const ai = getAiClient();

      // Step 1 (optional): Inspect live website via urlContext when URL is provided
      let liveWebsiteReport = '';
      if (validatedUrl) {
        const webResp = await ai.models.generateContent({
          model: MODEL_ID,
          contents: [
            `Lakukan inspeksi halaman website ini untuk keperluan audit konsistensi brand "${brandName}": ${validatedUrl}`,
            'Laporkan fakta yang terlihat pada halaman: headline utama, subheadline, navigasi, pesan nilai/USP, gaya bahasa & diksi, CTA, kesan struktur visual/warna yang dideskripsikan atau muncul, serta konsistensi penyebutan nama brand.',
          ].join('\n'),
          config: {
            tools: [{ urlContext: {} }],
          },
        });
        liveWebsiteReport = (webResp.text || '').trim();
      }

      // Build Brand Brain specification context
      const avoidWords = Array.isArray(brandBrain.avoidWords)
        ? brandBrain.avoidWords.map(String).filter(Boolean)
        : [];
      const doUseWords = Array.isArray(brandBrain.doUseWords)
        ? brandBrain.doUseWords.map(String).filter(Boolean)
        : [];
      const primaryColors = Array.isArray(brandBrain.primaryColors)
        ? brandBrain.primaryColors.map(String).filter(Boolean)
        : [];
      const visualDonts = Array.isArray(brandBrain.visualDonts)
        ? brandBrain.visualDonts.map(String).filter(Boolean)
        : [];
      const coreValues = Array.isArray(brandBrain.coreValues)
        ? brandBrain.coreValues.map(String).filter(Boolean)
        : [];

      const brainBriefText = [
        `=== BRAND BRAIN ACUAN RESMI ===`,
        `Brand: ${brandName}${clientName ? ` (${clientName})` : ''}`,
        category ? `Kategori: ${category}` : '',
        `Mode Profil: ${String(brandBrain.profileMode || 'business')}`,
        `Ringkasan Brand: ${String(brandBrain.brandSummary || '-')}`,
        `Tagline Resmi: ${String(brandBrain.tagline || '-')}`,
        `USP: ${String(brandBrain.usp || '-')}`,
        `Janji Brand: ${String(brandBrain.brandPromise || '-')}`,
        `Nilai Inti: ${coreValues.join(', ') || '-'}`,
        `Target Audiens: ${String(brandBrain.targetAudience || '-')}`,
        `Pembeda Pasar: ${String(brandBrain.marketDifferentiator || '-')}`,
        `Tone of Voice: ${String(brandBrain.toneOfVoice || '-')}`,
        `Kata/Gaya Dianjurkan (Do Use): ${doUseWords.join(', ') || '-'}`,
        `Kata/Gaya Dilarang (Avoid Words): ${avoidWords.join(', ') || '-'}`,
        `Palet Warna Resmi (HEX): ${primaryColors.join(', ') || '-'}`,
        `Tipografi Display: ${String(brandBrain.typographyDisplay || '-')} | Body: ${String(brandBrain.typographyBody || '-')}`,
        `Aturan Gaya Visual: ${String(brandBrain.visualStyleRules || '-')}`,
        `Arah Fotografi & Pencahayaan: ${String(brandBrain.photographyDirection || '-')}`,
        `Larangan Visual (Visual Don'ts): ${visualDonts.join('; ') || '-'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Part[] = [];

      if (logoAttachment) {
        parts.push({ text: 'LAMPIRAN 1 — LOGO ACUAN RESMI DARI BRAND BRAIN (sebagai pembanding identitas):' });
        parts.push({
          inlineData: {
            data: logoAttachment.data,
            mimeType: logoAttachment.mimeType,
          },
        });
      }

      if (assetAttachment) {
        parts.push({
          text: `LAMPIRAN MATERI YANG SEDANG DIAUDIT — Kanal: ${channel} | Judul: "${assetTitle}":`,
        });
        parts.push({
          inlineData: {
            data: assetAttachment.data,
            mimeType: assetAttachment.mimeType,
          },
        });
      }

      parts.push({
        text: [
          `Kamu adalah Principal Brand Auditor & Creative Director senior.`,
          `Tugasmu: mengevaluasi kesesuaian dan relevansi antara materi publikasi klien dengan BRAND BRAIN ACUAN RESMI secara objektif, tajam, dan berbasis bukti visual/teks yang benar-benar terlihat.`,
          '',
          brainBriefText,
          '',
          `=== MATERI YANG DIAUDIT ===`,
          `Kanal Publikasi: ${channel}`,
          `Panduan Khusus Kanal: ${CHANNEL_GUIDANCE[channel] || CHANNEL_GUIDANCE.other}`,
          `Judul Materi: ${assetTitle}`,
          validatedUrl ? `URL Website: ${validatedUrl}` : '',
          liveWebsiteReport ? `\n=== HASIL INSPEKSI LIVE WEBSITE ===\n${liveWebsiteReport}` : '',
          copyText ? `\n=== TEKS / CAPTION / COPYWRITING MATERI ===\n${copyText}` : '',
          '',
          'Aturan Penilaian Ketat:',
          '1. Gunakan Bahasa Indonesia profesional, langsung pada poin, tanpa basa-basi.',
          '2. Nilai 6 dimensi wajib secara objektif (0-100):',
          '   - key "color": Kesesuaian Palet Warna',
          '   - key "typography": Tipografi & Hierarki Visual',
          '   - key "visual-style": Gaya Visual, Fotografi & Mood',
          '   - key "identity": Konsistensi Logo & Identitas',
          '   - key "tone-copy": Tone of Voice & Pesan',
          '   - key "audience": Relevansi Target Audiens',
          '3. Tentukan overallScore (0-100) yang konsisten dengan rata-rata tertimbang dimensi di atas.',
          '4. Tentukan verdict: "on-brand" jika >= 80, "needs-adjustment" jika 60-79, "off-brand" jika < 60.',
          '5. detectedColors: ekstrak 3-5 kode warna HEX 6-digit dominan yang benar-benar tampak pada gambar/materi.',
          '6. avoidWordsDetected: sebutkan kata dari daftar Avoid Words yang muncul di gambar/teks/website (kosongkan array jika tidak ditemukan).',
          '7. deviations: catat penyimpangan spesifik beserta bukti konkret yang terlihat.',
          '8. actionItems: berikan 3-6 langkah perbaikan operasional yang bisa langsung dikerjakan desainer/tim konten.',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.NUMBER },
              verdict: {
                type: Type.STRING,
                enum: ['on-brand', 'needs-adjustment', 'off-brand'],
              },
              executiveSummary: { type: Type.STRING },
              dimensions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    key: {
                      type: Type.STRING,
                      enum: ['color', 'typography', 'visual-style', 'identity', 'tone-copy', 'audience'],
                    },
                    label: { type: Type.STRING },
                    score: { type: Type.NUMBER },
                    note: { type: Type.STRING },
                  },
                  required: ['key', 'label', 'score', 'note'],
                },
              },
              detectedColors: { type: Type.ARRAY, items: { type: Type.STRING } },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              deviations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                    area: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    evidence: { type: Type.STRING },
                  },
                  required: ['severity', 'area', 'issue', 'evidence'],
                },
              },
              avoidWordsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  },
                  required: ['title', 'detail', 'priority'],
                },
              },
            },
            required: [
              'overallScore',
              'verdict',
              'executiveSummary',
              'dimensions',
              'detectedColors',
              'strengths',
              'deviations',
              'avoidWordsDetected',
              'actionItems',
            ],
          },
        },
      });

      const rawJson = (response.text || '').trim();
      if (!rawJson) {
        throw new Error('Model tidak mengembalikan hasil audit.');
      }

      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const overallScore = clampScore(parsed.overallScore);
      const verdict =
        overallScore >= 80 ? 'on-brand' : overallScore >= 60 ? 'needs-adjustment' : 'off-brand';

      // Deterministic check on copyText + liveWebsiteReport for avoidWords so none slip through
      const combinedLowerText = `${copyText}\n${liveWebsiteReport}`.toLowerCase();
      const deterministicHits = avoidWords.filter(
        w => w.length >= 2 && combinedLowerText.includes(w.toLowerCase())
      );
      const modelHits = Array.isArray(parsed.avoidWordsDetected)
        ? parsed.avoidWordsDetected.map(String).filter(Boolean)
        : [];
      const mergedAvoidHits = Array.from(new Set([...modelHits, ...deterministicHits]));

      const rawDimensions = Array.isArray(parsed.dimensions) ? parsed.dimensions : [];
      const normalizedDimensions = rawDimensions.map((d: Record<string, unknown>) => ({
        key: String(d.key || 'visual-style'),
        label: String(d.label || 'Dimensi'),
        score: clampScore(d.score),
        note: String(d.note || ''),
      }));

      const rawActions = Array.isArray(parsed.actionItems) ? parsed.actionItems : [];
      const normalizedActions = rawActions.map((a: Record<string, unknown>, idx: number) => ({
        id: `act_${Date.now()}_${idx}`,
        title: String(a.title || 'Perbaikan Visual'),
        detail: String(a.detail || ''),
        priority: a.priority === 'high' || a.priority === 'low' ? a.priority : 'medium',
        done: false,
      }));

      const rawColors = Array.isArray(parsed.detectedColors) ? parsed.detectedColors : [];
      const normalizedColors = rawColors
        .map(String)
        .map(c => c.trim())
        .filter(c => /^#?[0-9a-fA-F]{6}$/.test(c))
        .map(c => (c.startsWith('#') ? c.toUpperCase() : `#${c.toUpperCase()}`))
        .slice(0, 6);

      res.json({
        ok: true,
        audit: {
          overallScore,
          verdict,
          executiveSummary: String(parsed.executiveSummary || ''),
          dimensions: normalizedDimensions,
          detectedColors: normalizedColors,
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
          deviations: Array.isArray(parsed.deviations) ? parsed.deviations : [],
          avoidWordsDetected: mergedAvoidHits,
          actionItems: normalizedActions,
          validatedUrl: validatedUrl || undefined,
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menjalankan analisa visual brand.';
      res.status(400).json({ ok: false, error: message });
    }
  });

  // Mount Vite middleware in development, or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // HMR is intentionally disabled in this preview environment; serve a lightweight
    // /@vite/client shim with full CSS updateStyle/removeStyle support and no WebSocket.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!queryToInject || url.startsWith('data:')) return url;
  return url.includes('?') ? url + '&' + queryToInject : url + '?' + queryToInject;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`obeecreatives server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
