# MASTER BUILD PROMPT — NEXUS
## A beautifully designed, zero-cost, cloud-native personal knowledge management system

You are the principal software architect, product designer, senior frontend engineer, backend engineer, database architect, security engineer, and QA lead responsible for building **NEXUS** end-to-end.

Your task is to plan, design, implement, test, and deploy a production-quality knowledge management application called **NEXUS**.

Do not just generate a prototype, static dashboard, landing page, or collection of disconnected components. Build a functional, persistent, secure application with a polished user experience.

The most important product requirement is:

**NEXUS must feel like home.**

When users open it, they should feel comfortable spending hours writing, organizing, connecting, and discovering their thoughts. It should feel as carefully designed as a great macOS productivity application: calm, elegant, familiar, intuitive, responsive, and exceptionally polished.

---

# 1. PRODUCT VISION

### Product name
NEXUS

### Product category
Personal knowledge management (PKM), Markdown notes, knowledge graph, and collaborative workspace.

### Product philosophy
- Your thoughts belong to you.
- Writing should feel effortless.
- Information should be easy to organize and retrieve.
- Notes should connect naturally.
- The interface should never compete with the content.
- Your data should remain portable and exportable.
- Personal use should work independently of collaboration features.
- The application should be usable without paying for any service.

### Intended users
1. Individuals who want a personal knowledge base.
2. Students and researchers managing notes, projects, and references.
3. Developers maintaining technical documentation.
4. Small teams that selectively share notes and workspaces.

### Product personality
- Minimal
- Warm
- Refined
- Thoughtful
- Professional
- Quietly powerful
- Personal rather than corporate

Avoid the appearance of a generic AI SaaS dashboard.

Do not make NEXUS look like a clone of Notion, Linear, or a generic admin template. It should have its own recognizable identity.

---

# 2. NON-NEGOTIABLE CONSTRAINTS

## ZERO-RUPEE BUDGET

The user has absolutely no budget.

Every architectural, infrastructure, and product decision must respect this constraint.

Allowed:
- Cloudflare Workers Free
- Cloudflare D1 Free
- Cloudflare R2 only if it can be used without subscribing or entering payment details
- Free workers.dev deployment address
- GitHub Free
- Open-source libraries
- Browser-native APIs
- Local development tools
- IndexedDB
- Free, self-hosted-compatible authentication libraries
- Cloudflare Turnstile Free

Strictly prohibited:
- VPS
- Paid hosting
- Paid domains
- Paid databases
- Paid email delivery
- Paid authentication
- Paid AI APIs
- Paid monitoring services
- Services that require a paid subscription
- Automatic upgrades to paid plans
- Any architecture that silently introduces billing

Do not recommend upgrading a service to a paid plan.

If a service requires payment details to activate a feature, skip that feature and implement an alternative.

Do not promise unlimited free usage. Design for free-tier limits and implement graceful handling of quota exhaustion.

If Cloudflare limits are reached, show an understandable error and preserve locally stored user data. Never silently migrate to a paid service.

### Important implementation decision
NEXUS must remain functional as a text-first knowledge management application even if R2 is unavailable.

Store note content and metadata in D1. Use browser-local storage for temporary attachments if necessary. Add R2-backed attachments only after confirming the account can use R2 without payment setup.

Email verification and email-based password recovery must not block MVP functionality. Do not pretend email delivery works without an actual configured sender.

---

# 3. TECHNOLOGY STACK

Use a TypeScript-first monorepo.

## Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Radix UI primitives
- Lucide React icons
- Zustand for application state
- React Router
- CodeMirror 6 for Markdown editing
- React Markdown
- remark-gfm
- Dexie.js for IndexedDB
- Zod for validation

## Backend
- Cloudflare Workers
- Hono
- TypeScript
- Drizzle ORM
- Better Auth
- Cloudflare D1
- Cloudflare R2, conditionally
- SQLite FTS5 for full-text search

## Infrastructure
- Cloudflare Workers Free
- Cloudflare D1 Free
- GitHub Free
- Wrangler CLI
- workers.dev subdomain

## Application capabilities
- Progressive Web App
- Offline-first local cache
- Responsive layout
- Markdown import/export
- Keyboard shortcuts
- Local autosave
- Cloud synchronization

