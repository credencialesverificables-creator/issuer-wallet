import { create } from 'zustand'
import {
  deleteCredential,
  getAllCredentials,
  getCredentialById,
  saveCredential,
} from '../storage/credentials'
import type { StoredCredential } from '../types/StoredCredential'

interface CredentialState {
  credentials: StoredCredential[]
  selectedCredential: StoredCredential | null
  loading: boolean
  error?: string
  loadCredentials: () => void
  loadCredentialDetail: (id: string) => void
  addLocalCredential: (credential: StoredCredential) => void
  updateCredential: (credential: StoredCredential) => void
  removeCredential: (id: string) => void
}

export const useCredentialStore = create<CredentialState>((set, get) => ({
  credentials: [],
  selectedCredential: null,
  loading: false,
  error: undefined,
  loadCredentials() {
    set({ loading: true, error: undefined })
    const stored = getAllCredentials()
    set({ credentials: stored, loading: false })
  },
  loadCredentialDetail(id: string) {
    set({ loading: true, error: undefined })
    const credential = getCredentialById(id)
    set({
      selectedCredential: credential ?? null,
      loading: false,
      error: credential ? undefined : 'Credencial no encontrada.',
    })
  },
  addLocalCredential(credential: StoredCredential) {
    const existing = get().credentials
    saveCredential(credential)
    set({
      credentials: [credential, ...existing.filter((item) => item.id !== credential.id)],
      selectedCredential: credential,
    })
  },
  updateCredential(credential: StoredCredential) {
    const current = get().credentials
    saveCredential(credential)
    set({
      credentials: [credential, ...current.filter((item) => item.id !== credential.id)],
      selectedCredential: credential,
    })
  },
  removeCredential(id: string) {
    deleteCredential(id)
    const { credentials, selectedCredential } = get()
    set({
      credentials: credentials.filter((item) => item.id !== id),
      selectedCredential: selectedCredential?.id === id ? null : selectedCredential,
    })
  },
}))

/**
 * TODO: En el futuro, sustituir localStorage por IndexedDB para soportar más datos
 * y replicación offline sin bloquear la UI.
 */
