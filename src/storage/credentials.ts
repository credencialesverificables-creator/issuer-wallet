import type { StoredCredential } from '../types/StoredCredential'

const STORAGE_KEY = 'issuerWalletCredentials'

const isBrowser = () => typeof window !== 'undefined' && typeof localStorage !== 'undefined'

const readStore = (): StoredCredential[] => {
  if (!isBrowser()) {
    return []
  }
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as StoredCredential[]
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.warn('No se pudo parsear el almacenamiento local, se limpiará.', error)
    localStorage.removeItem(STORAGE_KEY)
    return []
  }
}

const writeStore = (entries: StoredCredential[]): void => {
  if (!isBrowser()) {
    return
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

export const getAllCredentials = (): StoredCredential[] => readStore()

export const saveCredential = (cred: StoredCredential): void => {
  const existing = readStore()
  const updated = [cred, ...existing.filter((item) => item.id !== cred.id)]
  writeStore(updated)
}

export const deleteCredential = (id: string): void => {
  const updated = readStore().filter((item) => item.id !== id)
  writeStore(updated)
}

export const getCredentialById = (id: string): StoredCredential | undefined =>
  readStore().find((item) => item.id === id)

export const replaceAllCredentials = (credentials: StoredCredential[]): void => {
  writeStore(credentials)
}