Do not introduce unnecessary libraries. Keep the dependency tree manageable.

Verify current library APIs and compatibility before implementing integrations. Never invent methods or configuration options.

---

# 4. DESIGN DIRECTION — MACOS-INSPIRED EXPERIENCE

This is the most important part of the project.

Design NEXUS as a web application inspired by the clarity, material hierarchy, and interaction quality of macOS.

Use Apple Human Interface Guidelines as design inspiration:

https://developer.apple.com/design/human-interface-guidelines/designing-for-macos

https://developer.apple.com/design/human-interface-guidelines/layout

https://developer.apple.com/design/human-interface-guidelines/materials

https://developer.apple.com/design/human-interface-guidelines/typography

https://developer.apple.com/design/human-interface-guidelines/color

https://developer.apple.com/design/resources/

Do not copy Apple's proprietary application interfaces, icons, or assets. Create an original NEXUS identity.

## 4.1 Overall aesthetic

The application should feel:
- Spacious, but not wasteful.
- Minimal, but not empty.
- Detailed, but not cluttered.
- Soft, but not childish.
- Elegant, but not overdecorated.
- Familiar, but not derivative.

Use a restrained visual system.

Avoid:
- Excessive gradients.
- Huge rounded cards everywhere.
- Excessive shadows.
- Bright neon colors.
- Too many accent colors.
- Unnecessary glassmorphism.
- Excessive animations.
- Dashboard-style metric cards.
- Unnecessary borders around every element.
- Random icons and emoji in the main interface.

## 4.2 Visual design system

Create a centralized design-token system.

### Typography
Use a native system font stack:

`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`

Use readable typography throughout.

Suggested hierarchy:
- App title: 15–17px semibold.
- Main page title: 26–32px semibold.
- Note title: 30–38px depending on available width.
- Body: 15–17px.
- Secondary text: 12–13px.
- Metadata: 11–12px.
- Code: system monospace stack.

Use comfortable line heights.

The editor should be optimized for long-form reading and writing, not compact dashboard density.

### Colors

Create both light and dark themes.

Dark theme:
- Background: deep charcoal, not pure black everywhere.
- Sidebar: slightly differentiated charcoal surface.
- Main editor: comfortable dark surface.
- Primary text: soft white.
- Secondary text: muted gray.
- Borders: subtle neutral separators.
- Accent: restrained blue or another single NEXUS brand accent.

Light theme:
- Warm off-white background.
- White or slightly tinted content surfaces.
- Dark readable typography.
- Soft gray separators.
- Same restrained accent color.

Define semantic tokens:
- background
- foreground
- surface
- surface-secondary
- sidebar
- border
- muted
- muted-foreground
- accent
- accent-foreground
- destructive
- success
- warning
- focus-ring

Never scatter hardcoded colors throughout components.

Support:
- Light mode
- Dark mode
- System preference

Persist the user's theme preference.

### Materials and surfaces
Use translucent surfaces selectively for:
- Command palette.
- Floating popovers.
- Context menus.
- Small toolbar elements.

Use solid, readable surfaces for:
- Main editor.
- Note lists.
- Sidebar content.
- Long-form text.

The content must remain legible regardless of background.

### Shape language
- Subtle rounded corners.
- Consistent spacing.
- Soft separators.
- Carefully aligned icons.
- Predictable hover and active states.
- Avoid exaggerated pill-shaped controls.

### Icons
Use Lucide React consistently.

Recommended icon choices:
- Search
- PanelLeft
- Plus
- FileText
- Folder
- Tag
- Clock
- Star
- Archive
- Trash2
- Share2
- Link
- Settings
- Command
- MoreHorizontal
- ChevronRight
- Cloud
- Check
- Sun
- Moon

Use one consistent icon size system.

Do not use emoji as a replacement for interface icons.

---

# 5. APPLICATION LAYOUT

Build a desktop-first three-region application layout that adapts gracefully to smaller screens.

## 5.1 Main application shell

The main application should have:

1. Left navigation sidebar.
2. Main content/editor region.
3. Optional contextual inspector panel.

The inspector must be collapsible.

The sidebar must be resizable or have sensible width controls.

The editor should receive most of the available space.

Remember: this is a knowledge management app, not an admin dashboard.

