import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

interface UnlockResult {
  success: boolean
  lockedOut: boolean
  lockoutRemainingMs?: number
}

interface PinLockContextValue {
  locked: boolean
  hasPin: boolean
  setupPin: (pin: string) => Promise<void>
  unlockWithPin: (pin: string) => Promise<UnlockResult>
  verifyCurrentPin: (pin: string) => Promise<boolean>
  lock: () => void
}

interface PinMeta {
  failedAttempts: number
  lockoutUntil?: string
}

const STORAGE_KEY = 'issuerWalletPinHash'
const PIN_META_KEY = 'issuerWalletPinMeta'
const INACTIVITY_MS = 5 * 60 * 1000 // 5 minutos de inactividad predeterminados
const MAX_PIN_ATTEMPTS = 5
const LOCKOUT_MS = 30 * 1000

const PinLockContext = createContext<PinLockContextValue | undefined>(undefined)

const hashPin = async (pin: string): Promise<string> => {
  const data = new TextEncoder().encode(pin)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function PinLockProvider({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState<boolean>(true)
  const [hasPin, setHasPin] = useState<boolean>(false)
  const inactivityTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const existing = localStorage.getItem(STORAGE_KEY)
    setHasPin(Boolean(existing))
    setLocked(true)
  }, [])

  const lock = useCallback(() => {
    setLocked(true)
  }, [])

  const resetInactivity = useCallback(() => {
    if (inactivityTimer.current) {
      window.clearTimeout(inactivityTimer.current)
    }
    inactivityTimer.current = window.setTimeout(() => {
      lock()
    }, INACTIVITY_MS)
  }, [lock])

  useEffect(() => {
    const events: Array<keyof WindowEventMap> = ['click', 'keydown', 'touchstart']
    events.forEach((ev) => window.addEventListener(ev, resetInactivity, { passive: true }))
    resetInactivity()
    return () => {
      if (inactivityTimer.current) {
        window.clearTimeout(inactivityTimer.current)
      }
      events.forEach((ev) => window.removeEventListener(ev, resetInactivity))
    }
  }, [resetInactivity])

  const setupPin = useCallback(async (pin: string) => {
    const hashed = await hashPin(pin)
    localStorage.setItem(STORAGE_KEY, hashed)
    resetPinMeta()
    setHasPin(true)
    setLocked(false)
  }, [])

  const unlockWithPin = useCallback(async (pin: string): Promise<UnlockResult> => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      setHasPin(false)
      setLocked(true)
      return { success: false, lockedOut: false }
    }
    const meta = loadPinMeta()
    if (meta.lockoutUntil) {
      const now = Date.now()
      const lockoutTs = new Date(meta.lockoutUntil).getTime()
      if (now < lockoutTs) {
        return { success: false, lockedOut: true, lockoutRemainingMs: lockoutTs - now }
      }
    }

    const hashed = await hashPin(pin)
    const match = hashed === stored
    if (match) {
      resetPinMeta()
      setLocked(false)
      return { success: true, lockedOut: false }
    }

    const failedAttempts = (meta.failedAttempts ?? 0) + 1
    if (failedAttempts >= MAX_PIN_ATTEMPTS) {
      const lockoutDate = new Date(Date.now() + LOCKOUT_MS).toISOString()
      const updatedMeta: PinMeta = { failedAttempts, lockoutUntil: lockoutDate }
      savePinMeta(updatedMeta)
      return { success: false, lockedOut: true, lockoutRemainingMs: LOCKOUT_MS }
    }
    savePinMeta({ failedAttempts })
    return { success: false, lockedOut: false }
  }, [])

  const verifyCurrentPin = useCallback(async (pin: string): Promise<boolean> => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return false
    const hashed = await hashPin(pin)
    return hashed === stored
  }, [])

  const value: PinLockContextValue = {
    locked,
    hasPin,
    lock,
    setupPin,
    unlockWithPin,
    verifyCurrentPin,
  }

  if (locked) {
    return (
      <PinLockContext.Provider value={value}>
        {hasPin ? <UnlockPinScreen /> : <SetupPinScreen />}
      </PinLockContext.Provider>
    )
  }

  return <PinLockContext.Provider value={value}>{children}</PinLockContext.Provider>
}

