/// <reference lib="webworker" />

import { clientsClaim } from 'workbox-core'
import { precacheAndRoute, type PrecacheEntry } from 'workbox-precaching'
import { processVerificationQueue } from './verification/processor'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: PrecacheEntry[]
}

clientsClaim()

precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('sync', (event) => {
  // @ts-expect-error SyncEvent puede no estar incluido en lib dom para TS
  if (event.tag === 'issuer-wallet-sync') {
    // @ts-expect-error same reason
    event.waitUntil(processVerificationQueue({ maxJobs: 10 }))
  }
})
