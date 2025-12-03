import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import CredentialsList from '../components/CredentialsList'
import ConfirmDialog from '../components/ConfirmDialog'
import '../App.css'
import { useCredentialStore } from '../store/credentialStore'

const Home = () => {
  const navigate = useNavigate()
  const credentials = useCredentialStore((state) => state.credentials)
  const loadCredentials = useCredentialStore((state) => state.loadCredentials)
  const removeCredential = useCredentialStore((state) => state.removeCredential)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const loading = useCredentialStore((state) => state.loading)
  const error = useCredentialStore((state) => state.error)

  useEffect(() => {
    loadCredentials()
  }, [loadCredentials])

  useEffect(() => {
    document.title = 'Issuer Wallet – Mis credenciales'
  }, [])

  const ordered = useMemo(() => {
    return [...credentials].sort((a, b) => {
      const aDate = a.lastVerifiedAt ? new Date(a.lastVerifiedAt).getTime() : 0
      const bDate = b.lastVerifiedAt ? new Date(b.lastVerifiedAt).getTime() : 0
      return bDate - aDate
    })
  }, [credentials])

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>Mis credenciales</h2>
          <p className="page-subtitle">Wallet local con JWS firmados listos para presentar.</p>
        </div>
        <button className="text-link" type="button" onClick={() => navigate('/add-credential')}>
          + Agregar credencial
        </button>
      </header>
      {loading && <p className="muted">Cargando credenciales...</p>}
      {error && <p className="error-text">{error}</p>}
      {!loading && (
        <CredentialsList
          credentials={ordered}
          onSelect={(id) => navigate(`/credentials/${id}`)}
          onDelete={(id) => {
            setPendingDelete(id)
          }}
          onEmpty={() => navigate('/add-credential')}
        />
      )}
      <button className="floating-button" type="button" onClick={() => navigate('/add-credential')}>
        Agregar credencial
      </button>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Eliminar credencial"
        message="Esta acción elimina la credencial solo de tu dispositivo."
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            removeCredential(pendingDelete)
            toast.success('Credencial eliminada de la wallet.')
          }
          setPendingDelete(null)
        }}
      />
    </section>
  )
}

export default Home
