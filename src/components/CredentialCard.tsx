import type { StoredCredential } from '../types/StoredCredential'
import '../App.css'

type CredentialStatus = NonNullable<StoredCredential['credentialStatus']>

const statusStyles: Record<CredentialStatus, string> = {
  VALID: 'badge badge-valid',
  EXPIRED: 'badge badge-expired',
  REVOKED: 'badge badge-revoked',
  UNKNOWN: 'badge badge-unknown',
}

interface CredentialCardProps {
  credential: StoredCredential
  onSelect?: () => void
  onDelete?: () => void
}

const statusLabel: Record<CredentialStatus, string> = {
  VALID: 'VÁLIDA',
  EXPIRED: 'EXPIRADA',
  REVOKED: 'REVOCADA',
  UNKNOWN: 'DESCONOCIDO',
}

const CredentialCard = ({ credential, onSelect, onDelete }: CredentialCardProps) => {
  const status = credential.credentialStatus ?? 'UNKNOWN'
  const title = (credential.claims?.titulo as string) || credential.schemaId
  const subtitle = credential.claims?.nombreCompleto as string | undefined
  const expiryLabel = (() => {
    if (!credential.expiry) return null
    const parsed = new Date(credential.expiry)
    if (Number.isNaN(parsed.getTime())) return null
    return parsed.toLocaleDateString()
  })()

  return (
    <article className="credential-card" onClick={onSelect} role="button">
      <div className="credential-card-row">
        <div>
          <p className="credential-title">{title}</p>
          {subtitle && <p className="credential-subtitle">{subtitle}</p>}
        </div>
        <span className={statusStyles[status] ?? statusStyles.UNKNOWN}>
          {statusLabel[status] ?? statusLabel.UNKNOWN}
        </span>
      </div>
      <p className="credential-meta">Schema: {credential.schemaId}</p>
      {expiryLabel && <p className="credential-meta">Expira: {expiryLabel}</p>}
      {onDelete && (
        <button
          className="text-link small"
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onDelete()
          }}
        >
          Eliminar
        </button>
      )}
    </article>
  )
}

export default CredentialCard