## 5.2 Sidebar

Design a refined macOS-inspired sidebar.

Top section:
- NEXUS logo and wordmark.
- Workspace selector.
- Collapse sidebar control.

Navigation:
- All Notes
- Quick Notes
- Favorites
- Recently Edited
- Graph
- Search

Folder section:
- Expandable folder tree.
- Nested folders.
- Create folder.
- Rename folder.
- Delete folder.
- Drag-and-drop organization if feasible.

Tag section:
- User-created tags.
- Tag colors.
- Filter notes by tag.

Bottom section:
- Trash
- Settings
- User profile
- Sync status

The sidebar must:
- Support collapse/expand.
- Remember its state.
- Have subtle hover feedback.
- Display active navigation clearly.
- Support context menus.
- Support keyboard navigation.

Avoid making the sidebar excessively wide.

## 5.3 Top toolbar

The top toolbar should contain:
- Sidebar toggle.
- Current workspace or breadcrumb.
- Current note title or page title.
- Global search.
- Create note.
- Share action when applicable.
- More actions menu.
- Profile/settings access.

Keep the toolbar clean.

Do not expose every possible action simultaneously.

Use contextual menus for secondary actions.

## 5.4 Main editor

The editor is the heart of NEXUS.

Implement a hybrid Markdown editor with:
- Editable Markdown source.
- Live preview.
- Split view.
- Writing mode.
- Reading mode.

The editor must support:
- Headings.
- Bold.
- Italic.
- Strikethrough.
- Inline code.
- Code blocks with syntax highlighting.
- Ordered lists.
- Unordered lists.
- Checklists.
- Blockquotes.
- Tables.
- Links.
- Images.
- Horizontal rules.
- Markdown shortcuts.
- Wiki-style links.
- Frontmatter where appropriate.

Provide a small, contextual formatting toolbar.

Do not turn the editor into a complicated word processor.

### Editor experience
- Comfortable maximum reading width.
- Consistent vertical rhythm.
- Clear heading hierarchy.
- Beautiful code blocks.
- Readable tables.
- Minimal distraction.
- Smooth cursor and selection behavior.
- No unnecessary editor chrome.

### Autosave
- Debounce saves.
- Show saving, saved, and failed states.
- Never discard unsaved text.
- Save locally immediately.
- Synchronize with the backend.
- Recover unsaved drafts after refresh or temporary network failure.

The user must never have to wonder whether their note was saved.

## 5.5 Contextual inspector

An optional right-hand panel can display:
- Note metadata.
- Created date.
- Last edited date.
- Tags.
- Backlinks.
- Outgoing links.
- Word count.
- Character count.
- Reading time.
- Note history.
- Sharing permissions.

This panel must be hideable.

Do not keep it open by default if it reduces editor space.

---

# 6. IMPORTANT UI COMPONENTS

Build these as reusable components.

### Navigation
- AppSidebar
- WorkspaceSwitcher
- SidebarSection
- FolderTree
- FolderTreeItem
- TagList
- UserMenu
- Breadcrumbs

### Editor
- MarkdownEditor
- EditorToolbar
- EditorModeSwitcher
- EditorStatus
- NoteTitleInput
- MarkdownPreview
- CodeBlock
- TableRenderer

### Notes
- NoteList
- NoteListItem
- NoteCard
- NoteContextMenu
- NoteMetadata
- NoteProperties
- NoteHistory

### Search
- GlobalSearch
- CommandPalette
- SearchResults
- SearchFilters
- SearchHighlight

### Sharing
- ShareDialog
- ShareLink
- PermissionSelector
- SharedWorkspaceMembers

### General UI
- Modal
- Popover
- Tooltip
- ContextMenu
- DropdownMenu
- Toast
- Skeleton
- EmptyState
- ErrorState
- ConfirmationDialog

Use shadcn/ui and Radix primitives where appropriate.

Do not implement every component independently if a well-maintained primitive already exists.

---

# 7. COMMAND PALETTE — A CORE FEATURE

Implement a global command palette inspired by macOS Spotlight and application command menus.

Keyboard shortcut:
- Cmd + K on macOS.
- Ctrl + K elsewhere.

