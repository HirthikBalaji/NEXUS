import type { FolderDTO, NoteDTO, TagDTO, WorkspaceDTO } from '@nexus/shared';

function triggerDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportSingleNoteMarkdown(note: NoteDTO, tags: TagDTO[]) {
  const noteTags = tags.filter((t) => note.tagIds.includes(t.id)).map((t) => t.name);
  const frontmatter = [
    '---',
    `title: "${(note.title || 'Untitled').replace(/"/g, '\\"')}"`,
    `updated: ${new Date(note.updatedAt).toISOString()}`,
    noteTags.length ? `tags: [${noteTags.map((t) => `"${t}"`).join(', ')}]` : null,
    '---',
    '',
  ]
    .filter((line) => line !== null)
    .join('\n');

  const safeSlug =
    (note.title || 'untitled')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'untitled';

  triggerDownload(`${safeSlug}.md`, `${frontmatter}${note.content}`, 'text/markdown;charset=utf-8');
}

export function exportWorkspaceBundle(params: {
  workspace: WorkspaceDTO;
  folders: FolderDTO[];
  notes: NoteDTO[];
  tags: TagDTO[];
}) {
  const payload = {
    exportedAt: new Date().toISOString(),
    format: 'nexus-portable-v1',
    workspace: params.workspace,
    folders: params.folders.filter((f) => f.workspaceId === params.workspace.id && !f.deletedAt),
    tags: params.tags.filter((t) => t.workspaceId === params.workspace.id),
    notes: params.notes.filter((n) => n.workspaceId === params.workspace.id && !n.deletedAt),
  };

  triggerDownload(
    `${params.workspace.slug || 'nexus-workspace'}-export.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}
