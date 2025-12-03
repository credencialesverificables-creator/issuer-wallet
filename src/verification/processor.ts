import { getCredentialById, saveCredential } from '../storage/credentials'
import type { StoredCredential } from '../types/StoredCredential'
import { API_BASE_URL } from '../api/issuerApi'
import {
  getPendingJobs,
  markJobDone,
  markJobFailed,
  markJobProcessing,
  type VerificationJob,
} from '../storage/verificationQueue'

export interface VerificationProcessorOptions {
  maxJobs?: number
  retryBackoffMs?: number
}

const VERIFY_URL = `${API_BASE_URL}/api/verify`

export async function processVerificationQueue(
  options?: VerificationProcessorOptions,
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const pending = await getPendingJobs(options?.maxJobs ?? 20)
  let processed = 0
  let succeeded = 0
  let failed = 0

  for (const job of pending) {
    processed += 1
    await markJobProcessing(job.id)
    try {
      const cred = getCredentialById(job.credentialId)
      if (!cred) {
        await markJobDone(job.id)
        continue
      }
      const updated = await verifyCredential(job, cred)
      saveCredential(updated)
      await markJobDone(job.id)
      succeeded += 1
    } catch (error) {
      failed += 1
      await markJobFailed(job.id, (error as Error).message)
      if (options?.retryBackoffMs) {
        await new Promise((r) => setTimeout(r, options.retryBackoffMs))
      }
    }
  }

  return { processed, succeeded, failed }
}

async function verifyCredential(_job: VerificationJob, cred: StoredCredential): Promise<StoredCredential> {
  return verifyCredentialNow(cred)
}

const computeNextCheck = (status: StoredCredential['credentialStatus']): string | undefined => {
  const now = Date.now()
  if (status === 'VALID') {
    return new Date(now + 24 * 60 * 60 * 1000).toISOString()
  }
  if (status === 'UNKNOWN') {
    return new Date(now + 60 * 60 * 1000).toISOString()
  }
  // Para REVOKED/EXPIRED podemos dejar sin reintento automático inmediato.
  return undefined
}

export async function verifyCredentialNow(cred: StoredCredential): Promise<StoredCredential> {
  const response = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jws: cred.jws }),
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  const data = (await response.json()) as {
    valid: boolean
    credentialStatus?: 'VALID' | 'REVOKED' | 'EXPIRED'
    reason?: string | null
  }

  const newStatus: StoredCredential['credentialStatus'] = data.credentialStatus
    ? data.credentialStatus
    : data.valid
      ? 'VALID'
      : 'REVOKED'

  const nowIso = new Date().toISOString()
  const nextStatusCheckAt = computeNextCheck(newStatus)

  return {
    ...cred,
    credentialStatus: newStatus,
    lastVerifiedAt: nowIso,
    nextStatusCheckAt,
  }
}
