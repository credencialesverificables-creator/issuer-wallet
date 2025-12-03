import { getAllCredentials, replaceAllCredentials } from '../storage/credentials'
import type { StoredCredential } from '../types/StoredCredential'

interface WalletBackupPlain {
  version: 1
  createdAt: string
  credentials: StoredCredential[]
}

interface WalletBackupFile {
  format: 'ISSUER_WALLET_V1'
  salt: string
  iv: string
  ciphertext: string
}

const encodeBase64 = (buffer: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)))

const decodeBase64 = (str: string): Uint8Array => {
  const binary = atob(str)
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

const deriveKey = async (password: string, salt: ArrayBuffer): Promise<CryptoKey> => {
  const enc = new TextEncoder()
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export const createBackup = async (password: string): Promise<Blob> => {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ivForCrypto = Uint8Array.from(iv)
  const key = await deriveKey(password, salt.buffer as ArrayBuffer)

  const plain: WalletBackupPlain = {
    version: 1,
    createdAt: new Date().toISOString(),
    credentials: getAllCredentials(),
  }
  const encoded = new TextEncoder().encode(JSON.stringify(plain))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivForCrypto }, key, encoded)

  const backup: WalletBackupFile = {
    format: 'ISSUER_WALLET_V1',
    salt: encodeBase64(salt.buffer),
    iv: encodeBase64(iv.buffer),
    ciphertext: encodeBase64(ciphertext),
  }

  const content = JSON.stringify(backup, null, 2)
  return new Blob([content], { type: 'application/json' })
}

export const restoreBackup = async (
  password: string,
  fileContent: string,
): Promise<StoredCredential[]> => {
  let parsed: WalletBackupFile
  try {
    parsed = JSON.parse(fileContent) as WalletBackupFile
  } catch (error) {
    throw new Error('Archivo inválido o corrupto.')
  }

  if (parsed.format !== 'ISSUER_WALLET_V1') {
    throw new Error('Formato de backup no soportado.')
  }

  const salt = decodeBase64(parsed.salt)
  const iv = decodeBase64(parsed.iv)
  const ivForCrypto = Uint8Array.from(iv)
  const key = await deriveKey(password, salt.buffer as ArrayBuffer)
  const cipherBytes = decodeBase64(parsed.ciphertext)
  const cipherSource: BufferSource = new Uint8Array(cipherBytes)

  let decrypted: ArrayBuffer
  try {
    decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivForCrypto }, key, cipherSource)
  } catch (error) {
    throw new Error('Contraseña incorrecta o archivo corrupto.')
  }

  let plain: WalletBackupPlain
  try {
    const json = new TextDecoder().decode(new Uint8Array(decrypted))
    plain = JSON.parse(json) as WalletBackupPlain
  } catch (error) {
    throw new Error('No se pudo leer el contenido del backup.')
  }

  if (plain.version !== 1 || !Array.isArray(plain.credentials)) {
    throw new Error('Versión de backup no soportada.')
  }

  replaceAllCredentials(plain.credentials)
  return plain.credentials
}
