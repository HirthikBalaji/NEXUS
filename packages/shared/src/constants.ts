export const TAG_PALETTE = [
  '#5B8DEF', // Cobalt
  '#4EA885', // Sage
  '#D98A3C', // Amber
  '#B672D0', // Plum
  '#DF646E', // Coral
  '#4AA7BA', // Teal
  '#7D8590', // Slate
] as const;

export const EDITOR_MODES = ['edit', 'split', 'preview', 'writing', 'reading'] as const;
export type EditorMode = (typeof EDITOR_MODES)[number];

export const NOTE_VIEWS = [
  'all',
  'quick',
  'favorites',
  'recent',
  'graph',
  'search',
  'archived',
  'trash',
] as const;
export type NoteView = (typeof NOTE_VIEWS)[number];

export const NOTE_SORT_OPTIONS = ['updated', 'created', 'title'] as const;
export type NoteSortOption = (typeof NOTE_SORT_OPTIONS)[number];

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const SHARE_PERMISSIONS = ['read', 'edit'] as const;
export type SharePermission = (typeof SHARE_PERMISSIONS)[number];

export const WORKSPACE_ROLES = ['owner', 'editor', 'viewer'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const AUTOSAVE_DEBOUNCE_MS = 900;
export const VERSION_SNAPSHOT_INTERVAL_MS = 3 * 60 * 1000;
