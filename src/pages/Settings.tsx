import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import { usePinLock } from '../security/PinLockContext'
import { createBackup, restoreBackup } from '../security/backup'

const pinRegex = /^\d{4,6}$/

const Settings = () => {
  const { verifyCurrentPin, setupPin } = usePinLock()
  const navigate = useNavigate()
  useEffect(() => {
    document.title = 'Issuer Wallet – Configuración'
  }, [])

  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [pinMessage, setPinMessage] = useState<string | null>(null)

  const [backupPassword, setBackupPassword] = useState('')
  const [backupConfirm, setBackupConfirm] = useState('')
  const [backupMessage, setBackupMessage] = useState<string | null>(null)
  const [importPassword, setImportPassword] = useState('')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleChangePin = async (event: React.FormEvent) => {
    event.preventDefault()
    setPinMessage(null)
    if (!pinRegex.test(newPin)) {
      setPinMessage('El nuevo PIN debe tener 4 a 6 dígitos.')
      return
    }
    if (newPin !== confirmPin) {
      setPinMessage('El PIN y su confirmación no coinciden.')
      return
    }
    setBusy(true)
    const ok = await verifyCurrentPin(currentPin)
    if (!ok) {
      setPinMessage('PIN actual incorrecto.')
      setBusy(false)
      return
    }
    await setupPin(newPin)
    setCurrentPin('')
    setNewPin('')
    setConfirmPin('')
    setPinMessage('PIN actualizado correctamente.')
    setBusy(false)
  }

  const handleExport = async (event: React.FormEvent) => {
    event.preventDefault()
    setBackupMessage(null)
    if (!backupPassword || backupPassword !== backupConfirm) {
      setBackupMessage('La contraseña debe coincidir.')
      return
    }
    try {
      setBusy(true)
      const blob = await createBackup(backupPassword)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `issuer-wallet-backup-${new Date().toISOString()}.wallet`
      link.click()
      URL.revokeObjectURL(url)
      setBackupMessage('Backup cifrado generado y descargado.')
    } catch (error) {
      setBackupMessage('No se pudo generar el backup.')
    } finally {
      setBusy(false)
    }
  }

  const handleImport = async (event: React.FormEvent) => {
    event.preventDefault()
    setImportMessage(null)
    if (!importFile) {
      setImportMessage('Selecciona un archivo .wallet')
      return
    }
    try {
      setBusy(true)
      const text = await importFile.text()
      const restored = await restoreBackup(importPassword, text)
      setImportMessage(`Importación completada. Se cargaron ${restored.length} credenciales.`)
      navigate('/')
    } catch (error) {
      setImportMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>Configuración</h2>
          <p className="page-subtitle">Protege tu wallet y guarda backups cifrados.</p>
        </div>
        <button type="button" className="text-link" onClick={() => navigate(-1)}>
          ← Volver
        </button>
      </header>

      <div className="settings-grid">
        <div className="form-card">
          <p className="eyebrow">Seguridad</p>
          <h3>Cambiar PIN</h3>
          <form className="pin-form" onSubmit={handleChangePin}>
            <label htmlFor="currentPin">PIN actual</label>
            <input
              id="currentPin"
              type="password"
              inputMode="numeric"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              maxLength={6}
              minLength={4}
            />
            <label htmlFor="newPin">Nuevo PIN (4-6 dígitos)</label>
            <input
              id="newPin"
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              maxLength={6}
              minLength={4}
            />
            <label htmlFor="confirmPin">Confirmar nuevo PIN</label>
            <input
              id="confirmPin"
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              maxLength={6}
              minLength={4}
            />
            <button className="primary-button" type="submit" disabled={busy}>
              Cambiar PIN
            </button>
            {pinMessage && <p className="muted">{pinMessage}</p>}
          </form>
        </div>

        <div className="form-card">
          <p className="eyebrow">Backup</p>
          <h3>Exportar wallet cifrada</h3>
          <form className="pin-form" onSubmit={handleExport}>
            <label htmlFor="backupPassword">Contraseña</label>
            <input
              id="backupPassword"
              type="password"
              value={backupPassword}
              onChange={(e) => setBackupPassword(e.target.value)}
            />
            <label htmlFor="backupConfirm">Confirmar contraseña</label>
            <input
              id="backupConfirm"
              type="password"
              value={backupConfirm}
              onChange={(e) => setBackupConfirm(e.target.value)}
            />
            <button className="primary-button" type="submit" disabled={busy}>
              Descargar backup
            </button>
            {backupMessage && <p className="muted">{backupMessage}</p>}
          </form>
        </div>

        <div className="form-card">
          <p className="eyebrow">Restaurar</p>
          <h3>Importar wallet cifrada</h3>
          <form className="pin-form" onSubmit={handleImport}>
            <label htmlFor="importFile">Archivo .wallet</label>
            <input
              id="importFile"
              type="file"
              accept=".wallet,application/json"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
            />
            <label htmlFor="importPassword">Contraseña del backup</label>
            <input
              id="importPassword"
              type="password"
              value={importPassword}
              onChange={(e) => setImportPassword(e.target.value)}
            />
            <button className="primary-button" type="submit" disabled={busy}>
              Importar backup
            </button>
            {importMessage && <p className="muted">{importMessage}</p>}
          </form>
        </div>
      </div>
    </section>
  )
}

export default Settings
