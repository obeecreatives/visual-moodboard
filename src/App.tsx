import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BriefProject,
  UserProfile,
  ActiveTab,
  BriefStatus,
  PhotoShootConcept,
} from './types';
import { APP_BRAND } from './config/appBrand';
import { authProvider } from './services/authProvider';
import { projectRepository } from './services/projectRepository';
import {
  STORAGE_KEY_THEME,
  STORAGE_KEY_SIDEBAR_COLLAPSED,
  archiveBriefToGas,
  updateBriefStatusGas,
  pingGasEndpoint,
} from './services/gasService';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { PipelineView } from './components/views/PipelineView';
import { BriefView } from './components/views/BriefView';
import { MoodboardView } from './components/views/MoodboardView';
import { PackagingStudioView } from './components/views/PackagingStudioView';
import { DielineExportView } from './components/views/DielineExportView';
import { SceneView } from './components/views/SceneView';
import { PhotoStudioView } from './components/views/PhotoStudioView';
import { ClientReviewView } from './components/views/ClientReviewView';
import { BrandBrainView } from './components/views/BrandBrainView';
import { BrandAuditView } from './components/views/BrandAuditView';
import { QuickAuditPublicPage } from './components/views/QuickAuditPublicPage';
import { PublicBriefPage } from './components/views/PublicBriefPage';
import { StudioWorkspaceBar } from './components/packaging/StudioWorkspaceBar';
import { GasCenterModal } from './components/modals/GasCenterModal';
import { UserManagementModal } from './components/modals/UserManagementModal';
import { ExportPdfModal } from './components/modals/ExportPdfModal';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import {
  FolderKanban,
  FileText,
  Palette,
  Box,
  Check,
  Printer,
  Menu,
  ArrowLeft,
} from 'lucide-react';

type PublicRouteMode = 'quick-audit' | 'brief' | null;

function resolvePublicRouteMode(): PublicRouteMode {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/brief' || path === '/mini-brief') {
    return 'brief';
  }
  if (path === '/coba' || path === '/demo' || path === '/quick-audit') {
    return 'quick-audit';
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = (params.get('mode') || '').toLowerCase();
    if (mode === 'brief') return 'brief';
    if (mode === 'coba') return 'quick-audit';
  } catch {
    return null;
  }
  return null;
}

