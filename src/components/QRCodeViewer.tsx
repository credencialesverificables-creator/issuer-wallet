import { QRCodeCanvas } from 'qrcode.react'
import '../App.css'

interface QRCodeViewerProps {
  value: string
}

const QRCodeViewer = ({ value }: QRCodeViewerProps) => (
  <section className="qr-section">
    <h3>QR de la credencial</h3>
    <p className="qr-subtitle">Comparte este QR cuando debas presentar la credencial.</p>
    <div className="qr-wrapper">
      <QRCodeCanvas value={value} size={220} level="M" />
    </div>
  </section>
)

export default QRCodeViewer
