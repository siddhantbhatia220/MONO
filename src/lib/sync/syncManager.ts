/**
 * MONO — Frontend Sync Manager
 *
 * Coordinates Yjs doc updates, BroadcastChannel P2P mesh sync, server WebSockets sync,
 * local DB/Zustand store integration, and replaying queued offline mutations.
 */
import * as Y from 'yjs'

import { apiClient } from '../api/apiClient'
import { getDB } from '../db/index'
import { useAuthStore } from '../store/authStore'
import { useItemStore } from '../store/itemStore'
import { Item } from '../types/item'
import { BitChatP2PMeshSync } from './p2pMeshSync'
import { dequeueMutation, getQueuedMutations } from './syncQueue'
import { MonoCrdtDoc } from './yjsDoc'

export class SyncManager {
  private static instance: SyncManager | null = null
  public crdtDoc: MonoCrdtDoc
  public p2pSync: BitChatP2PMeshSync
  private ws: WebSocket | null = null
  private reconnectTimeout: NodeJS.Timeout | null = null
  private isOnline: boolean = false
  private activeWorkspaceId: string | null = null

  private constructor() {
    this.crdtDoc = new MonoCrdtDoc()
    this.p2pSync = new BitChatP2PMeshSync(this.crdtDoc)
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : false

    this.setupListeners()
    this.setupYjsObserver()
  }

  public static getInstance(): SyncManager {
    if (!SyncManager.instance) {
      SyncManager.instance = new SyncManager()
    }
    return SyncManager.instance
  }

  private setupListeners() {
    if (typeof window === 'undefined') return

    window.addEventListener('online', () => this.handleNetworkChange(true))
    window.addEventListener('offline', () => this.handleNetworkChange(false))
  }

  private async handleNetworkChange(online: boolean) {
    this.isOnline = online
    console.log(`🌐 [SyncManager] Network status: ${online ? 'ONLINE' : 'OFFLINE'}`)
    if (online) {
      await this.flushSyncQueue()
      this.connectWebSocket()
    } else {
      this.disconnectWebSocket()
    }
  }

  public setActiveWorkspace(workspaceId: string) {
    if (this.activeWorkspaceId === workspaceId) return
    this.activeWorkspaceId = workspaceId

    // Re-initialize WebSocket for new workspace context
    this.connectWebSocket()
    // Trigger initial sync load of server items
    this.syncWorkspaceFromServer(workspaceId)
  }

  private setupYjsObserver() {
    const itemsMap = this.crdtDoc.doc.getMap<Y.Map<unknown>>('items')
    itemsMap.observe(async (event) => {
      const db = await getDB()
      const tx = db.transaction('items', 'readwrite')
      const store = tx.objectStore('items')

      for (const itemId of event.keysChanged) {
        const yItem = itemsMap.get(itemId)
        if (yItem) {
          // Reconstruct the item object from Yjs Map
          const item: Partial<Item> & Record<string, unknown> = {}
          yItem.forEach((val: unknown, key: string) => {
            if (key === 'properties') {
              try {
                item.properties = typeof val === 'string' ? JSON.parse(val) : val
              } catch {
                item.properties = {}
              }
            } else {
              item[key] = val
            }
          })

          if (item.id && item.updatedAt) {
            const existing = await store.get(item.id)
            // If remote item is newer or doesn't exist locally, merge it
            if (!existing || new Date(item.updatedAt) > new Date(existing.updatedAt)) {
              const mergedItem = {
                ...existing,
                ...item,
              } as Item
              await store.put(mergedItem)
              useItemStore.getState().upsertItem(mergedItem)

              // Trigger project/workspace list update events
              document.dispatchEvent(new CustomEvent('mono:items-synced', { detail: mergedItem }))
            }
          }
        } else {
          // Item was deleted in remote doc
          const existing = await store.get(itemId)
          if (existing) {
            await store.delete(itemId)
            useItemStore.getState().removeItem(itemId)
          }
        }
      }
      await tx.done
    })
  }

