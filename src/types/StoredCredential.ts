export interface StoredCredential {
  id: string
  jws: string
  schemaId: string
  subjectId?: string
  claims: Record<string, any>
  expiry?: string
  credentialStatus?: 'UNKNOWN' | 'VALID' | 'REVOKED' | 'EXPIRED'
  lastVerifiedAt?: string
  nextStatusCheckAt?: string
}