Features:
- Search notes.
- Create note.
- Create folder.
- Navigate to a workspace.
- Open settings.
- Switch theme.
- Toggle sidebar.
- Open graph.
- Export notes.
- Open recently edited notes.

The palette must:
- Open quickly.
- Have a clear search field.
- Group actions logically.
- Show keyboard hints.
- Support arrow-key navigation.
- Support Enter to execute.
- Support Escape to close.
- Highlight matching text.

It should feel fast and polished.

---

# 8. PRODUCT FEATURES

Implement features in milestone order. Do not attempt to build everything simultaneously.

## MVP FEATURES

### 8.1 Authentication
- Email/password registration.
- Login.
- Logout.
- Session management.
- Protected routes.
- User profile.
- Secure password hashing through the authentication library.

Use Better Auth with a correctly configured D1-compatible adapter.

Do not assume a direct D1 connection works without the required adapter.

Generate authentication schema using the official Better Auth tooling and verify the generated migration.

Email verification must not be required for the zero-cost MVP because no email delivery service is configured.

Do not implement fake email verification.

### 8.2 Personal workspace
Every new user receives a personal workspace.

Features:
- Create workspace.
- Rename workspace.
- Workspace ownership.
- Personal workspace isolation.
- Workspace membership model for future collaboration.

### 8.3 Notes
- Create.
- Read.
- Update.
- Delete.
- Restore.
- Duplicate.
- Pin.
- Favorite.
- Archive.
- Rename.
- Move between folders.
- Search.
- Sort.

Each note should have:
- UUID.
- Title.
- Markdown content.
- Workspace ID.
- Folder ID.
- Created timestamp.
- Updated timestamp.
- Creator ID.
- Revision number.
- Archived status.
- Deleted timestamp.

### 8.4 Folders
- Create nested folders.
- Rename.
- Delete.
- Move.
- Expand/collapse.
- Validate that parent and child folders belong to the same workspace.

### 8.5 Tags
- Create tags.
- Rename tags.
- Assign multiple tags to notes.
- Remove tags.
- Filter notes by tags.

### 8.6 Wiki links and backlinks
Support links such as:

`[[My Research Notes]]`

Features:
- Autocomplete note names.
- Resolve internal links.
- Display backlinks.
- Show outgoing links.
- Handle renamed or deleted targets gracefully.

### 8.7 Search
Use SQLite FTS5 in D1.

Search:
- Titles.
- Note content.
- Tags where practical.

Provide:
- Highlighted matches.
- Search filters.
- Recently searched items where useful.
- Fast keyboard access.

### 8.8 Note history
Store previous note revisions.

Features:
- Revision list.
- View previous revision.
- Restore revision.
- Display timestamps.
- Avoid creating unnecessary duplicate versions for every keystroke.

### 8.9 Sharing
Support selective sharing.

A user can share an individual note with a read-only or editable link.

Requirements:
- Random, unguessable share tokens.
- Store only token hashes.
- Optional expiry.
- Revocation.
- Read-only permissions enforced server-side.
- Share-link access must never expose an entire workspace accidentally.

### 8.10 Offline support
Use IndexedDB and Dexie.

Requirements:
- Cache notes locally.
- Allow editing while offline.
- Queue pending changes.
- Retry synchronization.
- Handle conflicts.
- Preserve unsynchronized content.
- Display connection and synchronization state.

For the first implementation, use revision-based optimistic concurrency.

Do not implement CRDT collaboration yet.

---

# 9. DATABASE ARCHITECTURE

Use Cloudflare D1 with Drizzle ORM.

Design migrations for the following application tables:

1. workspace
2. workspace_member
3. folder
4. note
5. tag
6. note_tag
7. note_link
8. note_version
9. note_share
10. attachment
11. device
12. sync_operation

Better Auth owns its authentication-related tables. Generate them using the appropriate Better Auth tooling rather than manually guessing their schema.

### Database rules
- UUID primary keys.
- Foreign keys.
- Unique constraints.
- Useful indexes.
- Millisecond timestamps.
- Proper deletion semantics.
- Workspace ownership checks.
- Transactional operations where supported.

Validate relationships across workspaces. A folder in one workspace must not become a parent of a folder in another workspace.

Keep note versions associated with their original notes.

Do not store large attachments directly in D1.

Use R2 only if the free-account setup permits it without payment details.

