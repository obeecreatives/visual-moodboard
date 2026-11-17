import React, { useRef } from 'react';
import { ActiveTab, BriefProject } from '../../types';
import {
  Palette,
  Package,
  Printer,
  FileJson,
  Upload,
  Download,
  Sparkles,
} from 'lucide-react';
import { buildProjectJsonExport, parseImportedProjectJson } from '../../utils/packagingDefaults';

interface StudioWorkspaceBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  brief: BriefProject;
  onUpdateBrief: (updated: Partial<BriefProject>) => void;
  onNotify: (msg: string) => void;
}

export const StudioWorkspaceBar: React.FC<StudioWorkspaceBarProps> = ({
  activeTab,
  onSelectTab,
  brief,
  onUpdateBrief,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = () => {
    try {
      const payload = buildProjectJsonExport(brief);
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `obeecreatives-Studio-${(brief.brandName || 'Project').replace(/\s+/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2500);
      onNotify('JSON Studio Proyek (termasuk packagingProject) berhasil diunduh!');
    } catch (err) {
      onNotify(`Gagal ekspor JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = String(ev.target?.result || '');
        const { updatedBrief, hasPackagingProject } = parseImportedProjectJson(text, brief);
        onUpdateBrief(updatedBrief);
        onNotify(
          hasPackagingProject
            ? 'JSON Studio & Desain Kemasan berhasil diimpor!'
            : 'JSON Moodboard lama diimpor! PackagingProject otomatis diisi nilai default aman.'
        );
      } catch (err) {
        onNotify(`File JSON tidak valid: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const tabs: Array<{
    id: ActiveTab;
    step: string;
    title: string;
    subtitle: string;
    icon: React.FC<{ size?: number; className?: string }>;
  }> = [
    {
      id: 'mood',
      step: 'TAB 1',
      title: 'Moodboard & Referensi',
      subtitle: 'Palet, Foto, Catatan & Bridge',
      icon: Palette,
    },
    {
      id: 'mockup',
      step: 'TAB 2',
      title: 'Studio Kemasan & Mockup',
      subtitle: 'Editor, Pembanding & 3D PBR',
      icon: Package,
    },
    {
      id: 'dieline-studio',
      step: 'TAB 3',
      title: 'Dieline, Kit Elemen & Ekspor Cetak',
      subtitle: 'Unwrap, Background Murni & Aset SVG',
      icon: Printer,
    },
  ];

  return (
    <div className="mb-5 rounded-2xl border border-slate-700/80 bg-slate-900/95 p-3 shadow-lg">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        {/* 3-Tab Studio Workflow Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                  isActive
                    ? 'border-red-500/80 bg-gradient-to-r from-red-600/90 to-rose-600/80 text-white shadow-md shadow-red-950/40'
                    : 'border-slate-700/70 bg-slate-800/70 text-slate-300 hover:border-slate-600 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isActive ? 'bg-black/25 text-white' : 'bg-slate-900 text-red-400 border border-slate-700'
                  }`}
                >
                  <Icon size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      {tab.step}
                    </span>
                    <span className="text-xs font-bold truncate">{tab.title}</span>
                  </div>
                  <p className={`text-[10px] truncate mt-0.5 ${isActive ? 'text-red-100' : 'text-slate-400'}`}>
                    {tab.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* JSON Schema Export / Import Controls */}
        <div className="flex items-center justify-between sm:justify-end gap-2 border-t xl:border-t-0 xl:border-l border-slate-800 pt-2.5 xl:pt-0 xl:pl-3 shrink-0">
          <div className="hidden 2xl:flex items-center gap-1.5 text-[10px] text-slate-400 mr-1">
            <Sparkles size={12} className="text-amber-400" />
            <span>Studio Schema v2.7</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:bg-slate-700 transition"
            title="Import JSON Proyek (mendukung JSON Moodboard lama maupun Studio v2.7)"
          >
            <Upload size={13} className="text-sky-400" />
            <span>Import JSON</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50 transition"
            title="Ekspor JSON Proyek lengkap (Moodboard + packagingProject)"
          >
            <FileJson size={13} className="text-emerald-400" />
            <span>Export JSON</span>
            <Download size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};
