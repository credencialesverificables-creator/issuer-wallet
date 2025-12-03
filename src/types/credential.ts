export type CredentialStatus = 'VALID' | 'EXPIRED' | 'REVOKED' | 'UNKNOWN'

export interface CredentialSummary {
  id: string
  schemaId: string
  issuerName: string
  issuedAt: string
  status: CredentialStatus
}

export interface CredentialDetail extends CredentialSummary {
  expiration?: string
  claims: Record<string, unknown>
  jws?: string
}