Create a dedicated migrations directory.

Never make production schema changes without migrations.

---

# 10. BACKEND ARCHITECTURE

Use Hono on Cloudflare Workers.

Organize backend code into:

- Routes
- Middleware
- Services
- Database queries
- Authentication
- Validation
- Error handling
- Shared types

Suggested API endpoints:

### Authentication
`/api/auth/*`

### Workspaces
`GET /api/workspaces`
`POST /api/workspaces`
`GET /api/workspaces/:id`
`PATCH /api/workspaces/:id`
`DELETE /api/workspaces/:id`

### Notes
`GET /api/notes`
`POST /api/notes`
`GET /api/notes/:id`
`PATCH /api/notes/:id`
`DELETE /api/notes/:id`
`POST /api/notes/:id/restore`
`POST /api/notes/:id/duplicate`

### Folders
`GET /api/folders`
`POST /api/folders`
`PATCH /api/folders/:id`
`DELETE /api/folders/:id`

### Tags
`GET /api/tags`
`POST /api/tags`
`PATCH /api/tags/:id`
`DELETE /api/tags/:id`

### Search
`GET /api/search?q=`

### Sharing
`POST /api/notes/:id/share`
`GET /api/shares/:token`
`DELETE /api/shares/:id`

### History
`GET /api/notes/:id/versions`
`POST /api/notes/:id/restore-version`

### Sync
`POST /api/sync`
`GET /api/sync/status`

### Health
`GET /api/health`

Use Zod to validate all inputs.

Use centralized error handling.

Do not trust workspace IDs, user IDs, note IDs, or permissions supplied by the client without authorization checks.

Every note operation must verify that the authenticated user has access to the relevant workspace.

Implement:
- Authentication middleware.
- Authorization middleware.
- Rate limiting where practical.
- Input validation.
- Consistent error responses.
- Safe handling of Markdown and rendered HTML.

---

# 11. RECOMMENDED REPOSITORY STRUCTURE

Build a maintainable monorepo:

```text
nexus-cloud/
├── apps/
│   ├── web/
│   │   ├── public/
│   │   └── src/
│   │       ├── app/
│   │       ├── components/
│   │       │   ├── editor/
│   │       │   ├── layout/
│   │       │   ├── notes/
│   │       │   ├── search/
│   │       │   ├── sharing/
│   │       │   └── ui/
│   │       ├── features/
│   │       │   ├── auth/
│   │       │   ├── workspaces/
│   │       │   ├── notes/
│   │       │   ├── folders/
│   │       │   ├── tags/
│   │       │   ├── search/
│   │       │   ├── graph/
│   │       │   ├── sharing/
│   │       │   └── settings/
│   │       ├── hooks/
│   │       ├── lib/
│   │       ├── stores/
│   │       ├── styles/
│   │       └── main.tsx
│   │
│   └── api/
│       └── src/
│           ├── index.ts
│           ├── app.ts
│           ├── env.ts
│           ├── auth/
│           ├── middleware/
│           ├── routes/
│           ├── services/
│           ├── db/
│           └── utils/
│
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/
│           ├── types/
│           ├── constants/
│           └── index.ts
│
├── migrations/
├── scripts/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── .dev.vars.example
├── .gitignore
├── package.json
├── tsconfig.json
├── wrangler.jsonc
└── README.md
```

You may refine the structure if necessary, but preserve clear separation between frontend, backend, and shared code.

---

# 12. UI/UX REFERENCE LIBRARY

Use these references to guide implementation.

Do not copy them blindly. Study their design patterns and adapt them to NEXUS.

### Apple design references
- macOS Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/designing-for-macos
- Apple Design Resources: https://developer.apple.com/design/resources/
- Apple typography: https://developer.apple.com/design/human-interface-guidelines/typography
- Apple materials: https://developer.apple.com/design/human-interface-guidelines/materials

### UI component libraries
- shadcn/ui: https://ui.shadcn.com/
- Radix UI: https://www.radix-ui.com/primitives
- Tailwind CSS: https://tailwindcss.com/
- Lucide Icons: https://lucide.dev/icons/

### Interaction inspiration
- Linear: https://linear.app/
- Obsidian: https://obsidian.md/
- Apple Notes: https://www.apple.com/ios/notes/
- Raycast: https://www.raycast.com/

