import type { ClaimErrorBody, ClaimResponse } from '../types/claim'
import type { CredentialDetail, CredentialSummary } from '../types/credential'

/**
 * Base de la API. Si no se define VITE_API_BASE_URL usamos relativo para aprovechar el proxy de Vite (/api -> 8080).
 */
const rawBase = import.meta.env.VITE_API_BASE_URL?.trim()
export const API_BASE_URL = rawBase ? rawBase.replace(/\/$/, '') : ''

export const DEFAULT_SUBJECT_ID = 'demo-subject'

async function handleResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`${fallbackMessage}. ${response.status}: ${text || response.statusText}`)
  }
  return response.json()
}

export async function fetchCredentials(subjectId: string = DEFAULT_SUBJECT_ID): Promise<CredentialSummary[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/subjects/${subjectId}/credentials`, {
      headers: { 'Content-Type': 'application/json' },
    })
    return handleResponse<CredentialSummary[]>(
      response,
      'No se pudo obtener la lista de credenciales desde el backend',
    )
  } catch (error) {
    throw new Error(
      'No fue posible cargar las credenciales. Verifica que issuer-service esté corriendo y accesible.',
    )
  }
}

export async function fetchCredentialDetail(
  subjectId: string,
  credentialId: string,
): Promise<CredentialDetail> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/subjects/${subjectId}/credentials/${credentialId}`,
      {
        headers: { 'Content-Type': 'application/json' },
      },
    )
    return handleResponse<CredentialDetail>(
      response,
      'La credencial solicitada no se pudo recuperar',
    )
  } catch (error) {
    throw new Error(
      'No fue posible obtener el detalle. Revisa tu conexión o la configuración del issuer-service.',
    )
  }
}

export class ClaimApiError extends Error {
  code?: string
  status?: number

  constructor(message: string, options?: { code?: string; status?: number }) {
    super(message)
    this.name = 'ClaimApiError'
    this.code = options?.code
    this.status = options?.status
  }
}

export async function fetchClaimByToken(token: string): Promise<ClaimResponse> {
  const url = `${API_BASE_URL}/api/claim/${encodeURIComponent(token)}`
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' } })

  if (!response.ok) {
    let errorCode: string | undefined
    let errorMessage = 'No se pudo reclamar la credencial.'
    try {
      const body = (await response.json()) as ClaimErrorBody
      errorCode = body.errorCode
      errorMessage = body.message || errorMessage
    } catch {
      // Ignorar parseos fallidos, usamos genérico
    }
    throw new ClaimApiError(errorMessage, { code: errorCode, status: response.status })
  }

  return response.json()
}