export default function App() {
  const [publicRoute, setPublicRoute] = useState<PublicRouteMode>(() => resolvePublicRouteMode());
  const [previewMode, setPreviewMode] = useState<PublicRouteMode>(null);

  useEffect(() => {
    const onPopState = () => {
      setPublicRoute(resolvePublicRouteMode());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activePublicMode = publicRoute || previewMode;

  if (activePublicMode === 'brief') {
    return (
      <>
        <PublicBriefPage />
        {previewMode === 'brief' && !publicRoute && (
          <button
            type="button"
            onClick={() => setPreviewMode(null)}
            className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-slate-700 hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Workspace Studio</span>
          </button>
        )}
      </>
    );
  }

  if (activePublicMode === 'quick-audit') {
    return (
      <>
        <QuickAuditPublicPage />
        {previewMode === 'quick-audit' && !publicRoute && (
          <button
            type="button"
            onClick={() => setPreviewMode(null)}
            className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-slate-700 hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Workspace Studio</span>
          </button>
        )}
      </>
    );
  }

  return (
    <WorkspaceApp
      onPreviewQuickAudit={() => setPreviewMode('quick-audit')}
      onPreviewPublicBrief={() => setPreviewMode('brief')}
    />
  );
}

function WorkspaceApp({
  onPreviewQuickAudit,
  onPreviewPublicBrief,
}: {
  onPreviewQuickAudit: () => void;
  onPreviewPublicBrief: () => void;
}) {
  // Theme state (Dark mode default matching obeecreatives Workspace OS)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      return (saved === 'light' || saved === 'dark') ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Sidebar collapse state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_SIDEBAR_COLLAPSED) === 'true';
    } catch {
      return false;
    }
  });

  // Mobile sidebar drawer state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Active view tab
  const [activeTab, setActiveTab] = useState<ActiveTab>('pipeline');

  // Users & Active User via AuthProvider abstraction (standalone local default, SaaS-ready)
  const [users, setUsers] = useState<UserProfile[]>(() => authProvider.getUsers());
  const [activeUser, setActiveUser] = useState<UserProfile>(() =>
    authProvider.getActiveUser(authProvider.getUsers())
  );

  // Brief projects via ProjectRepository abstraction
  const [briefs, setBriefs] = useState<BriefProject[]>(() => projectRepository.listBriefs());
  const [activeBriefId, setActiveBriefId] = useState<string>(() =>
    projectRepository.getActiveBriefId(projectRepository.listBriefs())
  );

  // Optional per-workspace Google Apps Script configuration (never hardcoded)
  const initialGasConfig = useMemo(() => projectRepository.getGasConfig(), []);
  const [gasUrl, setGasUrl] = useState<string>(() => initialGasConfig.webAppUrl);
  const [gasSpreadsheetId, setGasSpreadsheetId] = useState<string>(
    () => initialGasConfig.spreadsheetId || ''
  );

  // Photography concepts via ProjectRepository
  const [shootConcepts, setShootConcepts] = useState<PhotoShootConcept[]>(() =>
    projectRepository.listShootConcepts()
  );
  const [activeShootConceptId, setActiveShootConceptId] = useState<string>(() =>
    projectRepository.getActiveShootConceptId(projectRepository.listShootConcepts())
  );

  const [isGasConnected, setIsGasConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Verify optional GAS deployment only when user has configured a URL
  useEffect(() => {
    if (!gasUrl.trim()) {
      setIsGasConnected(false);
      return;
    }
    let active = true;
    pingGasEndpoint(gasUrl)
      .then(r => {
        if (active) setIsGasConnected(r.ok);
      })
      .catch(() => {
        if (active) setIsGasConnected(false);
      });
    return () => {
      active = false;
    };
  }, [gasUrl]);

  // Modals
  const [isGasModalOpen, setIsGasModalOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Sync theme with DOM
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {}
  }, [theme]);

  // Persist sidebar collapsed
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SIDEBAR_COLLAPSED, String(isSidebarCollapsed));
    } catch {}
  }, [isSidebarCollapsed]);

  // Persist active user & users via AuthProvider
  useEffect(() => {
    authProvider.setActiveUser(activeUser);
  }, [activeUser]);

  useEffect(() => {
    authProvider.saveUsers(users);
  }, [users]);

  // Persist briefs & active brief ID via ProjectRepository
  useEffect(() => {
    projectRepository.saveBriefs(briefs);
  }, [briefs]);

  useEffect(() => {
    projectRepository.setActiveBriefId(activeBriefId);
  }, [activeBriefId]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => !prev);
  };

  const activeBrief = useMemo(() => {
    return briefs.find(b => b.id === activeBriefId) || briefs[0] || null;
  }, [briefs, activeBriefId]);

  const handleUpdateActiveBrief = useCallback((updated: Partial<BriefProject>) => {
    if (!activeBriefId) return;
    setBriefs(prev => prev.map(b => {
      if (b.id === activeBriefId) {
        return {
          ...b,
          ...updated,
          updatedAt: new Date().toISOString()
        };
      }
      return b;
    }));
  }, [activeBriefId]);

  // Persist shoot concepts via ProjectRepository
  useEffect(() => {
    projectRepository.saveShootConcepts(shootConcepts);
  }, [shootConcepts]);

  useEffect(() => {
    projectRepository.setActiveShootConceptId(activeShootConceptId);
  }, [activeShootConceptId]);

  const activeShootConcept = useMemo(() => {
    return shootConcepts.find(s => s.id === activeShootConceptId) || shootConcepts[0] || null;
  }, [shootConcepts, activeShootConceptId]);

  const handleUpdateActiveShootConcept = useCallback((updated: PhotoShootConcept) => {
    setShootConcepts(prev => prev.map(sc => sc.id === updated.id ? updated : sc));
    showToast('Konsep photo studio diperbarui!');
  }, [showToast]);

  const handleCreateBrief = useCallback((newBriefData: Partial<BriefProject>) => {
    const year = new Date().getFullYear();
    const count = briefs.length + 1;
    const briefNumber = `${APP_BRAND.projectCodePrefix}-${year}-${String(count).padStart(3, '0')}`;

    const newProject: BriefProject = {
      id: 'brief_' + Date.now(),
      briefNumber,
      clientName: newBriefData.clientName || 'Klien Baru',
      brandName: newBriefData.brandName || 'Brand Baru',
      packageName: newBriefData.packageName || 'Full Branding & Foto Produk',
      category: newBriefData.category || 'Food & Beverages',
      status: 'draft',
      creatorName: activeUser.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      personality: {
        ekonomisMewah: 3,
        feminimMaskulin: 3,
        tradisionalModern: 3,
        simpleRumit: 3,
        monoFullcolor: 3,
        anakDewasa: 3,
        funSerius: 3
      },
      lookfeel: ['Modern', 'Fresh', 'Clean'],
      jenisLogo: 'Kombinasi Logogram+Logotype',
      bentukIcon: 'Geometris & Presisi',
      targetMarket: {
        economy: 'Menengah Atas',
        age: 'Dewasa'
      },
      visualPhoto: {
        character: 'Normal',
        ratio: 'Square 1:1'
      },
      captionStyle: 'Santai, hangat, jelas',
      notes: '',
      palette: ['#0d0d0d', '#e31e2b', '#ffffff', '#f0f0ee', '#6c6c72'],
      fontDisplay: 'Space Grotesk',
      fontBody: 'Inter',
      keywords: ['modern', 'impactful', 'clean'],
      refImages: [],
      mockupConfig: newBriefData.mockupConfig || {
        shape: 'box',
        color: '#C9B896',
        scene: 'studio-light',
        logo: null,
        logoScale: 0.8,
        logoX: 0,
        logoY: -10,
        logoRot: 0,
        prodName: (newBriefData.brandName || 'BRAND').toUpperCase(),
        prodTag: 'PREMIUM QUALITY',
        textFont: 'Space Grotesk',
        textColor: '#18181a',
        textSize: 15,
        textY: 35,
        texture: 'none',
        textureOpacity: 0.35,
        materialStyle: 'glossy',
        windowEnabled: false,
        extraImages: [],
        extraTexts: []
      },
      sceneConfig: {
        items: [
          { id: 1, shape: 'box', color: '#0d0d0d' },
          { id: 2, shape: 'pouch', color: '#e31e2b' },
          { id: 3, shape: 'zipperpouch', color: '#f0f0ee' }
        ],
        showLogo: true,
        scene: 'studio-light'
      }
    };

    setBriefs(prev => [newProject, ...prev]);
    setActiveBriefId(newProject.id);
    setActiveTab('brief');
    showToast(`Brief baru ${briefNumber} berhasil dibuat!`);
  }, [briefs.length, activeUser.name, showToast]);

  const handleUpdateStatus = useCallback(async (briefId: string, status: BriefStatus) => {
    setBriefs(prev => prev.map(b => {
      if (b.id === briefId) {
        return {
          ...b,
          status,
          verifiedBy: activeUser.name,
          verifiedAt: new Date().toISOString()
        };
      }
      return b;
    }));

    showToast(`Status brief diperbarui ke ${status}`);

    // Silent background sync if GAS is configured
    if (gasUrl) {
      updateBriefStatusGas(gasUrl, briefId, status, activeUser.name).catch(() => {});
    }
  }, [activeUser.name, gasUrl, showToast]);

  const handleDuplicateBrief = useCallback((brief: BriefProject) => {
    const year = new Date().getFullYear();
    const count = briefs.length + 1;
    const briefNumber = `${APP_BRAND.projectCodePrefix}-${year}-${String(count).padStart(3, '0')}`;

    const duplicated: BriefProject = {
      ...brief,
      id: 'brief_' + Date.now(),
      briefNumber,
      brandName: `${brief.brandName} (Salinan)`,
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setBriefs(prev => [duplicated, ...prev]);
    setActiveBriefId(duplicated.id);
    showToast(`Proyek berhasil diduplikasi: ${briefNumber}`);
  }, [briefs.length, showToast]);

  const handleDeleteBrief = useCallback((briefId: string) => {
    if (briefs.length <= 1) {
      showToast('Minimal harus ada 1 proyek brand aktif.');
      return;
    }
    const target = briefs.find(b => b.id === briefId);
    const remaining = briefs.filter(b => b.id !== briefId);
    setBriefs(remaining);
    if (activeBriefId === briefId && remaining[0]) {
      setActiveBriefId(remaining[0].id);
    }
    showToast(`Brand "${target?.brandName || 'Proyek'}" berhasil dihapus.`);
  }, [briefs, activeBriefId, showToast]);

  const handleManualSync = async () => {
    if (!gasUrl.trim()) {
      setIsGasModalOpen(true);
      return;
    }

    setIsSyncing(true);
    try {
      if (activeBrief) {
        const res = await archiveBriefToGas(gasUrl, activeBrief, gasSpreadsheetId || undefined);
        if (res.ok) {
          setIsGasConnected(true);
          showToast(`Berhasil disinkronkan ke Google Sheet (Baris ${res.row || 'OK'})!`);
        } else {
          showToast(`Gagal sinkron: ${res.error || 'Periksa koneksi'}`);
        }
      }
    } catch (err: unknown) {
      showToast(`Error sinkronisasi: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveGasConfig = (config: { webAppUrl: string; spreadsheetId: string }) => {
    const nextUrl = config.webAppUrl.trim();
    const nextSheetId = config.spreadsheetId.trim();
    setGasUrl(nextUrl);
    setGasSpreadsheetId(nextSheetId);
    projectRepository.saveGasConfig({ webAppUrl: nextUrl, spreadsheetId: nextSheetId });

    if (nextUrl) {
      pingGasEndpoint(nextUrl).then((r: { ok: boolean }) => {
        setIsGasConnected(r.ok);
        showToast(r.ok ? 'Endpoint sinkronisasi aktif & terhubung!' : 'Konfigurasi sinkronisasi tersimpan.');
      });
    } else {
      setIsGasConnected(false);
      showToast('Konfigurasi sinkronisasi dikosongkan (mode lokal aktif).');
    }
  };

  const handleClientApprove = (notes: string) => {
    if (!activeBrief) return;
    handleUpdateActiveBrief({
      status: 'approved',
      approvalNotes: notes,
      verifiedBy: activeUser.name,
      verifiedAt: new Date().toISOString()
    });

    showToast('Guideline visual berhasil disetujui 100%! 🎉');

    if (gasUrl) {
      updateBriefStatusGas(gasUrl, activeBrief.id, 'approved', activeUser.name).catch(() => {});
    }
  };

  return (
    <div className={`h-screen overflow-hidden ${theme === 'dark' ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} flex flex-col`}>
      
      {/* Top Header matching obeecreatives screenshot */}
      <Header
        isSidebarCollapsed={isSidebarCollapsed}
        toggleSidebar={toggleSidebar}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        theme={theme}
        toggleTheme={toggleTheme}
        activeUser={activeUser}
        users={users}
        onSelectUser={setActiveUser}
        openGasModal={() => setIsGasModalOpen(true)}
        openExportModal={() => setIsExportModalOpen(true)}
        openUserModal={() => setIsUserModalOpen(true)}
        isGasConnected={isGasConnected}
        activeBrief={activeBrief}
        allBriefs={briefs}
        onSelectBrief={b => {
          setActiveBriefId(b.id);
          showToast(`Aktif: ${b.brandName}`);
        }}
        activeTab={activeTab}
      />

      {/* Main Body with Locked Sidebar + Independent Scrolling Content */}
      <div className="flex flex-1 min-h-0 relative overflow-hidden">
        
        {/* Left Sidebar (Desktop Locked Full-Height + Mobile Drawer) */}
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeBrief={activeBrief}
          openGasModal={() => setIsGasModalOpen(true)}
          openUserModal={() => setIsUserModalOpen(true)}
          onManualSync={handleManualSync}
          isSyncing={isSyncing}
          isGasConnected={isGasConnected}
          userRole={activeUser.role}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onPreviewQuickAudit={onPreviewQuickAudit}
          onCopyQuickAuditLink={() => {
            const url = `${window.location.origin}/coba`;
            if (navigator.clipboard?.writeText) {
              navigator.clipboard
                .writeText(url)
                .then(() => showToast(`Link Quick Audit disalin: ${url}`))
                .catch(() => showToast(`Link Quick Audit: ${url}`));
            } else {
              showToast(`Link Quick Audit: ${url}`);
            }
          }}
          onPreviewPublicBrief={onPreviewPublicBrief}
          onCopyPublicBriefLink={() => {
            const url = `${window.location.origin}/brief`;
            if (navigator.clipboard?.writeText) {
              navigator.clipboard
                .writeText(url)
                .then(() => showToast(`Link Mode Publik /brief disalin: ${url}`))
                .catch(() => showToast(`Link Mode Publik: ${url}`));
            } else {
              showToast(`Link Mode Publik: ${url}`);
            }
          }}
        />

        {/* Content Canvas */}
        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto p-3 sm:p-5 md:p-6 pb-24 md:pb-8">
          
          {/* Persistent 3-Tab Brand & Packaging Studio Bar */}
          {activeBrief && (activeTab === 'mood' || activeTab === 'mockup' || activeTab === 'dieline-studio') && (
            <StudioWorkspaceBar
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              onNotify={showToast}
            />
          )}

          {activeTab === 'pipeline' && (
            <PipelineView
              briefs={briefs}
              activeBrief={activeBrief}
              onSelectBrief={b => {
                setActiveBriefId(b.id);
                showToast(`Proyek dipilih: ${b.brandName}`);
              }}
              onOpenEditor={tab => setActiveTab(tab)}
              onCreateBrief={handleCreateBrief}
              onUpdateStatus={handleUpdateStatus}
              onDuplicateBrief={handleDuplicateBrief}
              onDeleteBrief={handleDeleteBrief}
              theme={theme}
            />
          )}

          {activeTab === 'brief' && activeBrief && (
            <BriefView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
            />
          )}

          {activeTab === 'brand-brain' && activeBrief && (
            <BrandBrainView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
              onSwitchTab={setActiveTab}
              onNotify={showToast}
            />
          )}

          {activeTab === 'brand-audit' && activeBrief && (
            <BrandAuditView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
              onSwitchTab={setActiveTab}
              onNotify={showToast}
            />
          )}

          {activeTab === 'mood' && activeBrief && (
            <MoodboardView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
              onSwitchTab={setActiveTab}
              onNotify={showToast}
            />
          )}

          {activeTab === 'mockup' && activeBrief && (
            <PackagingStudioView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
              onSwitchTab={setActiveTab}
              onNotify={showToast}
            />
          )}

          {activeTab === 'dieline-studio' && activeBrief && (
            <DielineExportView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
              onNotify={showToast}
            />
          )}

          {activeTab === 'scene' && activeBrief && (
            <SceneView
              brief={activeBrief}
              onUpdateBrief={handleUpdateActiveBrief}
              theme={theme}
            />
          )}

          {activeTab === 'photo-studio' && activeShootConcept && (
            <PhotoStudioView
              currentConcept={activeShootConcept}
              onUpdateConcept={handleUpdateActiveShootConcept}
              availableBriefs={briefs}
              userRole={activeUser.role}
              darkMode={theme === 'dark'}
              onTriggerSync={handleManualSync}
            />
          )}

          {activeTab === 'client-review' && activeBrief && (
            <ClientReviewView
              brief={activeBrief}
              currentUser={activeUser}
              onUpdateBrief={handleUpdateActiveBrief}
              onApprove={handleClientApprove}
              openExportModal={() => setIsExportModalOpen(true)}
              theme={theme}
            />
          )}

        </main>
      </div>

      {/* Ergonomic Floating Bottom Navigation Bar for Mobile Phones & Tablets */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 flex items-center justify-around px-1 py-1.5 text-slate-400 pb-[calc(0.35rem+env(safe-area-inset-bottom))] shadow-2xl">
        <button
          onClick={() => setActiveTab('pipeline')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl transition-all ${
            activeTab === 'pipeline' 
              ? 'text-white bg-red-600/20 font-bold' 
              : 'hover:text-slate-200'
          }`}
          aria-label="Pipeline Kanban"
        >
          <FolderKanban size={18} className={activeTab === 'pipeline' ? 'text-red-500' : 'text-slate-400'} />
          <span className="text-[10px] mt-0.5 leading-none">Pipeline</span>
        </button>

        <button
          onClick={() => setActiveTab('brief')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl transition-all ${
            activeTab === 'brief' 
              ? 'text-white bg-red-600/20 font-bold' 
              : 'hover:text-slate-200'
          }`}
          aria-label="Brief & Legalitas"
        >
          <FileText size={18} className={activeTab === 'brief' ? 'text-red-500' : 'text-slate-400'} />
          <span className="text-[10px] mt-0.5 leading-none">Brief</span>
        </button>

        <button
          onClick={() => setActiveTab('mood')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl transition-all ${
            activeTab === 'mood' 
              ? 'text-white bg-red-600/20 font-bold' 
              : 'hover:text-slate-200'
          }`}
          aria-label="Moodboard Studio"
        >
          <Palette size={18} className={activeTab === 'mood' ? 'text-red-500' : 'text-slate-400'} />
          <span className="text-[10px] mt-0.5 leading-none">Mood</span>
        </button>

        <button
          onClick={() => setActiveTab('mockup')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl transition-all ${
            activeTab === 'mockup' 
              ? 'text-white bg-red-600/20 font-bold' 
              : 'hover:text-slate-200'
          }`}
          aria-label="Mockup Kemasan 3D"
        >
          <Box size={18} className={activeTab === 'mockup' ? 'text-red-500' : 'text-slate-400'} />
          <span className="text-[10px] mt-0.5 leading-none">Mockup</span>
        </button>

        <button
          onClick={() => setActiveTab('dieline-studio')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl transition-all ${
            activeTab === 'dieline-studio' 
              ? 'text-white bg-rose-600/25 font-bold ring-1 ring-rose-500/40' 
              : 'hover:text-slate-200'
          }`}
          aria-label="Dieline & Ekspor Cetak"
        >
          <Printer size={18} className={activeTab === 'dieline-studio' ? 'text-rose-400' : 'text-slate-400'} />
          <span className="text-[10px] mt-0.5 leading-none">Dieline</span>
        </button>

        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl transition-all hover:text-white"
          aria-label="Buka Menu Lengkap"
        >
          <Menu size={18} className="text-slate-400" />
          <span className="text-[10px] mt-0.5 leading-none">Menu</span>
        </button>
      </nav>

      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs text-white shadow-2xl animate-bounce">
          <Check size={14} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Headless GAS Center Modal */}
      <GasCenterModal
        isOpen={isGasModalOpen}
        onClose={() => setIsGasModalOpen(false)}
        gasUrl={gasUrl}
        spreadsheetId={gasSpreadsheetId}
        onSaveGasConfig={handleSaveGasConfig}
        onManualSync={handleManualSync}
        isSyncing={isSyncing}
        isGasConnected={isGasConnected}
      />

      {/* User Management RBAC Modal */}
      <UserManagementModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        users={users}
        onAddUser={newUser => {
          setUsers(prev => [...prev, newUser]);
          showToast(`Pengguna ${newUser.name} berhasil ditambahkan!`);
        }}
        onDeleteUser={userId => {
          setUsers(prev => prev.filter(u => u.id !== userId));
          showToast('Pengguna dihapus.');
        }}
        currentUserRole={activeUser.role}
      />

      {/* Export PDF Modal */}
      {activeBrief && (
        <ExportPdfModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          brief={activeBrief}
          gasUrl={gasUrl}
        />
      )}

      {/* PWA Offline Indicator Toast */}
      <OfflineIndicator />

    </div>
  );
}
