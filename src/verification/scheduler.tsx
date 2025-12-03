import { useEffect } from 'react'
import { enqueueVerificationJob, getPendingJobs } from '../storage/verificationQueue'
import { getAllCredentials } from '../storage/credentials'
import { processVerificationQueue } from './processor'

const SCHEDULER_INTERVAL_MS = 5 * 60 * 1000

/** Hook que encola verificaciones cuando nextStatusCheckAt ya venció. */
export function usePeriodicVerificationScheduler() {
  useEffect(() => {
    let cancelled = false

    const tick = async () => {
      if (cancelled) return
      const all = getAllCredentials()
      const pendingJobs = await getPendingJobs()
      const pendingByCredential = new Set(pendingJobs.map((job) => job.credentialId))

      const due = all.filter((cred) => {
        // Verificar credenciales nunca verificadas o sin siguiente fecha programada
        if (!cred.lastVerifiedAt || !cred.nextStatusCheckAt) return true
        return new Date(cred.nextStatusCheckAt).getTime() <= Date.now()
      })

      if (!due.length) return

      for (const cred of due) {
        if (pendingByCredential.has(cred.id)) continue
        await enqueueVerificationJob(cred.id)
      }

      try {
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
          const reg = await navigator.serviceWorker.ready
          if ((reg as ServiceWorkerRegistration & { sync?: any }).sync) {
            await (reg as ServiceWorkerRegistration & { sync: any }).sync.register(
              'issuer-wallet-sync',
            )
          }
        }
      } catch {
        // ignoramos errores de registro de sync, igual procesamos en foreground
      }

      try {
        await processVerificationQueue({ maxJobs: 5 })
      } catch {
        // si falla, reintentar en el próximo tick
      }
    }

    tick()
    const interval = window.setInterval(tick, SCHEDULER_INTERVAL_MS)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])
}
