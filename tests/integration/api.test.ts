import { describe, expect, it } from 'vitest';

const BASE = process.env.NEXUS_API_URL || 'http://127.0.0.1:8787';

class SessionClient {
  private cookies = new Map<string, string>();

  private extractCookies(res: Response) {
    const getSetCookie = (res.headers as any).getSetCookie?.() as string[] | undefined;
    const rawList = getSetCookie ?? (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')!] : []);
    for (const raw of rawList) {
      const pair = raw.split(';')[0];
      if (!pair) continue;
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const key = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (val) {
        this.cookies.set(key, val);
      } else {
        this.cookies.delete(key);
      }
    }
  }

  async req(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set('Origin', BASE);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.cookies.size > 0) {
      headers.set(
        'Cookie',
        Array.from(this.cookies.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; ')
      );
    }
    const res = await fetch(`${BASE}${path}`, { ...init, headers });
    this.extractCookies(res);
    const text = await res.text();
    return {
      status: res.status,
      json: text ? JSON.parse(text) : null,
    };
  }
}

describe('NEXUS Backend Integration (D1 + Worker)', () => {
  it('verifies health, auth isolation, notes, wiki-links, folders, tags, FTS5, sharing, versions, and sync', async () => {
    const anon = new SessionClient();
    const health = await anon.req('/api/health');
    expect(health.status).toBe(200);
    expect(health.json.ok).toBe(true);

    const unauthNotes = await anon.req('/api/notes?workspaceId=ws-1');
    expect(unauthNotes.status).toBe(401);

    // Register User A & User B
    const alice = new SessionClient();
    const bob = new SessionClient();
    const ts = Date.now();
    const regA = await alice.req('/api/auth/sign-up/email', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alice',
        email: `alice-${ts}@example.com`,
        password: 'Password123!',
      }),
    });
    expect(regA.status).toBe(200);

    const regB = await bob.req('/api/auth/sign-up/email', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bob',
        email: `bob-${ts}@example.com`,
        password: 'Password123!',
      }),
    });
    expect(regB.status).toBe(200);

    const wsResA = await alice.req('/api/workspaces');
    expect(wsResA.status).toBe(200);
    const wsA = wsResA.json.workspaces[0];
    expect(wsA.isPersonal).toBe(true);

    const wsResB = await bob.req('/api/workspaces');
    const wsB = wsResB.json.workspaces[0];

    // Bob cannot access Alice's workspace
    const crossWs = await bob.req(`/api/workspaces/${wsA.id}`);
    expect(crossWs.status).toBe(403);

    // Create folders & test cycle + cross-workspace rejection
    const f1 = await alice.req('/api/folders', {
      method: 'POST',
      body: JSON.stringify({ workspaceId: wsA.id, name: 'Projects' }),
    });
    expect(f1.status).toBe(201);
    const f2 = await alice.req('/api/folders', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: wsA.id,
        name: 'Subproject',
        parentId: f1.json.folder.id,
      }),
    });
    expect(f2.status).toBe(201);

    // Cycle check: moving f1 under f2 must fail
    const cycleRes = await alice.req(`/api/folders/${f1.json.folder.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ parentId: f2.json.folder.id }),
    });
    expect(cycleRes.status).toBe(400);

    // Cross-workspace parent check
    const crossParent = await bob.req('/api/folders', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: wsB.id,
        name: 'Illegal',
        parentId: f1.json.folder.id,
      }),
    });
    expect(crossParent.status).toBe(400);

    // Tags
    const tagRes = await alice.req('/api/tags', {
      method: 'POST',
      body: JSON.stringify({ workspaceId: wsA.id, name: 'architecture', color: '#5B8DEF' }),
    });
    expect(tagRes.status).toBe(201);

    // Create Note 1 with unresolved wiki-link to Note 2
    const n1Res = await alice.req('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: wsA.id,
        folderId: f1.json.folder.id,
        title: 'Index Note',
        content: 'Overview referencing [[Target Concept]] and sqlite-fts5.',
        tagIds: [tagRes.json.tag.id],
      }),
    });
    expect(n1Res.status).toBe(201);
    const n1 = n1Res.json.note;

    // Create Note 2 ("Target Concept") -> must auto-resolve Note 1's wiki-link!
    const n2Res = await alice.req('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: wsA.id,
        title: 'Target Concept',
        content: 'Deep dive into distributed sync.',
      }),
    });
    expect(n2Res.status).toBe(201);
    const n2 = n2Res.json.note;

    const n2Detail = await alice.req(`/api/notes/${n2.id}`);
    expect(n2Detail.status).toBe(200);
    expect(n2Detail.json.note.backlinks).toHaveLength(1);
    expect(n2Detail.json.note.backlinks[0].id).toBe(n1.id);

    // Bob cannot read or mutate Alice's note
    expect((await bob.req(`/api/notes/${n1.id}`)).status).toBe(403);
    expect(
      (
        await bob.req(`/api/notes/${n1.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ title: 'Hacked' }),
        })
      ).status
    ).toBe(403);

    // Optimistic concurrency conflict check
    const conflictPatch = await alice.req(`/api/notes/${n1.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: 'Updated', expectedRevision: 999 }),
    });
    expect(conflictPatch.status).toBe(409);

    // FTS5 search including special characters safety
    const searchRes = await alice.req(
      `/api/search?workspaceId=${wsA.id}&q=${encodeURIComponent('sqlite-fts5 * "')}`
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.json.results.some((r: any) => r.noteId === n1.id)).toBe(true);

    // Soft delete & restore
    expect((await alice.req(`/api/notes/${n1.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await alice.req(`/api/notes/${n1.id}/restore`, { method: 'POST' })).status).toBe(200);

    // Sharing: read-only vs edit + revocation
    const roShare = await alice.req(`/api/notes/${n1.id}/share`, {
      method: 'POST',
      body: JSON.stringify({ permission: 'read' }),
    });
    expect(roShare.status).toBe(201);
    const roToken = roShare.json.token;

    const publicRo = await anon.req(`/api/shares/${roToken}`);
    expect(publicRo.status).toBe(200);
    expect(publicRo.json.note.id).toBe(n1.id);
    expect(publicRo.json.note.workspaceId).toBeUndefined(); // never leak workspace ID

    const attemptEditRo = await anon.req(`/api/shares/${roToken}`, {
      method: 'PATCH',
      body: JSON.stringify({ content: 'Illegal edit' }),
    });
    expect(attemptEditRo.status).toBe(403);

    // Revoke read-only share
    expect((await alice.req(`/api/shares/${roShare.json.share.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await anon.req(`/api/shares/${roToken}`)).status).toBe(404);

    // Editable share
    const rwShare = await alice.req(`/api/notes/${n1.id}/share`, {
      method: 'POST',
      body: JSON.stringify({ permission: 'edit' }),
    });
    expect(rwShare.status).toBe(201);
    const rwEdit = await anon.req(`/api/shares/${rwShare.json.token}`, {
      method: 'PATCH',
      body: JSON.stringify({ content: 'Edited cleanly via share link!' }),
    });
    expect(rwEdit.status).toBe(200);
    expect(rwEdit.json.note.content).toBe('Edited cleanly via share link!');

    // Version history & restore
    const versions = await alice.req(`/api/notes/${n1.id}/versions`);
    expect(versions.status).toBe(200);
    expect(versions.json.versions.length).toBeGreaterThanOrEqual(2);
    const oldestVer = versions.json.versions[versions.json.versions.length - 1];
    const restoredVer = await alice.req(`/api/notes/${n1.id}/restore-version`, {
      method: 'POST',
      body: JSON.stringify({ versionId: oldestVer.id }),
    });
    expect(restoredVer.status).toBe(200);
    expect(restoredVer.json.note.content).toContain('[[Target Concept]]');

    // Offline Sync batch idempotency & conflict
    const clientOpId = crypto.randomUUID();
    const sync1 = await alice.req('/api/sync', {
      method: 'POST',
      body: JSON.stringify({
        deviceId: 'dev-test-1',
        deviceName: 'Test Browser',
        workspaceId: wsA.id,
        operations: [
          {
            clientOpId,
            entityType: 'note',
            entityId: n2.id,
            operation: 'upsert',
            baseRevision: n2.revision,
            payload: { content: 'Synced offline edit' },
            clientTimestamp: Date.now(),
          },
        ],
      }),
    });
    expect(sync1.status).toBe(200);
    expect(sync1.json.appliedOpIds).toContain(clientOpId);
    expect(sync1.json.conflicts).toHaveLength(0);

    // Replay same clientOpId -> idempotent success, no double apply
    const syncReplay = await alice.req('/api/sync', {
      method: 'POST',
      body: JSON.stringify({
        deviceId: 'dev-test-1',
        deviceName: 'Test Browser',
        workspaceId: wsA.id,
        operations: [
          {
            clientOpId,
            entityType: 'note',
            entityId: n2.id,
            operation: 'upsert',
            baseRevision: n2.revision,
            payload: { content: 'Synced offline edit' },
            clientTimestamp: Date.now(),
          },
        ],
      }),
    });
    expect(syncReplay.status).toBe(200);
    expect(syncReplay.json.appliedOpIds).toContain(clientOpId);

    // Stale baseRevision -> conflict returned without silent overwrite
    const staleOpId = crypto.randomUUID();
    const syncConflict = await alice.req('/api/sync', {
      method: 'POST',
      body: JSON.stringify({
        deviceId: 'dev-test-1',
        deviceName: 'Test Browser',
        workspaceId: wsA.id,
        operations: [
          {
            clientOpId: staleOpId,
            entityType: 'note',
            entityId: n2.id,
            operation: 'upsert',
            baseRevision: 1,
            payload: { content: 'Conflicting edit' },
            clientTimestamp: Date.now(),
          },
        ],
      }),
    });
    expect(syncConflict.status).toBe(200);
    expect(syncConflict.json.conflicts).toHaveLength(1);
    expect(syncConflict.json.conflicts[0].serverRecord.content).toBe('Synced offline edit');
  }, 30_000);
});
