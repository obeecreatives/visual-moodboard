import { UserProfile } from '../types';
import { INITIAL_USERS } from '../data/presets';

/**
 * Abstraksi AuthProvider agar aplikasi 100% mandiri (mode lokal/demo)
 * sekaligus siap diganti dengan adapter Firebase/Supabase Auth saat
 * di-deploy sebagai SaaS multi-user.
 */
export interface AuthProvider {
  readonly mode: 'local' | 'remote';
  getUsers(): UserProfile[];
  saveUsers(users: UserProfile[]): void;
  getActiveUser(users?: UserProfile[]): UserProfile;
  setActiveUser(user: UserProfile): void;
  addUser(user: UserProfile): UserProfile[];
  removeUser(userId: string): UserProfile[];
}

export const STORAGE_KEY_USERS = 'obee_workspace_users_v3';
export const STORAGE_KEY_ACTIVE_USER_ID = 'obee_workspace_active_user_v3';

function sanitizeLoadedUsers(raw: unknown): UserProfile[] {
  if (!Array.isArray(raw) || raw.length === 0) return INITIAL_USERS;
  const valid = raw.filter(
    (item): item is UserProfile =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as UserProfile).id === 'string' &&
      typeof (item as UserProfile).name === 'string' &&
      typeof (item as UserProfile).email === 'string'
  );
  return valid.length > 0 ? valid : INITIAL_USERS;
}

export class LocalAuthProvider implements AuthProvider {
  readonly mode = 'local' as const;

  getUsers(): UserProfile[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_USERS);
      if (saved) {
        return sanitizeLoadedUsers(JSON.parse(saved));
      }
    } catch {
      // Abaikan kegagalan akses storage dan gunakan preset demo lokal
    }
    return INITIAL_USERS;
  }

  saveUsers(users: UserProfile[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
    } catch {
      // Abaikan jika browser membatasi localStorage
    }
  }

  getActiveUser(users?: UserProfile[]): UserProfile {
    const list = users && users.length > 0 ? users : this.getUsers();
    try {
      const savedId = localStorage.getItem(STORAGE_KEY_ACTIVE_USER_ID);
      if (savedId) {
        const found = list.find(u => u.id === savedId);
        if (found) return found;
      }
    } catch {
      // Abaikan kegagalan storage
    }
    return list[0] || INITIAL_USERS[0];
  }

  setActiveUser(user: UserProfile): void {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_USER_ID, user.id);
    } catch {
      // Abaikan kegagalan storage
    }
  }

  addUser(user: UserProfile): UserProfile[] {
    const current = this.getUsers();
    const next = [...current, user];
    this.saveUsers(next);
    return next;
  }

  removeUser(userId: string): UserProfile[] {
    const current = this.getUsers();
    const next = current.filter(u => u.id !== userId);
    const safeNext = next.length > 0 ? next : INITIAL_USERS;
    this.saveUsers(safeNext);
    return safeNext;
  }
}

export const authProvider: AuthProvider = new LocalAuthProvider();
