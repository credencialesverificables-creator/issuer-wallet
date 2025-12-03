const base64UrlToUint8 = (value: string): Uint8Array => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * Decodifica el payload de un JWS (Base64URL UTF-8) y lo retorna como objeto.
 * Lanza si el token no tiene el formato esperado o no se puede parsear.
 */
export function decodeJwsPayload<T = unknown>(jws: string): T {
  const segments = jws.split('.')
  if (segments.length < 2) {
    throw new Error('El JWS debe contener al menos header y payload')
  }
  const payloadBase64 = segments[1]

  try {
    const bytes = base64UrlToUint8(payloadBase64)
    const jsonString = new TextDecoder('utf-8').decode(bytes)
    return JSON.parse(jsonString) as T
  } catch (error) {
    throw new Error('No se pudo decodificar el payload del JWS')
  }
}
