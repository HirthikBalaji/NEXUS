import { and, asc, eq, isNull } from 'drizzle-orm';
import type { WorkspaceDTO, WorkspaceRole } from '@nexus/shared';
import {
  folder,
  note,
  noteTag,
  tag,
  workspace,
  workspaceMember,
  type NexusDb,
} from '../db/index.js';
import { AppError } from '../utils/errors.js';

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 1,
  editor: 2,
  owner: 3,
};

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return base || 'workspace';
}

export async function provisionPersonalWorkspace(
  db: NexusDb,
  userId: string
): Promise<WorkspaceDTO> {
  const existing = await db
    .select({
      ws: workspace,
      role: workspaceMember.role,
    })
    .from(workspaceMember)
    .innerJoin(workspace, eq(workspaceMember.workspaceId, workspace.id))
    .where(and(eq(workspaceMember.userId, userId), eq(workspace.isPersonal, true)))
    .limit(1);

  if (existing[0]) {
    const { ws, role } = existing[0];
    return { ...ws, role };
  }

  const now = Date.now();
  const wsId = crypto.randomUUID();
  const memberId = crypto.randomUUID();

  await db.insert(workspace).values({
    id: wsId,
    name: 'Personal',
    slug: `personal-${wsId.slice(0, 6)}`,
    ownerId: userId,
    isPersonal: true,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(workspaceMember).values({
    id: memberId,
    workspaceId: wsId,
    userId,
    role: 'owner',
    createdAt: now,
    updatedAt: now,
  });

  return {
    id: wsId,
    name: 'Personal',
    slug: `personal-${wsId.slice(0, 6)}`,
    ownerId: userId,
    isPersonal: true,
    role: 'owner',
    createdAt: now,
    updatedAt: now,
  };
}

export async function listUserWorkspaces(
  db: NexusDb,
  userId: string
): Promise<WorkspaceDTO[]> {
  let rows = await db
    .select({
      ws: workspace,
      role: workspaceMember.role,
    })
    .from(workspaceMember)
    .innerJoin(workspace, eq(workspaceMember.workspaceId, workspace.id))
    .where(eq(workspaceMember.userId, userId))
    .orderBy(asc(workspace.createdAt));

  if (rows.length === 0) {
    const personal = await provisionPersonalWorkspace(db, userId);
    return [personal];
  }

  return rows.map(({ ws, role }) => ({
    ...ws,
    role,
  }));
}

export async function assertWorkspaceAccess(
  db: NexusDb,
  userId: string,
  workspaceId: string,
  minRole: WorkspaceRole = 'viewer'
): Promise<{ workspace: typeof workspace.$inferSelect; role: WorkspaceRole }> {
  const rows = await db
    .select({
      ws: workspace,
      role: workspaceMember.role,
    })
    .from(workspaceMember)
    .innerJoin(workspace, eq(workspaceMember.workspaceId, workspace.id))
    .where(
      and(
        eq(workspaceMember.workspaceId, workspaceId),
        eq(workspaceMember.userId, userId)
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this workspace');
  }

  if (ROLE_RANK[row.role] < ROLE_RANK[minRole]) {
    throw new AppError(403, 'FORBIDDEN', 'Insufficient workspace permissions');
  }

  return { workspace: row.ws, role: row.role };
}

export async function createWorkspaceForUser(
  db: NexusDb,
  userId: string,
  name: string
): Promise<WorkspaceDTO> {
  const now = Date.now();
  const wsId = crypto.randomUUID();
  const slug = `${makeSlug(name)}-${wsId.slice(0, 6)}`;

  await db.insert(workspace).values({
    id: wsId,
    name: name.trim(),
    slug,
    ownerId: userId,
    isPersonal: false,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(workspaceMember).values({
    id: crypto.randomUUID(),
    workspaceId: wsId,
    userId,
    role: 'owner',
    createdAt: now,
    updatedAt: now,
  });

  return {
    id: wsId,
    name: name.trim(),
    slug,
    ownerId: userId,
    isPersonal: false,
    role: 'owner',
    createdAt: now,
    updatedAt: now,
  };
}

export async function renameWorkspaceForUser(
  db: NexusDb,
  userId: string,
  workspaceId: string,
  name: string
): Promise<WorkspaceDTO> {
  const { ws, role } = await (async () => {
    const access = await assertWorkspaceAccess(db, userId, workspaceId, 'editor');
    return { ws: access.workspace, role: access.role };
  })();

  const now = Date.now();
  await db
    .update(workspace)
    .set({ name: name.trim(), updatedAt: now })
    .where(eq(workspace.id, ws.id));

  return {
    ...ws,
    name: name.trim(),
    updatedAt: now,
    role,
  };
}

export async function deleteWorkspaceForUser(
  db: NexusDb,
  userId: string,
  workspaceId: string
): Promise<void> {
  const { workspace: ws } = await assertWorkspaceAccess(db, userId, workspaceId, 'owner');
  if (ws.isPersonal) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Your personal workspace cannot be deleted');
  }
  await db.delete(workspace).where(eq(workspace.id, ws.id));
}

export async function exportWorkspaceData(
  db: NexusDb,
  userId: string,
  workspaceId: string
) {
  const { workspace: ws, role } = await assertWorkspaceAccess(db, userId, workspaceId, 'viewer');

  const [folders, tags, notes, noteTags] = await Promise.all([
    db
      .select()
      .from(folder)
      .where(and(eq(folder.workspaceId, ws.id), isNull(folder.deletedAt))),
    db.select().from(tag).where(eq(tag.workspaceId, ws.id)),
    db
      .select()
      .from(note)
      .where(and(eq(note.workspaceId, ws.id), isNull(note.deletedAt))),
    db
      .select({ noteId: noteTag.noteId, tagId: noteTag.tagId })
      .from(noteTag)
      .innerJoin(note, eq(noteTag.noteId, note.id))
      .where(eq(note.workspaceId, ws.id)),
  ]);

  const tagsByNote = new Map<string, string[]>();
  for (const nt of noteTags) {
    const arr = tagsByNote.get(nt.noteId) ?? [];
    arr.push(nt.tagId);
    tagsByNote.set(nt.noteId, arr);
  }

  return {
    exportedAt: new Date().toISOString(),
    format: 'nexus-portable-v1',
    workspace: { ...ws, role },
    folders,
    tags,
    notes: notes.map((n) => ({
      ...n,
      tagIds: tagsByNote.get(n.id) ?? [],
    })),
  };
}
