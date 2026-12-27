import { create } from 'zustand';
import type { EditorMode, NoteSortOption, NoteView, ThemePreference } from '@nexus/shared';
import { applyThemePreference, getStoredThemePreference } from '@/lib/theme';

interface UIState {
  themePreference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  sidebarOpen: boolean;
  sidebarWidth: number;
  mobileSidebarOpen: boolean;
  noteListOpen: boolean;
  inspectorOpen: boolean;
  inspectorTab: 'info' | 'links' | 'history' | 'share';
  editorMode: EditorMode;
  commandPaletteOpen: boolean;
  settingsOpen: boolean;
  shareDialogOpen: boolean;
  exportDialogOpen: boolean;
  activeView: NoteView;
  selectedFolderId: string | null;
  selectedTagId: string | null;
  selectedNoteId: string | null;
  noteSort: NoteSortOption;
  searchQuery: string;

  setThemePreference: (pref: ThemePreference) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarWidth: (width: number) => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setNoteListOpen: (open: boolean) => void;
  toggleNoteList: () => void;
  setInspectorOpen: (open: boolean) => void;
  toggleInspector: () => void;
  setInspectorTab: (tab: UIState['inspectorTab']) => void;
  setEditorMode: (mode: EditorMode) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setShareDialogOpen: (open: boolean) => void;
  setExportDialogOpen: (open: boolean) => void;
  setNavigation: (opts: {
    view: NoteView;
    folderId?: string | null;
    tagId?: string | null;
  }) => void;
  setSelectedNoteId: (noteId: string | null) => void;
  setNoteSort: (sort: NoteSortOption) => void;
  setSearchQuery: (q: string) => void;
}

const initialThemePref = getStoredThemePreference();

function readSidebarOpen(): boolean {
  try {
    const raw = localStorage.getItem('nexus.sidebarOpen');
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function readSidebarWidth(): number {
  try {
    const raw = Number(localStorage.getItem('nexus.sidebarWidth'));
    if (Number.isFinite(raw) && raw >= 200 && raw <= 320) return raw;
  } catch {
    // ignore
  }
  return 244;
}

export const useUIStore = create<UIState>((set) => ({
  themePreference: initialThemePref,
  resolvedTheme: applyThemePreference(initialThemePref),
  sidebarOpen: readSidebarOpen(),
  sidebarWidth: readSidebarWidth(),
  mobileSidebarOpen: false,
  noteListOpen: true,
  inspectorOpen: false,
  inspectorTab: 'info',
  editorMode: 'edit',
  commandPaletteOpen: false,
  settingsOpen: false,
  shareDialogOpen: false,
  exportDialogOpen: false,
  activeView: 'all',
  selectedFolderId: null,
  selectedTagId: null,
  selectedNoteId: null,
  noteSort: 'updated',
  searchQuery: '',

  setThemePreference: (pref) => {
    const resolved = applyThemePreference(pref);
    set({ themePreference: pref, resolvedTheme: resolved });
  },
  setSidebarOpen: (open) => {
    try {
      localStorage.setItem('nexus.sidebarOpen', String(open));
    } catch {
      // ignore
    }
    set({ sidebarOpen: open });
  },
  toggleSidebar: () =>
    set((s) => {
      const next = !s.sidebarOpen;
      try {
        localStorage.setItem('nexus.sidebarOpen', String(next));
      } catch {
        // ignore
      }
      return { sidebarOpen: next };
    }),
  setSidebarWidth: (width) => {
    const clamped = Math.max(200, Math.min(320, width));
    try {
      localStorage.setItem('nexus.sidebarWidth', String(clamped));
    } catch {
      // ignore
    }
    set({ sidebarWidth: clamped });
  },
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  setNoteListOpen: (open) => set({ noteListOpen: open }),
  toggleNoteList: () => set((s) => ({ noteListOpen: !s.noteListOpen })),
  setInspectorOpen: (open) => set({ inspectorOpen: open }),
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),
  setInspectorTab: (tab) => set({ inspectorTab: tab, inspectorOpen: true }),
  setEditorMode: (mode) => set({ editorMode: mode }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setShareDialogOpen: (open) => set({ shareDialogOpen: open }),
  setExportDialogOpen: (open) => set({ exportDialogOpen: open }),
  setNavigation: ({ view, folderId = null, tagId = null }) =>
    set({
      activeView: view,
      selectedFolderId: folderId,
      selectedTagId: tagId,
      mobileSidebarOpen: false,
    }),
  setSelectedNoteId: (noteId) => set({ selectedNoteId: noteId }),
  setNoteSort: (sort) => set({ noteSort: sort }),
  setSearchQuery: (q) => set({ searchQuery: q }),
}));
