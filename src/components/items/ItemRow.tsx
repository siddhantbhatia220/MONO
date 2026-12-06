'use client'

/**
 * MONO — Item Row Component
 * A single item in the list view. Animated, accessible, keyboard navigable.
 */
import React, { memo, useCallback, useState } from 'react'

import { AnimatePresence, motion } from 'framer-motion'
import { Calendar, ChevronRight, MoreHorizontal, Tag, Trash2 } from 'lucide-react'

import { completeItem, deleteItem, restoreItem } from '@/lib/db/items'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { useAppStore } from '@/lib/store/appStore'
import { useItemStore } from '@/lib/store/itemStore'
import { useUIStore } from '@/lib/store/uiStore'
import type { Item } from '@/lib/types/item'
import { ItemStatus, Priority } from '@/lib/types/item'
import { formatDueDate, isOverdue } from '@/lib/utils/date'

import { Checkbox, PriorityBadge } from '@/components/ui'

interface ItemRowProps {
  item: Item
  depth?: number
  hasChildren?: boolean
  isSelected?: boolean
  onSelect?: (id: string) => void
}

export const ItemRow = memo(function ItemRow({
  item,
  depth = 0,
  hasChildren = false,
  isSelected = false,
  onSelect,
}: ItemRowProps) {
  const [hovered, setHovered] = useState(false)
  const [expanded, setExpanded] = useState(true)

  const openItemDetail = useUIStore((state) => state.openItemDetail)
  const addToast = useUIStore((state) => state.addToast)
  const isMultiSelected = useUIStore((state) => state.selectedItemIds.has(item.id))
  const toggleItemSelection = useUIStore((state) => state.toggleItemSelection)
  const upsertItem = useItemStore((state) => state.upsertItem)
  const removeItem = useItemStore((state) => state.removeItem)
  const density = useAppStore((state) => state.preferences.density)

  const isCompact = density === 'compact'

  const isCompleted = item.status === ItemStatus.Completed
  const overdue = item.dueDate && !isCompleted && isOverdue(item.dueDate)

  const handleToggle = useCallback(
    async (checked: boolean) => {
      try {
        const updated = checked ? await completeItem(item.id) : await restoreItem(item.id)
        if (updated) upsertItem(updated)
      } catch {
        addToast({ message: 'Failed to update item', type: 'error' })
      }
    },
    [item.id, upsertItem, addToast]
  )

  const handleDelete = useCallback(async () => {
    try {
      await deleteItem(item.id)
      removeItem(item.id)
      addToast({ message: 'Item deleted', type: 'info', duration: 3000 })
    } catch {
      addToast({ message: 'Failed to delete item', type: 'error' })
    }
  }, [item.id, removeItem, addToast])

  const handleClick = useCallback(() => {
    onSelect?.(item.id)
    openItemDetail(item.id)
  }, [item.id, onSelect, openItemDetail])

  const isMobile = useIsMobile()

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.2, layout: { duration: 0.2 } }}
      className={`
        group relative flex items-start gap-2 px-2.5 rounded-lg
        cursor-pointer transition-all duration-100
        ${isCompact ? 'py-1' : 'py-2'}
        ${isMultiSelected || isSelected ? 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-700/60' : 'hover:bg-zinc-100 dark:hover:bg-zinc-900'}
        ${isCompleted ? 'opacity-40' : ''}
      `}
      style={{ paddingLeft: `${depth * 20 + 8}px` }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      role="listitem"
    >
      {/* Multi-Select Toggle */}
      <div className="mt-1 shrink-0" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={isMultiSelected}
          onChange={() => toggleItemSelection(item.id)}
          className="w-3.5 h-3.5 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent text-zinc-900 focus:outline-hidden cursor-pointer"
          title="Select item"
          aria-label="Select item for batch action"
        />
      </div>

      {/* Expand/collapse for items with children */}
      {hasChildren ? (
        <button
          onClick={(e) => {
            e.stopPropagation()
            setExpanded(!expanded)
          }}
          className="mt-1 text-zinc-400 dark:text-zinc-600 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors shrink-0 p-1 -m-1"
          aria-label={expanded ? 'Collapse' : 'Expand'}
          aria-expanded={expanded}
        >
          <motion.div animate={{ rotate: expanded ? 90 : 0 }} transition={{ duration: 0.15 }}>
            <ChevronRight size={14} />
          </motion.div>
        </button>
      ) : null}

      {/* Checkbox */}
      <div className="mt-1 shrink-0">
        <Checkbox
          checked={isCompleted}
          onChange={handleToggle}
          size="sm"
          aria-label={`Mark "${item.title}" as ${isCompleted ? 'incomplete' : 'complete'}`}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0" onClick={handleClick}>
        {isMobile ? (
          <div className="flex flex-col gap-1 min-w-0">
            {/* Title */}
            <span
              className={`
                text-sm leading-snug font-medium wrap-break-word
                ${
                  isCompleted
                    ? 'line-through text-zinc-400 dark:text-zinc-650'
                    : 'text-zinc-800 dark:text-zinc-200'
                }
              `}
            >
              {item.title}
            </span>

            {/* Mobile Metadata Sub-row */}
            {(item.priority !== Priority.None || item.dueDate || item.tags.length > 0) && (
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                {item.priority !== Priority.None && (
                  <PriorityBadge
                    priority={item.priority}
                    className="text-[10px] scale-90 origin-left"
                  />
                )}

                {item.dueDate && (
                  <span
                    className={`
                      flex items-center gap-0.5 text-[10px]
                      ${
                        overdue
                          ? 'text-black dark:text-white font-semibold'
                          : 'text-zinc-500 dark:text-zinc-450'
                      }
                    `}
                  >
                    <Calendar size={10} />
                    {formatDueDate(item.dueDate)}
                  </span>
                )}

                {item.tags.length > 0 && (
                  <span className="flex items-center gap-0.5 text-[10px] text-zinc-500 dark:text-zinc-450">
                    <Tag size={10} />
                    {item.tags.slice(0, 2).join(', ')}
                    {item.tags.length > 2 && ` +${item.tags.length - 2}`}
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            {/* Title */}
            <span
              className={`
                text-sm leading-snug flex-1 min-w-0
                ${
                  isCompleted
                    ? 'line-through text-zinc-400 dark:text-zinc-600'
                    : 'text-zinc-800 dark:text-zinc-200'
                }
              `}
            >
              {item.title}
            </span>

            {/* Priority badge */}
            {item.priority !== Priority.None && (
              <PriorityBadge priority={item.priority} className="shrink-0" />
            )}

            {/* Due date */}
            {item.dueDate && (
              <span
                className={`
                  flex items-center gap-1 text-xs shrink-0
                  ${
                    overdue
                      ? 'text-zinc-800 dark:text-zinc-200 font-medium'
                      : 'text-zinc-550 dark:text-zinc-450'
                  }
                `}
              >
                <Calendar size={10} />
                {formatDueDate(item.dueDate)}
              </span>
            )}

            {/* Tags */}
            {item.tags.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-zinc-550 dark:text-zinc-450 shrink-0">
                <Tag size={10} />
                {item.tags.slice(0, 2).join(', ')}
                {item.tags.length > 2 && ` +${item.tags.length - 2}`}
              </span>
            )}
          </div>
        )}

        {/* Notes preview */}
        {item.notes && !isCompleted && (
          <p className="text-xs text-zinc-500 dark:text-zinc-450 mt-1 truncate">{item.notes}</p>
        )}
      </div>

      {/* Actions — hover only on desktop, hidden on mobile (use detail panel) */}
      <AnimatePresence>
        {hovered && !isMobile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            className="flex items-center gap-1 shrink-0 self-center"
          >
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleDelete()
              }}
              aria-label={`Delete "${item.title}"`}
              className="
                p-1.5 rounded-md text-zinc-400 dark:text-zinc-600
                hover:text-zinc-900 hover:bg-zinc-100
                dark:hover:text-zinc-200 dark:hover:bg-zinc-800
                transition-colors duration-100
                focus-visible:outline-black dark:focus-visible:outline-white cursor-pointer
              "
            >
              <Trash2 size={14} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleClick()
              }}
              aria-label={`Open "${item.title}"`}
              className="
                p-1.5 rounded-md text-zinc-400 dark:text-zinc-600
                hover:text-zinc-900 hover:bg-zinc-100
                dark:hover:text-zinc-200 dark:hover:bg-zinc-800
                transition-colors duration-100
                focus-visible:outline-black dark:focus-visible:outline-white cursor-pointer
              "
            >
              <MoreHorizontal size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
})
