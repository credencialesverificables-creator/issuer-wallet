// Cola de verificaciones en IndexedDB para operarlas offline/Background Sync.
// Mantiene trabajos simples y los consume el processor y, opcionalmente, el Service Worker.

export type VerificationJobStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED'

export interface VerificationJob {
  id: string
  credentialId: string
  createdAt: string
  attempts: number
  status: VerificationJobStatus
  lastError?: string | null
}

const DB_NAME = 'issuer-wallet'
const STORE = 'verification-jobs'
const DB_VERSION = 1

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })

export async function enqueueVerificationJob(credentialId: string): Promise<VerificationJob> {
  const job: VerificationJob = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    credentialId,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: 'PENDING',
    lastError: null,
  }
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).add(job)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  return job
}

export async function getPendingJobs(limit?: number): Promise<VerificationJob[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const req = store.openCursor()
    const jobs: VerificationJob[] = []
    req.onsuccess = () => {
      const cursor = req.result
      if (cursor) {
        const value = cursor.value as VerificationJob
        if (value.status === 'PENDING') {
          jobs.push(value)
        }
        cursor.continue()
      } else {
        jobs.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        resolve(typeof limit === 'number' ? jobs.slice(0, limit) : jobs)
      }
    }
    req.onerror = () => reject(req.error)
  })
}

export async function markJobProcessing(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const getReq = store.get(id)
    getReq.onsuccess = () => {
      const job = getReq.result as VerificationJob | undefined
      if (job) {
        job.status = 'PROCESSING'
        job.attempts += 1
        store.put(job)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function markJobDone(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const getReq = store.get(id)
    getReq.onsuccess = () => {
      const job = getReq.result as VerificationJob | undefined
      if (job) {
        job.status = 'DONE'
        job.lastError = null
        store.put(job)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function markJobFailed(id: string, error: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const getReq = store.get(id)
    getReq.onsuccess = () => {
      const job = getReq.result as VerificationJob | undefined
      if (job) {
        job.status = 'FAILED'
        job.lastError = error
        store.put(job)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
