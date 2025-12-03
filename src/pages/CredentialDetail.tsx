import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QRCodeCanvas } from 'qrcode.react'
import toast from 'react-hot-toast'
import '../App.css'
import ConfirmDialog from '../components/ConfirmDialog'
import { useCredentialStore } from '../store/credentialStore'
import type { StoredCredential } from '../types/StoredCredential'
import { enqueueVerificationJob } from '../storage/verificationQueue'
import { processVerificationQueue, verifyCredentialNow } from '../verification/processor'

const CredentialDetail = () => {
  const { credentialId } = useParams()
  const navigate = useNavigate()
  const [showFullQr, setShowFullQr] = useState(false)
  const [hasVerified, setHasVerified] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const selectedCredential = useCredentialStore((state) => state.selectedCredential)
  const loadCredentialDetail = useCredentialStore((state) => state.loadCredentialDetail)
  const removeCredential = useCredentialStore((state) => state.removeCredential)
  const updateCredential = useCredentialStore((state) => state.updateCredential)
  const loading = useCredentialStore((state) => state.loading)
  const error = useCredentialStore((state) => state.error)

  useEffect(() => {
    if (credentialId) {
      loadCredentialDetail(credentialId)
      setHasVerified(false)
    }
  }, [credentialId, loadCredentialDetail])

  const credential =
    selectedCredential && selectedCredential.id === credentialId ? selectedCredential : null

  const claims = credential?.claims ?? {}
  const fullName = (claims.nombreCompleto as string) || (claims.name as string) || ''
  const title = (claims.titulo as string) || credential?.schemaId || ''
  const status = credential?.credentialStatus ?? 'UNKNOWN'
  const statusClass =
    status === 'VALID'
      ? 'badge badge-valid'
      : status === 'EXPIRED'
        ? 'badge badge-expired'
        : status === 'REVOKED'
          ? 'badge badge-revoked'
          : 'badge badge-unknown'
  const statusLabel =
    status === 'VALID'
      ? 'VÁLIDA'
      : status === 'REVOKED'
        ? 'REVOCADA'
        : status === 'EXPIRED'
          ? 'EXPIRADA'
          : 'DESCONOCIDO'

  const claimEntries = useMemo(() => Object.entries(claims), [claims])

  const expiryLabel = useMemo(() => {
    if (!credential?.expiry) return 'Sin información de expiración'
    const parsed = new Date(credential.expiry)
    return Number.isNaN(parsed.getTime()) ? 'Sin información de expiración' : parsed.toLocaleString()
  }, [credential?.expiry])

  const verifyCredential = useCallback(
    async (stored: StoredCredential) => {
      setVerifying(true)
      setVerifyError(null)
      try {
        // Verificación inmediata para dar feedback rápido
        const updated = await verifyCredentialNow(stored)
        updateCredential(updated)
        toast.success('Credencial verificada.')

        // Además encolamos para background sync y mantenemos coherencia con otros clientes
        await enqueueVerificationJob(stored.id)
        try {
          if ('serviceWorker' in navigator && 'SyncManager' in window && 'sync' in (await navigator.serviceWorker.ready)) {
            const reg = await navigator.serviceWorker.ready
            // @ts-expect-error sync puede no estar tipado en ServiceWorkerRegistration en TS liberal
            await reg.sync.register('issuer-wallet-sync')
          }
        } catch {
          // ignorar errores de sync
        }
        await processVerificationQueue({ maxJobs: 5 })
      } catch (err) {
        console.error('Error verificando credencial', err)
        setVerifyError('No se pudo verificar en este momento.')
      } finally {
        setVerifying(false)
      }
    },
    [updateCredential],
  )

  useEffect(() => {
    if (!credential || hasVerified) {
      return
    }
    setHasVerified(true)
    void verifyCredential(credential)
    // TODO: Evitar verificar repetidamente en intervalos cortos usando lastVerifiedAt.
  }, [credential, hasVerified, verifyCredential])
  useEffect(() => {
    document.title = credential ? `Issuer Wallet – ${title}` : 'Issuer Wallet – Detalle'
  }, [credential, title])

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Detalle</p>
          <h2>{title}</h2>
          {fullName && <p className="page-subtitle">{fullName.toUpperCase()}</p>}
        </div>
        <div className="detail-actions">
          <button type="button" className="text-link" onClick={() => navigate(-1)}>
            ← Volver
          </button>
        </div>
      </header>
      {loading && <p className="muted">Cargando detalle...</p>}
      {error && <p className="error-text">{error}</p>}
      {!loading && !credential && (
        <p className="muted">Credencial no encontrada o aún no agregada.</p>
      )}
      {credential && (
        <>
          <div className="detail-grid">
            <div className="detail-card">
              <div className="detail-header">
                <span className={statusClass}>{statusLabel}</span>
                <button
                  className="text-link small"
                  type="button"
                  onClick={() => {
                    if (credential) {
                      void verifyCredential(credential)
                    }
                  }}
                  disabled={verifying}
                >
                  {verifying ? 'Verificando…' : 'Verificar ahora'}
                </button>
              </div>
              <div className="detail-meta">
                <p>
                  <span>Schema ID</span>
                  <strong>{credential.schemaId}</strong>
                </p>
                {credential.subjectId && (
                  <p>
                    <span>Subject</span>
                    <strong>{credential.subjectId}</strong>
                  </p>
                )}
                <p>
                  <span>Expira</span>
                  <strong>{expiryLabel}</strong>
                </p>
                {credential.nextStatusCheckAt && (
                  <p className="muted">
                    Siguiente verificación automática:{' '}
                    {new Date(credential.nextStatusCheckAt).toLocaleString()}
                  </p>
                )}
                {credential.credentialStatus === 'VALID' &&
                  credential.nextStatusCheckAt &&
                  new Date(credential.nextStatusCheckAt).getTime() <= Date.now() && (
                    <p className="error-text">
                      ⚠ Verificación desactualizada, se intentará en segundo plano.
                    </p>
                  )}
                {credential.lastVerifiedAt && (
                  <p className="muted">
                    Última verificación: {new Date(credential.lastVerifiedAt).toLocaleString()}
                  </p>
                )}
                {verifying && <p className="muted">Verificando…</p>}
                {verifyError && <p className="error-text">{verifyError}</p>}
                <button
                  className="text-link danger"
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  Eliminar credencial
                </button>
              </div>
              <section className="claims-section">
                <h3>Claims principales</h3>
                <div className="featured-claims">
                  {fullName && (
                    <div className="pill">
                      <span className="pill-label">Nombre completo</span>
                      <strong>{fullName.toUpperCase()}</strong>
                    </div>
                  )}
                  {title && (
                    <div className="pill">
                      <span className="pill-label">Título</span>
                      <strong>{title}</strong>
                    </div>
                  )}
                  {claims.fecha && (
                    <div className="pill">
                      <span className="pill-label">Fecha</span>
                      <strong>{new Date(claims.fecha as string).toLocaleDateString()}</strong>
                    </div>
                  )}
                  {claims.calificacionTitulacion && (
                    <div className="pill">
                      <span className="pill-label">Calificación</span>
                      <strong>{claims.calificacionTitulacion as string}</strong>
                    </div>
                  )}
                </div>
                <h4>Todos los campos</h4>
                {claimEntries.length ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Campo</th>
                        <th>Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claimEntries.map(([key, value]) => (
                        <tr key={key}>
                          <td>{key}</td>
                          <td>
                            <pre>{JSON.stringify(value, null, 2)}</pre>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="muted">No hay claims disponibles.</p>
                )}
              </section>
            </div>
            <section className="qr-section">
              <p className="eyebrow">QR</p>
              <h3>Comparte tu credencial</h3>
              <p className="page-subtitle">
                Muestra este código a una institución para que valide tu credencial en línea.
              </p>
              <div className="qr-wrapper">
                <QRCodeCanvas value={credential.jws} size={200} level="M" />
              </div>
              <div className="qr-actions">
                <button className="primary-button" type="button" onClick={() => setShowFullQr(true)}>
                  Ver QR en pantalla completa
                </button>
              </div>
            </section>
          </div>

          {showFullQr && (
            <div className="qr-modal" role="dialog" aria-modal="true">
              <div className="qr-modal-content">
                <QRCodeCanvas value={credential.jws} size={320} level="M" />
                <button className="primary-button ghost" type="button" onClick={() => setShowFullQr(false)}>
                  Cerrar
                </button>
              </div>
            </div>
          )}
          <ConfirmDialog
            open={showDeleteConfirm}
            title="Eliminar credencial"
            message="Se eliminará esta credencial de tu dispositivo (no del emisor)."
            confirmLabel="Eliminar"
            cancelLabel="Cancelar"
            onCancel={() => setShowDeleteConfirm(false)}
            onConfirm={() => {
              if (credential) {
                removeCredential(credential.id)
                toast.success('Credencial eliminada de la wallet.')
                navigate('/')
              }
              setShowDeleteConfirm(false)
            }}
          />
        </>
      )}
    </section>
  )
}

export default CredentialDetail