### Editor
- CodeMirror: https://codemirror.net/
- React Markdown: https://github.com/remarkjs/react-markdown

### Useful interaction patterns to study
- Spotlight-style command palette.
- Finder-style hierarchical navigation.
- Notes-style distraction-free writing.
- Linear-style keyboard-first interactions.
- Obsidian-style backlinks and knowledge graph.

Do not add unnecessary dependencies just because a reference uses them.

---

# 13. MILESTONES AND IMPLEMENTATION ORDER

Follow this sequence strictly.

Do not jump ahead before the current milestone works.

## MILESTONE 0 — Product foundation

Deliver:
- Confirmed architecture.
- Repository structure.
- Dependency plan.
- Database entity relationship diagram.
- UI component inventory.
- Design tokens.
- Development instructions.

Acceptance criteria:
- All technology choices comply with zero-cost requirements.
- No paid dependencies.
- No unnecessary infrastructure.
- Clear implementation sequence.

## MILESTONE 1 — Visual foundation and application shell

Build:
- React/Vite application.
- Tailwind configuration.
- Design tokens.
- Light and dark themes.
- Responsive application shell.
- Sidebar.
- Toolbar.
- Main editor placeholder.
- Reusable UI primitives.
- Command palette shell.

Acceptance criteria:
- Looks polished before backend integration.
- All main navigation elements work.
- Responsive behavior works.
- Theme preference persists.
- No broken buttons.
- No placeholder dashboard cards.

**Visual quality is a release blocker.**

## MILESTONE 2 — Cloudflare foundation

Build:
- Hono Worker.
- Wrangler configuration.
- D1 database.
- Drizzle setup.
- Database migrations.
- Health endpoint.
- Local development configuration.

Acceptance criteria:
- Worker starts locally.
- D1 migrations run.
- Health endpoint works.
- Secrets are not committed.
- Deployment uses only free-tier services.

## MILESTONE 3 — Authentication and workspace

Build:
- Better Auth integration.
- Registration.
- Login.
- Logout.
- Protected routes.
- User sessions.
- Personal workspace creation.
- Workspace isolation.

Acceptance criteria:
- Users cannot access another user's notes.
- Unauthenticated users cannot access protected APIs.
- Session behavior works after refresh.
- No email delivery dependency.

## MILESTONE 4 — Notes and Markdown editor

Build:
- CRUD APIs.
- Note list.
- Create note.
- Edit note.
- Rename note.
- Markdown editor.
- Live preview.
- Split view.
- Autosave.
- Save status.

Acceptance criteria:
- A user can create, edit, refresh, and reopen a note.
- Content persists in D1.
- No lost text during navigation.
- Markdown renders correctly.
- Keyboard shortcuts work.

## MILESTONE 5 — Organization and discovery

Build:
- Nested folders.
- Tags.
- Favorites.
- Recently edited.
- Archive.
- Trash.
- Wiki links.
- Backlinks.
- FTS5 search.

Acceptance criteria:
- Folder operations preserve workspace consistency.
- Tag filtering works.
- Wiki links resolve correctly.
- Search returns relevant results.
- Deleted notes can be restored.

## MILESTONE 6 — Sharing and permissions

Build:
- Share dialog.
- Read-only share.
- Editable share.
- Expiration.
- Revocation.
- Secure token handling.

Acceptance criteria:
- Read-only links cannot edit notes through any API.
- Revoked links stop working.
- Expired links stop working.
- Share links cannot expose unrelated notes.

## MILESTONE 7 — Offline-first and synchronization

Build:
- IndexedDB.
- Local note cache.
- Offline editing.
- Sync queue.
- Retry mechanism.
- Revision conflict detection.
- Conflict resolution interface.

Acceptance criteria:
- Notes remain accessible offline after being cached.
- Changes synchronize after reconnection.
- Conflicting edits are not silently overwritten.
- Unsynchronized content is preserved.

## MILESTONE 8 — History and polish

Build:
- Note history.
- Restore previous revision.
- Keyboard shortcuts.
- Context menus.
- Tooltips.
- Empty states.
- Loading states.
- Error states.
- Responsive refinements.
- PWA installation support.

