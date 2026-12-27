-- SQLite FTS5 virtual table for full-text search across notes and tags
CREATE VIRTUAL TABLE IF NOT EXISTS note_fts USING fts5(
  note_id UNINDEXED,
  workspace_id UNINDEXED,
  title,
  content,
  tags_text,
  tokenize = 'unicode61 remove_diacritics 2'
);
