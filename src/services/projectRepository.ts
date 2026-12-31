import { BriefProject, GasConfig, PhotoShootConcept } from '../types';
import { INITIAL_BRIEFS } from '../data/presets';
import { INITIAL_SHOOT_CONCEPTS } from '../data/photographyPresets';
import {
  DEFAULT_GAS_CONFIG,
  STORAGE_KEY_ACTIVE_PROJECT_ID,
  STORAGE_KEY_BRIEFS,
  STORAGE_KEY_GAS_SPREADSHEET_ID,
  STORAGE_KEY_GAS_URL,
  isValidGasWebAppUrl,
  sanitizeSpreadsheetId,
} from './gasService';

/**
 * Abstraksi ProjectRepository agar seluruh penyimpanan proyek & pengaturan
 * workspace berjalan 100% lokal (standalone), namun mudah ditukar dengan
 * adapter database cloud (Firebase/Supabase) saat dijual sebagai SaaS.
 */
export interface ProjectRepository {
  readonly mode: 'local' | 'remote';
  listBriefs(): BriefProject[];
  saveBriefs(briefs: BriefProject[]): void;
  getActiveBriefId(briefs: BriefProject[]): string;
  setActiveBriefId(id: string): void;
  listShootConcepts(): PhotoShootConcept[];
  saveShootConcepts(concepts: PhotoShootConcept[]): void;
  getActiveShootConceptId(concepts: PhotoShootConcept[]): string;
  setActiveShootConceptId(id: string): void;
  getGasConfig(): GasConfig;
  saveGasConfig(config: Pick<GasConfig, 'webAppUrl' | 'spreadsheetId'>): void;
}

export const STORAGE_KEY_SHOOT_CONCEPTS = 'obee_workspace_shoot_concepts_v2';
export const STORAGE_KEY_ACTIVE_SHOOT_ID = 'obee_workspace_active_shoot_id_v2';

export class LocalProjectRepository implements ProjectRepository {
  readonly mode = 'local' as const;

  listBriefs(): BriefProject[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_BRIEFS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as BriefProject[];
        }
      }
    } catch {
      // Fallback ke data demo fiktif netral
    }
    return INITIAL_BRIEFS;
  }

  saveBriefs(briefs: BriefProject[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_BRIEFS, JSON.stringify(briefs));
    } catch {
      // Abaikan quota error agar UI tetap responsif
    }
  }

  getActiveBriefId(briefs: BriefProject[]): string {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_PROJECT_ID);
      if (saved && briefs.some(b => b.id === saved)) {
        return saved;
      }
    } catch {
      // Abaikan
    }
    return briefs[0]?.id || INITIAL_BRIEFS[0]?.id || '';
  }

  setActiveBriefId(id: string): void {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_PROJECT_ID, id);
    } catch {
      // Abaikan
    }
  }

  listShootConcepts(): PhotoShootConcept[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SHOOT_CONCEPTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as PhotoShootConcept[];
        }
      }
    } catch {
      // Fallback ke preset demo fotografi
    }
    return INITIAL_SHOOT_CONCEPTS;
  }

  saveShootConcepts(concepts: PhotoShootConcept[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_SHOOT_CONCEPTS, JSON.stringify(concepts));
    } catch {
      // Abaikan
    }
  }

  getActiveShootConceptId(concepts: PhotoShootConcept[]): string {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_SHOOT_ID);
      if (saved && concepts.some(c => c.id === saved)) {
        return saved;
      }
    } catch {
      // Abaikan
    }
    return concepts[0]?.id || INITIAL_SHOOT_CONCEPTS[0]?.id || '';
  }

  setActiveShootConceptId(id: string): void {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_SHOOT_ID, id);
    } catch {
      // Abaikan
    }
  }

  getGasConfig(): GasConfig {
    let savedUrl = '';
    let savedSheetId = '';
    try {
      savedUrl = (localStorage.getItem(STORAGE_KEY_GAS_URL) || '').trim();
      savedSheetId = (localStorage.getItem(STORAGE_KEY_GAS_SPREADSHEET_ID) || '').trim();
    } catch {
      // Abaikan
    }
    const resolvedUrl = isValidGasWebAppUrl(savedUrl)
      ? savedUrl
      : DEFAULT_GAS_CONFIG.webAppUrl;
    const resolvedSheetId = sanitizeSpreadsheetId(savedSheetId) || DEFAULT_GAS_CONFIG.spreadsheetId;
    return {
      ...DEFAULT_GAS_CONFIG,
      webAppUrl: resolvedUrl,
      spreadsheetId: resolvedSheetId,
      isConnected: Boolean(resolvedUrl),
    };
  }

  saveGasConfig(config: Pick<GasConfig, 'webAppUrl' | 'spreadsheetId'>): void {
    try {
      const cleanUrl = config.webAppUrl.trim();
      if (cleanUrl && isValidGasWebAppUrl(cleanUrl)) {
        localStorage.setItem(STORAGE_KEY_GAS_URL, cleanUrl);
      } else {
        localStorage.removeItem(STORAGE_KEY_GAS_URL);
      }

      const cleanSheetId = sanitizeSpreadsheetId(config.spreadsheetId || '');
      if (cleanSheetId) {
        localStorage.setItem(STORAGE_KEY_GAS_SPREADSHEET_ID, cleanSheetId);
      } else {
        localStorage.removeItem(STORAGE_KEY_GAS_SPREADSHEET_ID);
      }
    } catch {
      // Abaikan
    }
  }
}

export const projectRepository: ProjectRepository = new LocalProjectRepository();
