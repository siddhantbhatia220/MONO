# ADR 001 — Universal Item Model

## Status
Accepted

## Date
2026-07-12

## Context
MONO needs to store and display multiple content types: tasks, notes, goals, events, habits, bookmarks, checklists.

The question was: separate tables/types per content type, or one universal type?

## Options Considered

### Option A: Separate Types (Rejected)
```typescript
type Task = { id, title, completed, dueDate, priority }
type Note = { id, title, content, tags }
type Goal = { id, title, targetDate, progress }
// ...7 separate types, 7 separate DB stores, 7 separate components
```

**Problems:**
- Cross-type search is complex (union types everywhere)
- Cannot create a Task that is also a Note
- Views need to handle each type separately
- Relationships between types are awkward
- Filters and sorts are duplicated per type

### Option B: Universal Item (Chosen)
```typescript
type Item = {
  id: string
  type: 'task' | 'note' | 'goal' | 'event' | 'habit' | 'bookmark' | 'checklist'
  title: string
  content?: string
  status: ItemStatus
  priority: Priority
  tags: string[]
  properties: Record<string, unknown>  // type-specific fields
  parentId: string | null              // nesting
  // ...shared fields
}
```

**Advantages:**
- One IndexedDB store for all content
- Search, filter, sort work identically across all types
- Views are type-agnostic
- Relationships are trivial (parentId)
- Custom properties via `properties` map
- New types added by adding enum value, not new schema

## Decision
Use the Universal Item Model (Option B).

## Consequences
- All views must handle all item types gracefully (type-specific rendering via `switch`)
- The `properties` field is a flexible escape hatch for type-specific data
- Phase 5 intelligence features are simpler because all data is in one shape