  // WebSocket Server Sync
  public connectWebSocket() {
    this.disconnectWebSocket()

    const token = useAuthStore.getState().token
    if (!token || !this.isOnline || !this.activeWorkspaceId) return

    const wsUrl = `ws://localhost:4000/sync`
    console.log(`🔌 [SyncManager] Connecting WebSocket to ${wsUrl}...`)
    try {
      this.ws = new WebSocket(wsUrl)

      this.ws.onopen = () => {
        console.log('🔌 [SyncManager] WebSocket Connected')
        // Flush any queued mutations
        this.flushSyncQueue()
      }

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          if (message.type === 'CRDT_UPDATE' && message.payload) {
            const { workspaceId, update } = message.payload
            if (workspaceId === this.activeWorkspaceId) {
              const binaryUpdate = Uint8Array.from(atob(update), (c) => c.charCodeAt(0))
              this.crdtDoc.applyUpdate(binaryUpdate)
            }
          }
        } catch (err) {
          console.error('[SyncManager] Error parsing websocket message:', err)
        }
      }

      this.ws.onclose = () => {
        console.log('🔌 [SyncManager] WebSocket Closed. Reconnecting in 5s...')
        this.reconnectTimeout = setTimeout(() => this.connectWebSocket(), 5000)
      }

      this.ws.onerror = (err) => {
        console.error('[SyncManager] WebSocket Error:', err)
      }
    } catch (e) {
      console.error('[SyncManager] Failed to init WebSocket:', e)
    }
  }

  public disconnectWebSocket() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  // Push local change to WebSockets & BroadcastChannel
  public publishLocalChange(item: Item) {
    // 1. Update local Yjs doc
    this.crdtDoc.updateItem(item)

    // 2. Broadcast P2P (cross-tab)
    this.p2pSync.broadcastStateUpdate()

    // 3. Broadcast to Server Sync WebSocket
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.activeWorkspaceId) {
      const updateBytes = this.crdtDoc.encodeState()
      const base64Update = btoa(String.fromCharCode(...updateBytes))
      this.ws.send(
        JSON.stringify({
          event: 'crdt_update',
          data: {
            workspaceId: this.activeWorkspaceId,
            update: base64Update,
          },
        })
      )
    }
  }

  public publishLocalDelete(itemId: string) {
    this.crdtDoc.removeItem(itemId)
    this.p2pSync.broadcastStateUpdate()

    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.activeWorkspaceId) {
      const updateBytes = this.crdtDoc.encodeState()
      const base64Update = btoa(String.fromCharCode(...updateBytes))
      this.ws.send(
        JSON.stringify({
          event: 'crdt_update',
          data: {
            workspaceId: this.activeWorkspaceId,
            update: base64Update,
          },
        })
      )
    }
  }

  // Fetch initial items list from backend database and merge
  public async syncWorkspaceFromServer(workspaceId: string) {
    const isAuthenticated = useAuthStore.getState().isAuthenticated
    if (!isAuthenticated || !this.isOnline) return

    try {
      console.log(`📡 [SyncManager] Syncing items from server for workspace: ${workspaceId}`)
      const items = await apiClient.get<Item[]>(`/items/sync/${workspaceId}`)
      if (Array.isArray(items)) {
        const db = await getDB()
        const tx = db.transaction('items', 'readwrite')
        const store = tx.objectStore('items')

        for (const item of items) {
          const existing = await store.get(item.id)
          if (!existing || new Date(item.updatedAt) > new Date(existing.updatedAt)) {
            await store.put(item)
            useItemStore.getState().upsertItem(item)
            this.crdtDoc.updateItem(item)
          }
        }
        await tx.done
        console.log(`📡 [SyncManager] Completed server items sync for workspace: ${workspaceId}`)
      }
    } catch (err) {
      console.error('[SyncManager] Workspace server sync failed:', err)
    }
  }

  // Flush offline REST mutations
  public async flushSyncQueue() {
    const isAuthenticated = useAuthStore.getState().isAuthenticated
    if (!isAuthenticated || !this.isOnline) return

    try {
      const mutations = await getQueuedMutations()
      if (mutations.length === 0) return

      console.log(`🔄 [SyncManager] Replaying ${mutations.length} queued offline mutations...`)

      for (const mut of mutations) {
        try {
          if (mut.type === 'CREATE') {
            await apiClient.post('/items', mut.payload)
          } else if (mut.type === 'UPDATE') {
            await apiClient.patch(`/items/${mut.itemId}`, mut.payload)
          } else if (mut.type === 'DELETE') {
            await apiClient.delete(`/items/${mut.itemId}`)
          }
          await dequeueMutation(mut.id)
        } catch (err) {
          console.error(`[SyncManager] Failed to replay mutation ${mut.id}:`, err)
          // Stop replaying remaining mutations to preserve order
          break
        }
      }
    } catch (err) {
      console.error('[SyncManager] Error replaying sync queue:', err)
    }
  }
}
