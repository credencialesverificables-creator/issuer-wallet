import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import '../App.css'
import { ClaimApiError, fetchClaimByToken } from '../api/issuerApi'
import { useCredentialStore } from '../store/credentialStore'
import type { ClaimResponse } from '../types/claim'
import type { StoredCredential } from '../types/StoredCredential'
import { decodeJwsPayload } from '../utils/jws'

type DecodedPayload = {
  schemaId?: string
  subjectId?: string
  sub?: string
  claims?: Record<string, any>
  expiry?: string
  exp?: number
  [key: string]: any
}

const mapClaimErrorMessage = (error: unknown): string => {
  if (error instanceof ClaimApiError) {
    if (error.code === 'TOKEN_EXPIRED' || error.status === 410) {
      return 'Este enlace ha expirado. Solicita al emisor que reenvíe tu credencial.'
    }
    if (error.code === 'TOKEN_ALREADY_USED') {
      return 'Este enlace ya fue utilizado para reclamar una credencial. Si crees que es un error, contacta al emisor.'
    }
    if (error.code === 'TOKEN_INVALID') {
      return 'Enlace inválido o credencial no disponible. Contacta al emisor.'
    }
  }
  return 'Enlace inválido o credencial no disponible. Contacta al emisor.'
}

const ClaimCredentialPage = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const addLocalCredential = useCredentialStore((state) => state.addLocalCredential)
  const credentials = useCredentialStore((state) => state.credentials)
  const loadCredentials = useCredentialStore((state) => state.loadCredentials)

  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [decodeError, setDecodeError] = useState<string | null>(null)
  const [claimData, setClaimData] = useState<ClaimResponse | null>(null)
  const [decodedPayload, setDecodedPayload] = useState<DecodedPayload | null>(null)
  const [saving, setSaving] = useState<boolean>(false)

  useEffect(() => {
    loadCredentials()
  }, [loadCredentials])

  useEffect(() => {
    document.title = 'Issuer Wallet – Reclamar credencial'
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const token = params.get('token')
    if (!token) {
      setLoading(false)
      setError('Enlace inválido. Falta el token de reclamo.')
      setClaimData(null)
      return
    }

    setError(null)
    setLoading(true)
    fetchClaimByToken(token)
      .then((data) => setClaimData(data))
      .catch((err) => {
        console.error('Error recuperando claim', err)
        setClaimData(null)
        setError(mapClaimErrorMessage(err))
      })
      .finally(() => setLoading(false))
  }, [location.search])

  useEffect(() => {
    if (!claimData) {
      setDecodedPayload(null)
      setDecodeError(null)
      return
    }
    try {
      const payload = decodeJwsPayload<DecodedPayload>(claimData.jws)
      setDecodedPayload(payload)
      setDecodeError(null)
    } catch (err) {
      console.error('Error decodificando JWS reclamado', err)
      setDecodedPayload(null)
      setDecodeError('No se pudo leer la credencial recibida. El JWS parece inválido.')
    }
  }, [claimData])

  const claims = useMemo(() => {
    if (!decodedPayload) return {}
    const nested = decodedPayload.claims
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, any>
    }
    return decodedPayload as Record<string, any>
  }, [decodedPayload])

  const issuerLabel = useMemo(() => {
    if (!claimData) return ''
    if (claimData.issuerId) return claimData.issuerId
    const parts = claimData.schemaId.split('.')
    return parts.length ? parts[0] : claimData.schemaId
  }, [claimData])

  const credentialTitle = useMemo(() => {
    if (!claimData) return ''
    return (claims.titulo as string) || claimData.schemaId
  }, [claims, claimData])

  const holderName = useMemo(() => {
    return (claims.nombreCompleto as string) || (claims.name as string) || ''
  }, [claims])

  const issuedAt = useMemo(() => {
    if (claims.fecha) return claims.fecha as string
    if (claimData?.metadata?.createdAt) return claimData.metadata.createdAt
    return ''
  }, [claimData?.metadata?.createdAt, claims])

  const summaryClaims = useMemo(() => {
    return Object.entries(claims).slice(0, 4)
  }, [claims])

  const computeExpiry = (): string | undefined => {
    if (decodedPayload?.expiry && typeof decodedPayload.expiry === 'string') {
      return decodedPayload.expiry
    }
    if (typeof decodedPayload?.exp === 'number') {
      return new Date(decodedPayload.exp * 1000).toISOString()
    }
    if (claimData?.metadata?.expiresAt) {
      return claimData.metadata.expiresAt
    }
    return undefined
  }

  const handleSave = async () => {
    if (!claimData) return
    if (!decodedPayload || decodeError) {
      setError('No se pudo agregar la credencial porque el payload es inválido.')
      return
    }
    setSaving(true)
    try {
      const existing = credentials.find(
        (item) => item.id === claimData.credentialId || item.jws === claimData.jws,
      )
      if (existing) {
        toast.success('Esta credencial ya está en tu wallet.')
        navigate(`/credentials/${existing.id}`)
        return
      }

      const expiry = computeExpiry()
      const subjectId = decodedPayload.subjectId || decodedPayload.sub
      const status =
        claimData.metadata?.status?.toUpperCase() === 'ISSUED' ? 'VALID' : 'UNKNOWN'
      const newId =
        claimData.credentialId ||
        (crypto.randomUUID ? crypto.randomUUID() : `cred-${Date.now().toString()}`)

      const stored: StoredCredential = {
        id: newId,
        jws: claimData.jws,
        schemaId: claimData.schemaId,
        subjectId,
        claims,
        expiry,
        credentialStatus: status,
        lastVerifiedAt: new Date().toISOString(),
      }

      addLocalCredential(stored)
      toast.success('Credencial agregada correctamente a tu wallet.')
      navigate(`/credentials/${stored.id}`)
    } catch (err) {
      console.error('Error guardando credencial reclamada', err)
      setError('No se pudo guardar la credencial. Inténtalo nuevamente.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Reclamar credencial</p>
          <h2>Agregar credencial enviada</h2>
          <p className="page-subtitle">
            Si el enlace es válido, podrás revisarlo y guardarlo en tu wallet.
          </p>
        </div>
        <button className="text-link" type="button" onClick={() => navigate('/')}>
          ← Volver
        </button>
      </header>

      {loading && (
        <div className="form-card">
          <p className="page-subtitle">Buscando tu credencial…</p>
          <p className="muted">Validando el token de reclamo.</p>
        </div>
      )}

      {!loading && error && (
        <div className="form-card">
          <p className="error-text">{error}</p>
          <div className="confirm-actions">
            <button className="primary-button" type="button" onClick={() => navigate('/')}>
              Volver al inicio
            </button>
          </div>
        </div>
      )}

      {!loading && !error && claimData && (
        <div className="form-card">
          <p className="eyebrow">Se encontró una credencial</p>
          <h3>{credentialTitle}</h3>
          <p className="page-subtitle">
            Emisor: <strong>{issuerLabel}</strong>
          </p>
          {holderName && (
            <p className="page-subtitle">
              Titular: <strong>{holderName}</strong>
            </p>
          )}
          {claimData.version && (
            <p className="muted">
              Tipo: {claimData.schemaId} • v{claimData.version}
            </p>
          )}
          <div className="featured-claims">
            {holderName && (
              <div className="pill">
                <span className="pill-label">Nombre completo</span>
                <strong>{holderName}</strong>
              </div>
            )}
            {credentialTitle && (
              <div className="pill">
                <span className="pill-label">Título</span>
                <strong>{credentialTitle}</strong>
              </div>
            )}
            {issuedAt && (
              <div className="pill">
                <span className="pill-label">Emitido</span>
                <strong>{new Date(issuedAt).toLocaleDateString()}</strong>
              </div>
            )}
            {computeExpiry() && (
              <div className="pill">
                <span className="pill-label">Expira</span>
                <strong>{new Date(computeExpiry() as string).toLocaleDateString()}</strong>
              </div>
            )}
          </div>
          <p className="muted">
            Al agregarla a tu wallet podrás verla más tarde, mostrar su QR y verificar su estado.
          </p>

          {summaryClaims.length > 0 && (
            <>
              <h4>Campos destacados</h4>
              <table>
                <thead>
                  <tr>
                    <th>Campo</th>
                    <th>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {summaryClaims.map(([key, value]) => (
                    <tr key={key}>
                      <td>{key}</td>
                      <td>
                        <pre>{JSON.stringify(value, null, 2)}</pre>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {decodeError && <p className="error-text">{decodeError}</p>}
          <div className="confirm-actions">
            <button className="text-link" type="button" onClick={() => navigate('/')}>
              Cancelar
            </button>
            <button
              className="primary-button"
              type="button"
              disabled={saving || Boolean(decodeError)}
              onClick={() => {
                void handleSave()
              }}
            >
              {saving ? 'Agregando...' : 'Agregar a mi wallet'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export default ClaimCredentialPage
