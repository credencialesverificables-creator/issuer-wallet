import { type FormEvent, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import { useCredentialStore } from '../store/credentialStore'
import type { StoredCredential } from '../types/StoredCredential'
import { decodeJwsPayload } from '../utils/jws'

interface PayloadShape {
  schemaId?: string
  subjectId?: string
  sub?: string
  claims?: Record<string, any>
  expiry?: string
  exp?: number
  [key: string]: any
}

const AddCredential = () => {
  const navigate = useNavigate()
  const addLocalCredential = useCredentialStore((state) => state.addLocalCredential)
  const [jws, setJws] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isValidFormat = useMemo(() => {
    const parts = jws.trim().split('.')
    return parts.length === 3
  }, [jws])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const raw = jws.trim()
    if (!raw) {
      setError('Pega el JWS completo para continuar.')
      return
    }
    const segments = raw.split('.')
    if (segments.length !== 3) {
      setError('El JWS debe tener tres secciones separadas por puntos.')
      return
    }

    try {
      const payload = decodeJwsPayload<PayloadShape>(raw)
      const schemaId = payload.schemaId
      const subjectId = payload.subjectId || payload.sub
      const claims = payload.claims as Record<string, any> | undefined
      let expiry: string | undefined
      if (typeof payload.expiry === 'string') {
        expiry = payload.expiry
      } else if (typeof payload.exp === 'number') {
        expiry = new Date(payload.exp * 1000).toISOString()
      }

      if (!schemaId || !claims || typeof claims !== 'object') {
        setError('El payload debe incluir schemaId y claims.')
        return
      }

      const credential: StoredCredential = {
        id: crypto.randomUUID ? crypto.randomUUID() : `cred-${Date.now()}`,
        jws: raw,
        schemaId,
        subjectId,
        claims,
        expiry,
        credentialStatus: 'UNKNOWN',
      }

      setSaving(true)
      addLocalCredential(credential)
      navigate('/')
    } catch (err) {
      setError('No se pudo leer el payload del JWS. Verifica que sea válido.')
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>Agregar credencial</h2>
          <p className="page-subtitle">
            Pega el token JWS de la credencial. Lo decodificaremos localmente y quedará guardado solo
            en tu dispositivo.
          </p>
        </div>
        <button className="text-link" type="button" onClick={() => navigate(-1)}>
          ← Volver
        </button>
      </header>
      <form className="form-card" onSubmit={handleSubmit}>
        <label htmlFor="credentialJws">JWS completo</label>
        <textarea
          id="credentialJws"
          value={jws}
          onChange={(event) => setJws(event.target.value)}
          rows={6}
          placeholder="eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9..."
        />
        {!isValidFormat && jws.trim() && (
          <p className="error-text">Debe tener el formato HEADER.PAYLOAD.SIGNATURE</p>
        )}
        <button type="submit" className="primary-button" disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar credencial'}
        </button>
        {error && <p className="error-text">{error}</p>}
      </form>
    </section>
  )
}

export default AddCredential