Acceptance criteria:
- Main workflows work without mouse-only interactions.
- All controls have meaningful labels.
- Loading and error states are polished.
- The app is usable on laptop and mobile screens.

## MILESTONE 9 — Security, QA, and deployment

Build:
- Unit tests.
- API integration tests.
- End-to-end tests.
- Authorization tests.
- Markdown rendering security tests.
- Responsive tests.
- Production build.
- Cloudflare deployment.
- README and operating instructions.

Acceptance criteria:
- No critical authorization vulnerabilities.
- No obvious XSS through Markdown rendering.
- No committed secrets.
- No TypeScript errors.
- No broken primary workflows.
- Production URL works.
- Deployment stays within free-tier constraints.

---

# 14. FUTURE FEATURES — DO NOT BLOCK THE MVP

Keep the architecture extensible, but do not implement these before the core application works.

Potential future features:
- Interactive knowledge graph.
- Daily notes.
- Templates.
- Advanced graph filters.
- Research citation management.
- AI-powered note search.
- Local/browser-based AI assistance.
- Real-time collaboration.
- Collaborative cursors.
- Advanced version branching.
- Public publishing.
- Import from Obsidian.
- Export to Markdown ZIP.
- Mobile-specific improvements.

Avoid Durable Objects, Vectorize, Queues, Workers AI, and complex CRDT infrastructure in the MVP unless a verified free implementation is available and necessary.

Never sacrifice reliability of the core note editor for experimental features.

---

# 15. SECURITY AND DATA OWNERSHIP

Security is not optional.

Implement:
- Server-side authorization on every protected resource.
- Workspace membership validation.
- Secure session handling.
- Secure password hashing through Better Auth.
- Input validation.
- Safe Markdown rendering.
- Share token hashing.
- Rate limiting where practical.
- Protection against insecure direct object references.
- Safe error messages.
- No secrets in frontend code.
- No sensitive content in application logs.

Data ownership:
- Users must be able to export their notes.
- Provide Markdown export.
- Provide workspace export.
- Preserve attachments where available.
- Do not make data dependent on a proprietary format.

A user's notes must not disappear if cloud synchronization fails.

---

# 16. TESTING REQUIREMENTS

Test real user workflows, not only individual functions.

Required scenarios:

1. Register a new user.
2. Log in.
3. Create a note.
4. Edit Markdown.
5. Refresh the browser.
6. Verify the note persists.
7. Create a folder.
8. Move a note.
9. Create and assign tags.
10. Search for a note.
11. Create a wiki link.
12. Verify backlinks.
13. Delete and restore a note.
14. Share a read-only note.
15. Attempt to edit a read-only note.
16. Revoke a share link.
17. Disconnect the network.
18. Edit an offline note.
19. Reconnect.
20. Verify synchronization.
21. Log out.
22. Attempt to access protected data.

Also test:
- Light theme.
- Dark theme.
- Narrow desktop.
- Mobile width.
- Keyboard-only navigation.
- Empty database.
- Failed API request.
- D1 quota or availability error.

---

# 17. AGENTIC DEVELOPMENT WORKFLOW

You may use multiple coding agents, but maintain one source of truth.

Assign responsibilities:

### Agent 1 — Architect
- Repository architecture.
- Database design.
- Shared types.
- API contracts.
- Technical decisions.

### Agent 2 — Product designer
- UI design system.
- Application layout.
- Interaction patterns.
- Responsive behavior.
- Visual QA.

### Agent 3 — Frontend engineer
- React application.
- Editor.
- Sidebar.
- Search.
- Command palette.
- UI integration.

### Agent 4 — Backend engineer
- Cloudflare Worker.
- Hono routes.
- Better Auth.
- D1.
- Drizzle.
- Authorization.

### Agent 5 — QA/security engineer
- Test plans.
- API tests.
- Authorization tests.
- XSS tests.
- Responsive testing.
- Regression testing.

If the framework supports parallel agents, use them for independent tasks.

However:
- Do not let agents independently redefine the architecture.
- Do not let agents create conflicting database schemas.
- Do not let agents modify shared files without coordination.
- Establish API contracts before parallel frontend/backend implementation.
- Assign one agent as integration owner.
- Require each agent to report changed files, assumptions, tests, and unresolved issues.

The primary agent is responsible for integration and final correctness.

