import React, { useMemo } from 'react';
import {
  FolderKanban,
  FileText,
  Palette,
  Box,
  Layers,
  CheckSquare,
  Database,
  RefreshCw,
  Users,
  Compass,
  Camera,
  Printer,
  Brain,
  ScanSearch,
  ExternalLink,
  Copy,
  X,
  ClipboardList,
} from 'lucide-react';
import { ActiveTab, BriefProject, Role } from '../../types';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { APP_BRAND } from '../../config/appBrand';

interface SidebarProps {
  isCollapsed: boolean;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  activeBrief: BriefProject | null;
  openGasModal: () => void;
  openUserModal: () => void;
  onManualSync: () => void;
  isSyncing: boolean;
  isGasConnected: boolean;
  userRole: Role;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onPreviewQuickAudit?: () => void;
  onCopyQuickAuditLink?: () => void;
  onPreviewPublicBrief?: () => void;
  onCopyPublicBriefLink?: () => void;
}

interface SidebarNavItem {
  id: ActiveTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

interface SidebarPhaseGroup {
  key: 'strategi' | 'produksi' | 'delivery';
  heading: string;
  progressText: string;
  progressPct: number;
  items: SidebarNavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  activeTab,
  setActiveTab,
  activeBrief,
  openGasModal,
  openUserModal,
  onManualSync,
  isSyncing,
  isGasConnected,
  userRole,
  isMobileOpen = false,
  onCloseMobile,
  onPreviewQuickAudit,
  onCopyQuickAuditLink,
  onPreviewPublicBrief,
  onCopyPublicBriefLink,
}) => {
  const phaseGroups = useMemo<SidebarPhaseGroup[]>(() => {
    // Hitung indikator progres ringkas per fase berdasarkan proyek aktif
    const hasBrandBrain = Boolean(
      activeBrief?.brandBrain?.usp?.trim() || activeBrief?.brandBrain?.brandSummary?.trim()
    );
    const hasVisualIdentity = Boolean(
      activeBrief && (activeBrief.lookfeel?.length > 0 || activeBrief.packagingSpec?.productName)
    );
    const hasBrandAudit = Boolean(activeBrief?.brandAudits && activeBrief.brandAudits.length > 0);
    const fase1Done = [hasBrandBrain, hasVisualIdentity, hasBrandAudit].filter(Boolean).length;
    const fase1Label =
      fase1Done === 3
        ? 'Strategi lengkap'
        : hasBrandAudit
          ? 'Audit siap'
          : hasBrandBrain || hasVisualIdentity
            ? 'Brief aktif'
            : 'Belum diisi';

    const hasPalette = Boolean(activeBrief?.palette && activeBrief.palette.length >= 3);
    const hasMockup = Boolean(activeBrief?.mockupConfig?.shape);
    const hasDieline = Boolean(activeBrief?.packagingProject?.dimensions?.widthMm);
    const fase2Done = [hasPalette, hasMockup, hasDieline].filter(Boolean).length;
    const fase2Label =
      hasPalette && hasDieline
        ? 'Palet & dieline siap'
        : hasDieline
          ? 'Dieline siap'
          : hasPalette
            ? 'Palet siap'
            : 'Draft produksi';

    const status = activeBrief?.status || 'draft';
    const fase3Map: Record<string, { label: string; pct: number }> = {
      approved: { label: 'Approved', pct: 100 },
      waiting_client: { label: 'Review klien', pct: 75 },
      review_internal: { label: 'Review tim', pct: 50 },
      revision: { label: 'Revisi', pct: 40 },
      draft: { label: 'Draft', pct: 25 },
    };
    const fase3Status = fase3Map[status] || fase3Map.draft;

    return [
      {
        key: 'strategi',
        heading: 'FASE 1 — STRATEGI',
        progressText: fase1Label,
        progressPct: Math.round((fase1Done / 3) * 100),
        items: [
          {
            id: 'brand-brain',
            label: 'Brand Brain',
            subtitle: 'DNA merek, VP & standar JSON',
            icon: Brain,
          },
          {
            id: 'brief',
            label: 'Visual Identity',
            subtitle: '7 Personality & legalitas brief',
            icon: FileText,
          },
          {
            id: 'brand-audit',
            label: 'Brand Audit',
            subtitle: 'Analisa visual, Redline & revisi',
            icon: ScanSearch,
          },
        ],
      },
      {
        key: 'produksi',
        heading: 'FASE 2 — PRODUKSI',
        progressText: fase2Label,
        progressPct: Math.round((fase2Done / 3) * 100),
        items: [
          {
            id: 'mood',
            label: 'Moodboard & Referensi',
            subtitle: 'Palet warna, font & notes bridge',
            icon: Palette,
          },
          {
            id: 'mockup',
            label: 'Studio Kemasan & Mockup 3D',
            subtitle: 'Full print, pembanding & 3D',
            icon: Box,
          },
          {
            id: 'dieline-studio',
            label: 'Dieline & Ekspor Cetak',
            subtitle: 'Unwrap, bleed & ekspor SVG/PNG',
            icon: Printer,
          },
          {
            id: 'scene',
            label: 'Set Kemasan',
            subtitle: 'Product lineup & family shot',
            icon: Layers,
          },
          {
            id: 'photo-studio',
            label: 'Photo Studio',
            subtitle: `${APP_BRAND.subBrands.photography} • Lighting & shot`,
            icon: Camera,
          },
        ],
      },
      {
        key: 'delivery',
        heading: 'FASE 3 — DELIVERY',
        progressText: fase3Status.label,
        progressPct: fase3Status.pct,
        items: [
          {
            id: 'pipeline',
            label: 'Brief & Pipeline',
            subtitle: 'Kanban alur produksi kemasan',
            icon: FolderKanban,
          },
          {
            id: 'client-review',
            label: 'Portal Review Klien',
            subtitle: 'Presentasi & verifikasi approval',
            icon: CheckSquare,
          },
        ],
      },
    ];
  }, [activeBrief]);

  const handleItemClick = (id: ActiveTab) => {
    setActiveTab(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const renderContent = (isMobileView: boolean) => (
    <>
      {/* Workspace Header Strip */}
      <div className="p-3 border-b border-slate-800/80">
        {!isCollapsed || isMobileView ? (
          <div className="flex items-center justify-between rounded-xl bg-slate-800/80 px-3 py-2 text-xs font-semibold text-white border border-slate-700/60">
            <div className="flex items-center gap-2 min-w-0">
              <Compass size={14} className="text-red-500 shrink-0" />
              <span className="truncate">{APP_BRAND.productSubtitle}</span>
            </div>
            <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-1">v3.0</span>
          </div>
        ) : (
          <div className="flex justify-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-red-500 font-bold text-xs border border-slate-700">
              {APP_BRAND.logoInitial.toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* 3-Phase Grouped Navigation Menu */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {phaseGroups.map(group => (
          <div key={group.key} className="space-y-1">
            {(!isCollapsed || isMobileView) && (
              <div className="px-2.5 pb-1.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold tracking-wider text-slate-400">
                    {group.heading}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 truncate">
                    {group.progressText}
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      group.progressPct >= 100
                        ? 'bg-emerald-500'
                        : group.progressPct >= 50
                          ? 'bg-red-500'
                          : 'bg-slate-600'
                    }`}
                    style={{ width: `${Math.max(12, group.progressPct)}%` }}
                  />
                </div>
              </div>
            )}

            {group.items.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item.id)}
                  title={isCollapsed && !isMobileView ? item.label : undefined}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-all ${
                    isActive
                      ? 'bg-red-600 text-white font-semibold shadow-md shadow-red-950/40'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon
                    size={17}
                    className={`flex-shrink-0 transition-transform ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />

                  {(!isCollapsed || isMobileView) && (
                    <div className="flex flex-col leading-tight truncate">
                      <span className="text-xs truncate">{item.label}</span>
                      <span
                        className={`text-[10px] truncate ${
                          isActive ? 'text-red-100' : 'text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {/* Public Lead Magnet Shortcuts (/brief & /coba) */}
        {(onPreviewPublicBrief || onPreviewQuickAudit) && (
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            {!isCollapsed || isMobileView ? (
              <>
                <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Halaman Publik &amp; Lead Magnet
                </div>

                {/* /brief Lead Magnet */}
                {(onPreviewPublicBrief || onCopyPublicBriefLink) && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                        <ClipboardList size={13} className="text-red-400" />
                        Mini Brief (/brief)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {onPreviewPublicBrief && (
                        <button
                          type="button"
                          onClick={() => {
                            onPreviewPublicBrief();
                            if (isMobileView && onCloseMobile) onCloseMobile();
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-700 transition-colors"
                        >
                          <ExternalLink size={12} />
                          <span>Pratinjau</span>
                        </button>
                      )}
                      {onCopyPublicBriefLink && (
                        <button
                          type="button"
                          onClick={() => {
                            onCopyPublicBriefLink();
                            if (isMobileView && onCloseMobile) onCloseMobile();
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
                        >
                          <Copy size={12} />
                          <span>Salin Link</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* /coba Quick Audit */}
                {(onPreviewQuickAudit || onCopyQuickAuditLink) && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                        <ScanSearch size={13} className="text-red-400" />
                        Quick Audit (/coba)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {onPreviewQuickAudit && (
                        <button
                          type="button"
                          onClick={() => {
                            onPreviewQuickAudit();
                            if (isMobileView && onCloseMobile) onCloseMobile();
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-700 transition-colors"
                        >
                          <ExternalLink size={12} />
                          <span>Pratinjau</span>
                        </button>
                      )}
                      {onCopyQuickAuditLink && (
                        <button
                          type="button"
                          onClick={() => {
                            onCopyQuickAuditLink();
                            if (isMobileView && onCloseMobile) onCloseMobile();
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
                        >
                          <Copy size={12} />
                          <span>Salin Link</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-1">
                {onPreviewPublicBrief && (
                  <button
                    type="button"
                    onClick={onPreviewPublicBrief}
                    title="Pratinjau Mini Brief Publik (/brief)"
                    className="flex w-full items-center justify-center rounded-xl px-3 py-2 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                  >
                    <ClipboardList size={17} className="text-slate-400" />
                  </button>
                )}
                {onPreviewQuickAudit && (
                  <button
                    type="button"
                    onClick={onPreviewQuickAudit}
                    title="Pratinjau Quick Audit (/coba)"
                    className="flex w-full items-center justify-center rounded-xl px-3 py-2 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                  >
                    <ExternalLink size={17} className="text-slate-400" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Workspace Settings & Team */}
        <div className="pt-2 border-t border-slate-800/80 space-y-1">
          {(userRole === 'developer' || userRole === 'bendahara') && (
            <button
              onClick={() => {
                openUserModal();
                if (isMobileView && onCloseMobile) onCloseMobile();
              }}
              title={isCollapsed && !isMobileView ? 'Tim & Hak Akses' : undefined}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <Users size={17} className="flex-shrink-0 text-slate-400" />
              {(!isCollapsed || isMobileView) && (
                <div className="flex flex-col leading-tight truncate">
                  <span className="text-xs font-medium">Tim &amp; Profil</span>
                  <span className="text-[10px] text-slate-400">Kelola peran workspace lokal</span>
                </div>
              )}
            </button>
          )}

          <button
            onClick={() => {
              openGasModal();
              if (isMobileView && onCloseMobile) onCloseMobile();
            }}
            title={isCollapsed && !isMobileView ? 'Integrasi Apps Script' : undefined}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <Database size={17} className="flex-shrink-0 text-slate-400" />
            {(!isCollapsed || isMobileView) && (
              <div className="flex flex-col leading-tight truncate">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium">Sync Apps Script</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isGasConnected ? 'bg-emerald-400' : 'bg-slate-500'}`}
                  />
                </div>
                <span className="text-[10px] text-slate-400">
                  {isGasConnected ? 'Terhubung ke Google Sheets' : 'Opsional · Mode lokal aktif'}
                </span>
              </div>
            )}
          </button>
        </div>

        {/* PWA Install Button */}
        <div className="pt-1">
          {!isCollapsed || isMobileView ? (
            <PWAInstallButton variant="sidebar" />
          ) : (
            <div className="flex justify-center">
              <PWAInstallButton variant="compact" />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Storage / Sync Section */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/60">
        {!isCollapsed || isMobileView ? (
          <div className="space-y-2">
            <button
              onClick={onManualSync}
              disabled={isSyncing}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/40 transition disabled:opacity-50"
            >
              <RefreshCw size={13} className={isSyncing ? 'animate-spin text-emerald-400' : 'text-emerald-400'} />
              <span>
                {isSyncing
                  ? 'Menyinkronkan...'
                  : isGasConnected
                    ? 'Sync ke Google Sheet'
                    : 'Hubungkan Sheet (Opsional)'}
              </span>
            </button>

            <div className="flex items-center justify-between text-[10px] text-slate-400 px-1 font-mono">
              <span>Mode Mandiri</span>
              <span className="text-emerald-400 font-semibold">Simpan Lokal</span>
            </div>
          </div>
        ) : (
          <button
            onClick={onManualSync}
            disabled={isSyncing}
            title={isGasConnected ? 'Sync ke Google Sheet' : 'Pengaturan Sinkronisasi'}
            className="flex h-10 w-full items-center justify-center rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-900/50 transition"
          >
            <RefreshCw size={15} className={isSyncing ? 'animate-spin' : ''} />
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Locked Full-Height Sidebar */}
      <aside
        className={`hidden md:flex flex-col h-full overflow-hidden flex-shrink-0 z-30 border-r border-slate-800 bg-slate-900 text-slate-300 transition-all duration-200 select-none ${
          isCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Off-Canvas Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-xs transition-opacity duration-300"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Mobile Off-Canvas Drawer Aside */}
      <aside
        className={`md:hidden fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col border-r border-slate-800 bg-slate-900 text-slate-300 shadow-2xl transition-transform duration-300 ease-in-out select-none ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2">
            {APP_BRAND.logoUrl ? (
              <img
                src={APP_BRAND.logoUrl}
                alt={APP_BRAND.appName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white font-bold text-xs shadow-sm">
                <span className="font-display">{APP_BRAND.logoInitial}</span>
              </div>
            )}
            <div className="flex flex-col">
              <div className="flex items-center leading-none">
                <span className="font-display font-bold text-sm text-white tracking-tight">
                  {APP_BRAND.wordmarkPrefix}
                </span>
                {APP_BRAND.wordmarkSuffix && (
                  <span className="font-display font-bold text-sm text-red-500 tracking-tight">
                    {APP_BRAND.wordmarkSuffix}
                  </span>
                )}
              </div>
              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-medium">
                {APP_BRAND.productSubtitle}
              </span>
            </div>
          </div>

          <button
            onClick={onCloseMobile}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Tutup Menu"
          >
            <X size={18} />
          </button>
        </div>

        {renderContent(true)}
      </aside>
    </>
  );
};
