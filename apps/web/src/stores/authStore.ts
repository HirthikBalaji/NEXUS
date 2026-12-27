import { create } from 'zustand';
import type { UserDTO } from '@nexus/shared';
import { api } from '@/lib/api';
import { useWorkspaceStore } from './workspaceStore';

const CACHED_USER_KEY = 'nexus.cachedUser';

function readCachedUser(): UserDTO | null {
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    return raw ? (JSON.parse(raw) as UserDTO) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: UserDTO | null) {
  try {
    if (user) {
      localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(CACHED_USER_KEY);
    }
  } catch {
    // ignore
  }
}

interface AuthState {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  user: UserDTO | null;
  checkSession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,

  checkSession: async () => {
    try {
      const session = await api.auth.getSession();
      if (session?.user) {
        writeCachedUser(session.user);
        set({ status: 'authenticated', user: session.user });
      } else {
        writeCachedUser(null);
        set({ status: 'unauthenticated', user: null });
      }
    } catch (err) {
      // If browser is offline and we have a cached user session, allow offline access to cached IndexedDB notes
      const cached = readCachedUser();
      if (typeof navigator !== 'undefined' && !navigator.onLine && cached) {
        set({ status: 'authenticated', user: cached });
      } else {
        set({ status: 'unauthenticated', user: null });
      }
    }
  },

  signIn: async (email, password) => {
    const res = await api.auth.signIn({ email, password });
    writeCachedUser(res.user);
    set({ status: 'authenticated', user: res.user });
  },

  signUp: async (name, email, password) => {
    const res = await api.auth.signUp({ name, email, password });
    writeCachedUser(res.user);
    set({ status: 'authenticated', user: res.user });
  },

  signOut: async () => {
    try {
      await api.auth.signOut();
    } finally {
      writeCachedUser(null);
      useWorkspaceStore.getState().reset();
      set({ status: 'unauthenticated', user: null });
    }
  },
}));