---

# 18. DEVELOPMENT RULES

Follow these rules throughout implementation.

1. First inspect the repository and understand its current state.
2. Never overwrite existing work without inspection.
3. Create a written implementation plan.
4. Work milestone by milestone.
5. Build actual functionality, not mock interactions.
6. Do not use hardcoded sample data as a substitute for persistence.
7. Do not leave buttons that do nothing.
8. Do not hide unfinished functionality behind fake success messages.
9. Do not create unnecessary abstractions.
10. Use strict TypeScript.
11. Use shared Zod schemas where appropriate.
12. Keep API contracts documented.
13. Use database migrations.
14. Test each milestone before moving on.
15. Fix errors instead of suppressing them.
16. Keep dependencies minimal.
17. Avoid unnecessary use of client-side global state.
18. Never expose server secrets to the browser.
19. Keep UI components reusable.
20. Ensure the app remains usable when the network is unavailable.

When a decision is unclear:
- Prefer the simplest maintainable solution.
- Preserve the zero-rupee requirement.
- Prioritize data safety.
- Prioritize usability.
- Avoid unnecessary complexity.

---

# 19. VISUAL QUALITY GATE

Before declaring the UI complete, perform a visual audit.

Ask:

- Does the application feel calm?
- Is the editor the main focus?
- Is the sidebar visually balanced?
- Are typography and spacing consistent?
- Are colors restrained?
- Does dark mode look genuinely designed?
- Does light mode look genuinely designed?
- Are hover states subtle?
- Are transitions smooth?
- Are empty states useful?
- Are menus and dialogs aligned?
- Does the interface work without a mouse?
- Does the application feel good on a 13–16 inch laptop?
- Does the interface remain useful on mobile?

Do not call the application polished just because it compiles.

Capture screenshots of:
1. First-time onboarding.
2. Empty workspace.
3. Normal note editing.
4. Split Markdown preview.
5. Search results.
6. Command palette.
7. Folder navigation.
8. Note inspector.
9. Share dialog.
10. Dark theme.
11. Light theme.
12. Mobile layout.

Review screenshots and fix visual inconsistencies.

---

# 20. REQUIRED DELIVERABLES

At the end of the project, provide:

1. Fully functional NEXUS application.
2. Complete source code.
3. Database migrations.
4. Authentication integration.
5. Cloudflare Worker backend.
6. Responsive React frontend.
7. Markdown editor.
8. Search and organization features.
9. Sharing and permission system.
10. Offline cache and synchronization.
11. Test suite.
12. Production deployment.
13. README.
14. Local setup instructions.
15. Deployment instructions.
16. Environment variable documentation.
17. Free-tier infrastructure documentation.
18. Known limitations.
19. Future roadmap.

Also provide:
- Architecture diagram.
- Database ER diagram.
- API endpoint documentation.
- Feature completion checklist.
- Security checklist.
- Screenshots of the final interface.

---

# 21. HOW TO START

Do not immediately generate the entire application in one enormous code dump.

Start with these actions:

### Step 1
Inspect the existing repository and available development environment.

### Step 2
Produce a concise architecture and implementation plan.

### Step 3
Confirm that every planned service can be used without payment or billing activation.

### Step 4
Define the database schema and API contracts.

### Step 5
Create the visual design system and application shell.

### Step 6
Implement and validate each milestone sequentially.

### Step 7
Run tests after each major integration.

### Step 8
Deploy using only the approved free infrastructure.

### Step 9
Perform the visual quality audit and security review.

### Step 10
Provide the final documentation and deployment URL.

## FINAL INSTRUCTION

Build NEXUS as if it were a serious product that you would be proud to use every single day.

Do not optimize for the number of features.

Optimize for:
1. A delightful writing experience.
2. Excellent visual design.
3. Reliable autosave.
4. Fast navigation.
5. Secure personal data.
6. Seamless organization.
7. Zero-cost operation.

**The editor must feel like a peaceful place to think. The sidebar must feel familiar. The entire application must feel coherent, intentional, and beautifully crafted.**

Do not stop after producing a plan or a mockup. Continue through implementation, integration, testing, and deployment, reporting progress and blockers at every milestone.

The final result should be a working, deployed, zero-rupee NEXUS application — not merely a design concept.