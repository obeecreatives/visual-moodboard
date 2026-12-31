import React, { useState } from 'react';
import {
  Database,
  CheckCircle2,
  X,
  ExternalLink,
  Copy,
  Check,
  Activity,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import {
  getStandaloneAppsScriptCode,
  isValidGasWebAppUrl,
  pingGasEndpoint,
  sanitizeSpreadsheetId,
} from '../../services/gasService';
import { APP_BRAND } from '../../config/appBrand';

interface GasCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  gasUrl: string;
  spreadsheetId?: string;
  onSaveGasConfig: (config: { webAppUrl: string; spreadsheetId: string }) => void;
  onManualSync: () => void;
  isSyncing: boolean;
  isGasConnected: boolean;
}

export const GasCenterModal: React.FC<GasCenterModalProps> = ({
  isOpen,
  onClose,
  gasUrl,
  spreadsheetId = '',
  onSaveGasConfig,
  onManualSync,
  isSyncing,
  isGasConnected,
}) => {
  const [urlInput, setUrlInput] = useState(gasUrl);
  const [sheetIdInput, setSheetIdInput] = useState(spreadsheetId);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'settings' | 'code' | 'guide'>('settings');
  const [copiedCode, setCopiedCode] = useState(false);
  const [pingStatus, setPingStatus] = useState<{
    testing: boolean;
    latency?: number;
    ok?: boolean;
    error?: string;
  } | null>(null);

  React.useEffect(() => {
    setUrlInput(gasUrl);
    setSheetIdInput(spreadsheetId);
    setValidationError(null);
  }, [gasUrl, spreadsheetId, isOpen]);

  if (!isOpen) return null;

  const cleanSheetId = sanitizeSpreadsheetId(sheetIdInput);

  const handleSave = () => {
    const trimmedUrl = urlInput.trim();
    if (trimmedUrl && !isValidGasWebAppUrl(trimmedUrl)) {
      setValidationError('URL Web App harus menggunakan protokol HTTPS yang valid.');
      return;
    }
    if (sheetIdInput.trim() && !cleanSheetId) {
      setValidationError('Format Spreadsheet ID tidak valid. Tempel ID atau URL Google Sheets Anda.');
      return;
    }
    setValidationError(null);
    onSaveGasConfig({
      webAppUrl: trimmedUrl,
      spreadsheetId: cleanSheetId,
    });
  };

  const handleTestPing = async () => {
    const trimmedUrl = urlInput.trim();
    if (!isValidGasWebAppUrl(trimmedUrl)) {
      setValidationError('Masukkan URL Web App HTTPS yang valid sebelum menguji koneksi.');
      return;
    }
    setValidationError(null);
    setPingStatus({ testing: true });
    const res = await pingGasEndpoint(trimmedUrl);
    setPingStatus({
      testing: false,
      ok: res.ok,
      latency: res.latency,
      error: res.error,
    });
    if (res.ok) {
      onSaveGasConfig({
        webAppUrl: trimmedUrl,
        spreadsheetId: cleanSheetId,
      });
    }
  };

  const scriptCode = getStandaloneAppsScriptCode(cleanSheetId);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(scriptCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl text-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-600/20 text-red-500 border border-red-500/30">
              <Database size={16} />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-white">
                Integrasi Workspace — Apps Script Opsional
              </h2>
              <p className="text-[10px] text-slate-400">
                Mode lokal berjalan 100% mandiri. Hubungkan Google Sheets &amp; Slides Anda sendiri jika diperlukan.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Tutup modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Header */}
        <div className="flex items-center gap-2 border-b border-slate-800 px-6 pt-2 bg-slate-950/40">
          <button
            onClick={() => setActiveTab('settings')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'settings'
                ? 'border-red-600 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Pengaturan Endpoint &amp; Status
          </button>
          <button
            onClick={() => setActiveTab('code')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'code'
                ? 'border-red-600 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Kode Google Apps Script Mandiri
          </button>
          <button
            onClick={() => setActiveTab('guide')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'guide'
                ? 'border-red-600 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Panduan 3 Menit Deploy
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'settings' && (
            <div className="space-y-5">
              {/* Per-Workspace Spreadsheet Target */}
              <div className="rounded-2xl border border-slate-700/80 bg-slate-800/60 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Spreadsheet ID / URL Google Sheets Anda (Opsional)
                  </label>
                  {cleanSheetId && (
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${cleanSheetId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-red-400 hover:underline flex-shrink-0"
                    >
                      <span>Buka Google Sheet</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                <input
                  type="text"
                  value={sheetIdInput}
                  onChange={e => {
                    setSheetIdInput(e.target.value);
                    setValidationError(null);
                  }}
                  placeholder="Tempel ID Spreadsheet atau URL docs.google.com/spreadsheets/d/..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white placeholder-slate-500 font-mono focus:border-red-500 focus:outline-none"
                />
                <p className="text-[11px] text-slate-400">
                  Disimpan hanya di workspace browser Anda (tidak pernah tertanam di kode aplikasi). Tab{' '}
                  <code className="text-white font-mono bg-slate-900 px-1 py-0.5 rounded">Briefs</code> dibuat otomatis oleh Apps Script Anda.
                </p>
              </div>

              {/* Endpoint URL Input */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Web App URL Google Apps Script (/exec)
                </label>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={e => {
                      setUrlInput(e.target.value);
                      setValidationError(null);
                    }}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs text-white placeholder-slate-500 font-mono focus:border-red-500 focus:outline-none"
                  />
                  <button
                    onClick={handleTestPing}
                    disabled={!urlInput.trim() || pingStatus?.testing}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
                  >
                    <Activity size={13} className="text-red-400" />
                    <span>{pingStatus?.testing ? 'Menguji...' : 'Uji Koneksi'}</span>
                  </button>
                  <button
                    onClick={handleSave}
                    className="rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-bold text-white shadow transition"
                  >
                    Simpan
                  </button>
                </div>
              </div>

              {validationError && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/40 text-xs text-rose-300 flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Ping Result Notification */}
              {pingStatus && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-1 ${
                    pingStatus.ok
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                      : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {pingStatus.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                    <span>
                      {pingStatus.ok
                        ? 'Endpoint Berhasil Terhubung!'
                        : 'Koneksi Terhambat atau CORS Perlu Divalidasi'}
                    </span>
                    <span className="font-mono text-[10px] ml-auto">Latency: {pingStatus.latency}ms</span>
                  </div>
                  {pingStatus.error && (
                    <p className="text-[11px] opacity-80 font-mono">{pingStatus.error}</p>
                  )}
                </div>
              )}

              {/* Status Card & Manual Sync */}
              <div className="rounded-2xl border border-slate-700/80 bg-slate-800/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${isGasConnected ? 'bg-emerald-400' : 'bg-slate-500'}`}
                    />
                    {isGasConnected
                      ? 'Mode Lokal + Sinkronisasi Apps Script Aktif'
                      : 'Mode Lokal Mandiri (Tanpa Koneksi Eksternal)'}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Seluruh proyek selalu tersimpan instan di browser Anda. Sinkronisasi Google Sheets bersifat opsional.
                  </p>
                </div>

                <button
                  onClick={onManualSync}
                  disabled={isSyncing || !urlInput.trim()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-900/40 transition disabled:opacity-40 shrink-0"
                >
                  <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
                  <span>{isSyncing ? 'Sinkronisasi...' : 'Sinkronkan Sekarang'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'code' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  Salin template script berikut ke akun Google Apps Script Anda (
                  <a
                    href="https://script.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-red-400 underline"
                  >
                    script.google.com
                  </a>
                  ):
                </span>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-bold text-white shadow transition shrink-0"
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? 'Tersalin!' : 'Salin Kode Script'}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 overflow-x-auto max-h-96 text-xs font-mono text-slate-300">
                <pre>{scriptCode}</pre>
              </div>
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="rounded-2xl border border-slate-700/80 bg-slate-800/40 p-4 space-y-3">
                <h4 className="font-bold text-white text-sm">
                  Langkah Setup Google Apps Script Mandiri (Opsional):
                </h4>

                <ol className="list-decimal list-inside space-y-2 text-slate-300">
                  <li>
                    Buat satu Google Spreadsheet baru di Google Drive Anda, lalu salin ID Spreadsheet-nya ke tab{' '}
                    <strong>Pengaturan Endpoint</strong> di atas.
                  </li>
                  <li>
                    Buka{' '}
                    <a
                      href="https://script.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-red-400 underline font-semibold"
                    >
                      script.google.com
                    </a>{' '}
                    lalu klik <strong>&ldquo;New Project&rdquo;</strong>.
                  </li>
                  <li>
                    Beri nama project:{' '}
                    <strong className="text-white">
                      {APP_BRAND.appName} — {APP_BRAND.productSubtitle} Backend
                    </strong>
                    .
                  </li>
                  <li>
                    Salin kode dari tab <strong>Kode Google Apps Script Mandiri</strong> dan tempel ke{' '}
                    <code className="text-red-300">Code.gs</code>, lalu simpan.
                  </li>
                  <li>
                    Klik <strong>Deploy</strong> &rarr; <strong>New deployment</strong> &rarr; pilih{' '}
                    <strong>Web app</strong> (Execute as: Me, Access: Anyone).
                  </li>
                  <li>
                    Tempel <strong>Web App URL</strong> berakhiran <code className="text-red-300">/exec</code> ke
                    kolom endpoint di tab Pengaturan, lalu klik <strong>Simpan</strong>.
                  </li>
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-800 px-6 py-3.5 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
          <span>
            {APP_BRAND.appName} Standalone Engine •{' '}
            {cleanSheetId ? `Sheet: ${cleanSheetId.slice(0, 6)}...${cleanSheetId.slice(-4)}` : 'Penyimpanan Lokal Aktif'}
          </span>
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-1.5 text-xs font-semibold text-white transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
