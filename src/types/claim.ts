export interface ClaimResponse {
  credentialId: string
  issuerId: string
  jws: string
  schemaId: string
  version: string
  metadata?: {
    createdAt?: string
    expiresAt?: string
    status?: string
  }
}

export interface ClaimErrorBody {
  errorCode?: string
  message?: string
}
