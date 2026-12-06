'use client'

/**
 * MONO — List View
 * The primary item view. Virtualization-ready, animated, grouped.
 */
import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'

import { AnimatePresence } from 'framer-motion'

import { listItems } from '@/lib/db/items'
import { filterItems } from '@/lib/search/fuzzySearch'
import { useAppStore } from '@/lib/store/appStore'
import { useItemStore } from '@/lib/store/itemStore'
import { useUIStore } from '@/lib/store/uiStore'
import { ItemStatus } from '@/lib/types/item'
import type { Item } from '@/lib/types/item'

import { ItemRow } from '@/components/items/ItemRow'
import { EmptyState } from '@/components/views/EmptyState'

const SKELETON_WIDTHS = ['45%', '72%', '38%', '60%', '55%']

// Loading skeleton
function ItemSkeleton({ index }: { index: number }) {
  return (
    <div className="flex items-center gap-3 px-2 py-2 animate-pulse">
      <div className="w-4 h-4 rounded bg-zinc-200 dark:bg-zinc-800 shrink-0" />
      <div
        className="h-3 rounded bg-zinc-200 dark:bg-zinc-800 flex-1"
        style={{ maxWidth: SKELETON_WIDTHS[index % SKELETON_WIDTHS.length] }}
      />
    </div>
  )
}

export function ListView() {
  const [rawItems, setRawItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const activeWorkspace = useAppStore((state) => state.activeWorkspace)
  const activeProject = useAppStore((state) => state.activeProject)
  const showCompleted = useAppStore((state) => state.preferences.showCompleted)
  const activeFilterCriteria = useAppStore((state) => state.activeFilterCriteria)
  const deferredFilterCriteria = useDeferredValue(activeFilterCriteria)
  const openModal = useUIStore((state) => state.openModal)

  const loadItems = useCallback(
    async (showLoading = true) => {
      if (!activeWorkspace) {
        setRawItems([])
        setLoading(false)
        return
      }

      if (showLoading) setLoading(true)
      try {
        const fetched = await listItems({
          workspaceId: activeWorkspace.id,
          projectId: activeProject?.id,
          parentId: null, // Only top-level items
          ...(showCompleted ? {} : { status: ItemStatus.Active }),
        })
        setRawItems((currentItems) => {
          const currentById = new Map(currentItems.map((item) => [item.id, item]))
          return fetched.map((item) => {
            const currentItem = currentById.get(item.id)
            return currentItem?.updatedAt === item.updatedAt ? currentItem : item
          })
        })
      } finally {
        setLoading(false)
      }
    },
    [activeWorkspace, activeProject, showCompleted]
  )

  // Load on mount and when context changes.
  // Data-fetching that sets state is the correct use of useEffect.
  useEffect(() => {
    void loadItems() // eslint-disable-line react-hooks/set-state-in-effect
  }, [loadItems])

  // Listen for item store updates to refresh
  useEffect(() => {
    const unsubscribe = useItemStore.subscribe((state, previousState) => {
      if (state.items !== previousState.items) {
        void loadItems(false)
      }
    })
    return unsubscribe
  }, [loadItems])

  const items = useMemo(
    () => filterItems(rawItems, deferredFilterCriteria),
    [rawItems, deferredFilterCriteria]
  )

  if (!activeWorkspace) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <EmptyState
          variant="no-workspace"
          action={{
            label: 'Create Workspace',
            onClick: () => openModal('create-workspace'),
          }}
        />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="px-4 pt-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <ItemSkeleton key={i} index={i} />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <EmptyState variant="no-items" />
      </div>
    )
  }

  return (
    <div role="list" aria-label="Items" className="px-0 pt-2 pb-4 flex flex-col gap-0.5">
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            isSelected={selectedId === item.id}
            onSelect={setSelectedId}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}
