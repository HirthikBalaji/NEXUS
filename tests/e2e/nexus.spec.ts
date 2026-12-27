import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

test.describe('NEXUS Full End-to-End Workflows & Visual Audit', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('executes complete PKM lifecycle, offline sync, sharing permissions, XSS checks, and captures audit screenshots', async ({
    page,
    context,
    browser,
  }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected network errors induced intentionally during offline simulation or 403 negative test
        if (!text.includes('ERR_INTERNET_DISCONNECTED') && !text.includes('status of 403') && !text.includes('status of 404')) {
          runtimeErrors.push(`console.error: ${text}`);
        }
      }
    });

    // 1. Onboarding / Auth Screen
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByText('Welcome back to NEXUS')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-onboarding.png') });

    // 2. Register new user -> auto-provisions empty Personal workspace
    await page.click('text=Create Account');
    const email = `e2e-${Date.now()}@example.com`;
    await page.fill('#auth-name', 'Sushmita');
    await page.fill('#auth-email', email);
    await page.fill('#auth-password', 'StrongPass123!');
    await page.click('button[type="submit"]');

    await expect(page.getByText('No notes here')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-empty-workspace.png') });

    // 3. Create Folder
    await page.click('button[aria-label="Create root folder"]');
    const folderInput = page.locator('input[placeholder="Folder name…"]');
    await folderInput.fill('Architecture');
    await folderInput.press('Enter');
    const sidebar = page.locator('aside[aria-label="Workspace navigation"]');
    await expect(sidebar.getByRole('button', { name: 'Architecture', exact: true })).toBeVisible();

    // 4. Create first note ("Design Notes") & edit Markdown including XSS attempt + wiki-link
    await page.click('button[aria-label="New note"]');
    const titleInput = page.locator('input[aria-label="Note title"]');
    await titleInput.fill('Design Notes');

    const cmContent = page.locator('.cm-content');
    await cmContent.click();
    await page.keyboard.type(
      'Core architecture notes.\n\nSee [[Target Specification]] for details.\n\n<script>window.__xss=1</script>\n[bad](javascript:alert(1))\n\n- [x] Persisted to D1'
    );

    // Wait for autosave to complete
    await expect(page.locator('header').getByText('Saved')).toBeVisible({ timeout: 8_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-note-editing.png') });

    // 5. Refresh browser and verify note persists in D1
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('input[aria-label="Note title"]')).toHaveValue('Design Notes', {
      timeout: 10_000,
    });
    await expect(page.locator('.cm-content')).toContainText('Core architecture notes.');

    // 6. Split preview & verify XSS did not execute and wiki-link renders
    await page.click('button[aria-label="Split Preview"]');
    await expect(page.locator('.nexus-prose')).toContainText('Target Specification');
    const xssFlag = await page.evaluate(() => (window as any).__xss ?? null);
    expect(xssFlag).toBeNull();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-split-preview.png') });

    // Switch back to Edit mode
    await page.click('button[aria-label="Markdown Edit"]');

    // 7. Open Inspector, move note to folder, create & assign tag, snapshot version
    await page.click('button[aria-label="Toggle inspector"]');
    await page.selectOption('select[aria-label="Note folder"]', { label: 'Architecture' });
    await page.fill('input[placeholder="Add tag…"]', 'systems');
    await page.keyboard.press('Enter');
    await expect(page.locator('aside[aria-label="Note inspector"]').getByText('systems')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-note-inspector.png') });

    // Click Architecture folder in sidebar to confirm folder navigation
    await sidebar.getByRole('button', { name: 'Architecture', exact: true }).click();
    await expect(page.locator('section[aria-label="Notes list"]')).toContainText('Design Notes');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-folder-navigation.png') });

    // 8. Click wiki-link in preview to create "Target Specification" & verify backlink!
    await page.click('button[aria-label="Live Preview"]');
    await page.locator('.nexus-prose button', { hasText: 'Target Specification' }).click();
    await expect(page.locator('input[aria-label="Note title"]')).toHaveValue('Target Specification');
    await page.click('button:has-text("Links")');
    await expect(page.locator('aside[aria-label="Note inspector"]')).toContainText('Design Notes');

    // Switch to Markdown Edit on Target Specification
    await page.click('button[aria-label="Markdown Edit"]');
    await page.locator('.cm-content').click();
    await page.keyboard.type('Detailed specification for offline-first sync.');
    await expect(page.locator('header').getByText('Saved')).toBeVisible({ timeout: 8_000 });

    // 9. Search for note via FTS5 Search view
    await sidebar.getByRole('button', { name: 'Search', exact: true }).click();
    await page.fill('input[aria-label="Full text search input"]', 'specification');
    await expect(page.getByText('Target Specification').first()).toBeVisible({ timeout: 6_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-search-results.png') });

    // Return to All Notes via Command Palette (Cmd/Ctrl + K)
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.locator('input[aria-label="Command palette search"]')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-command-palette.png') });
    await page.fill('input[aria-label="Command palette search"]', 'Design Notes');
    await page.keyboard.press('Enter');
    await expect(page.locator('input[aria-label="Note title"]')).toHaveValue('Design Notes');

    // 10. Share read-only note, verify anonymous access cannot edit, then revoke
    await page.click('button[aria-label="Share note"]');
    await page.click('button:has-text("Create Share Link")');
    const shareUrlInput = page.locator('input[readonly]');
    await expect(shareUrlInput).toBeVisible({ timeout: 8_000 });
    const shareUrl = await shareUrlInput.inputValue();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-share-dialog.png') });

    // Open anonymous incognito context to test read-only share
    const anonCtx = await browser.newContext();
    const anonPage = await anonCtx.newPage();
    await anonPage.goto(shareUrl, { waitUntil: 'networkidle' });
    await expect(anonPage.getByText('Read-only share')).toBeVisible();
    await expect(anonPage.locator('h1')).toHaveText('Design Notes');
    // Attempt server-side edit on read-only share token -> must return 403
    const token = shareUrl.split('/share/')[1]!;
    const roPatchStatus = await anonPage.evaluate(async (tok) => {
      const r = await fetch(`/api/shares/${tok}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Tampered' }),
      });
      return r.status;
    }, token);
    expect(roPatchStatus).toBe(403);

    // Revoke share link in owner dialog -> anonymous reload shows unavailable
    await page.click('button[aria-label="Revoke share link"]');
    await page.waitForTimeout(300);
    await anonPage.reload({ waitUntil: 'networkidle' });
    await expect(anonPage.getByText('Share link unavailable')).toBeVisible();
    await anonCtx.close();

    // Close Share dialog
    await page.click('button[aria-label="Close dialog"]');

    // 11. Light vs Dark theme screenshots (currently Light)
    await page.click('button[aria-label="Toggle inspector"]'); // close inspector for clean full editor shot
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11-light-theme.png') });

    // Switch to Dark theme via Command Palette
    await page.keyboard.press('ControlOrMeta+k');
    await page.fill('input[aria-label="Command palette search"]', 'Switch Theme: Dark');
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10-dark-theme.png') });

    // 12. Soft delete & restore a note
    await page.click('button[aria-label="More note actions"]');
    await page.click('text=Move to Trash');
    await sidebar.getByRole('button', { name: /^Trash/ }).click();
    await expect(page.getByText('Design Notes').first()).toBeVisible();
    await page.click('button:has-text("Restore note")');
    await sidebar.getByRole('button', { name: 'All Notes', exact: true }).click();
    await expect(page.getByText('Design Notes').first()).toBeVisible();
    await expect(page.locator('header').getByText('Saved')).toBeVisible({ timeout: 8_000 });

    // 13. Offline edit -> Reconnect -> Verify synchronization
    await context.setOffline(true);
    await page.locator('.cm-content').click();
    await page.keyboard.type('\n\nOffline addition queued cleanly.');
    await expect(page.locator('header').getByText(/^Offline/)).toBeVisible({ timeout: 8_000 });

    await context.setOffline(false);
    await expect(page.locator('header').getByText('Saved')).toBeVisible({ timeout: 12_000 });

    // Reload online to confirm offline edit landed in D1
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.cm-content')).toContainText('Offline addition queued cleanly.', {
      timeout: 10_000,
    });

    // 14. Mobile layout screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12-mobile-layout.png') });

    // Reset viewport & Log out -> verify protected data inaccessible
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click('button:has-text("Sushmita")');
    await page.click('text=Sign out');
    await expect(page.getByText('Welcome back to NEXUS')).toBeVisible({ timeout: 8_000 });
    expect(runtimeErrors).toEqual([]);
    const unauthRes = await page.request.get('/api/workspaces');
    expect(unauthRes.status()).toBe(401);
  });
});
