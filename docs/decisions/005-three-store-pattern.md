# ADR 005 — Three-Store Zustand Pattern

## Status
Accepted

## Date
2026-07-12

## Context
MONO needs global state management. The choice of how to structure state affects performance, debugging, and developer experience.

## Options Considered

### Option A: One Giant Store (Rejected)
Everything in one Zustand store.

**Problems:**
- Any state change triggers subscriptions in all components
- Hard to persist selectively (some state is session-only, some is persistent)
- Difficult to test in isolation
- Grows unwieldy as the app scales

### Option B: Redux / Redux Toolkit (Rejected)
The industry-standard approach.

**Problems:**
- Too much boilerplate for this scale
- Thunks or Sagas required for async
- Significantly more code than Zustand
- No compelling advantage over Zustand for this use case

### Option C: Three Specialized Stores (Chosen)
```
AppStore   -- Active workspace, project, user preferences. Persisted to localStorage.
ItemStore  -- In-memory item cache, optimistic updates, undo/redo. Session-only.
UIStore    -- Command palette, modals, toasts, sidebar state. Session-only.
```

**Advantages:**
- Clear separation of concerns — each store has one owner
- Selective persistence (AppStore persists, ItemStore and UIStore do not)
- Components only subscribe to the store they need
- Each store independently testable
- Easy to add a new store for a new domain (Phase 3: CollaborationStore)

## Decision
Three Zustand stores: AppStore, ItemStore, UIStore.

## Implementation Details

### AppStore (Persisted)
```typescript
// Persists via Zustand persist middleware to localStorage
// Key: 'mono-app-store'
// Contains: activeWorkspaceId, activeProjectId, preferences, theme
```

### ItemStore (Session)
```typescript
// In-memory cache for fast reads
// History array for undo/redo (50 states)
// Synced from IndexedDB on workspace/project change
```

### UIStore (Session)
```typescript
// Ephemeral UI state
// Reset on page reload (intentional)
// Contains: commandPaletteOpen, sidebarOpen, activeModal, toasts
```

## Consequences
- Components importing from multiple stores is normal and expected
- When Phase 3 collaboration arrives, add a CollaborationStore, not modify existing stores
- The undo/redo system lives entirely in ItemStore (not in a separate history system)
