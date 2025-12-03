import CredentialCard from './CredentialCard'
import type { StoredCredential } from '../types/StoredCredential'

interface CredentialsListProps {
  credentials: StoredCredential[]
  onSelect: (id: string) => void
  onDelete?: (id: string) => void
  onEmpty?: () => void
}

const CredentialsList = ({ credentials, onSelect, onDelete, onEmpty }: CredentialsListProps) => {
  if (!credentials.length) {
    return (
      <div className="empty-state">
        <div className="emoji">🔐</div>
        <p className="muted">Aún no has agregado credenciales a tu wallet.</p>
        <button className="primary-button" type="button" onClick={onEmpty}>
          Agregar credencial
        </button>
      </div>
    )
  }

  return (
    <div className="card-grid">
      {credentials.map((credential) => (
        <CredentialCard
          key={credential.id}
          credential={credential}
          onSelect={() => onSelect(credential.id)}
          onDelete={onDelete ? () => onDelete(credential.id) : undefined}
        />
      ))}
    </div>
  )
}

export default CredentialsList