export const usePinLock = () => {
  const ctx = useContext(PinLockContext)
  if (!ctx) {
    throw new Error('usePinLock debe usarse dentro de PinLockProvider')
  }
  return ctx
}

// TODO: En el futuro, ajustar longitud mínima/máxima del PIN o reemplazar por WebAuthn/biometría.

function SetupPinScreen() {
  const { setupPin } = usePinLock()
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const pinRegex = /^\d{4,6}$/
    if (!pinRegex.test(pin)) {
      setError('El PIN debe tener 4 a 6 dígitos numéricos.')
      return
    }
    if (pin !== confirm) {
      setError('El PIN y su confirmación no coinciden.')
      return
    }
    await setupPin(pin)
  }

  return (
    <div className="pin-screen">
      <div className="pin-card">
        <p className="eyebrow">Configurar PIN</p>
        <h2>Protege tu wallet</h2>
        <form onSubmit={handleSubmit} className="pin-form">
          <label htmlFor="pin">PIN</label>
          <input
            id="pin"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            type="password"
            inputMode="numeric"
            maxLength={6}
            minLength={4}
            autoFocus
          />
          <label htmlFor="pinConfirm">Confirmar PIN</label>
          <input
            id="pinConfirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            type="password"
            inputMode="numeric"
            maxLength={6}
            minLength={4}
          />
          <button className="primary-button" type="submit">
            Guardar PIN
          </button>
          {error && <p className="error-text">{error}</p>}
        </form>
      </div>
    </div>
  )
}

function UnlockPinScreen() {
  const { unlockWithPin } = usePinLock()
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [lockoutMessage, setLockoutMessage] = useState<string | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
      }
    }
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setLockoutMessage(null)
    const result = await unlockWithPin(pin)
    if (result.success) {
      setPin('')
      return
    }
    if (result.lockedOut) {
      const updateCountdown = () => {
        if (!result.lockoutRemainingMs) return
        const seconds = Math.max(0, Math.ceil(result.lockoutRemainingMs / 1000))
        setLockoutMessage(`Demasiados intentos. Intenta nuevamente en ${seconds}s.`)
      }
      updateCountdown()
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
      }
      timerRef.current = window.setInterval(() => {
        if (result.lockoutRemainingMs) {
          result.lockoutRemainingMs -= 1000
          if (result.lockoutRemainingMs <= 0 && timerRef.current) {
            window.clearInterval(timerRef.current)
            setLockoutMessage(null)
          } else {
            updateCountdown()
          }
        }
      }, 1000)
    } else {
      setError('PIN incorrecto.')
      setPin('')
    }
  }

  return (
    <div className="pin-screen">
      <div className="pin-card">
        <p className="eyebrow">Desbloquear</p>
        <h2>Ingresa tu PIN</h2>
        <form onSubmit={handleSubmit} className="pin-form">
          <label htmlFor="pinUnlock">PIN</label>
          <input
            id="pinUnlock"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            type="password"
            inputMode="numeric"
            maxLength={6}
            minLength={4}
            autoFocus
          />
          <button className="primary-button" type="submit">
            Desbloquear
          </button>
          {lockoutMessage && <p className="error-text">{lockoutMessage}</p>}
          {error && <p className="error-text">{error}</p>}
        </form>
      </div>
    </div>
  )
}

function loadPinMeta(): PinMeta {
  const raw = localStorage.getItem(PIN_META_KEY)
  if (!raw) return { failedAttempts: 0 }
  try {
    return JSON.parse(raw) as PinMeta
  } catch (error) {
    localStorage.removeItem(PIN_META_KEY)
    return { failedAttempts: 0 }
  }
}

function savePinMeta(meta: PinMeta): void {
  localStorage.setItem(PIN_META_KEY, JSON.stringify(meta))
}

function resetPinMeta(): void {
  savePinMeta({ failedAttempts: 0 })
}
