import { Link, Outlet } from 'react-router-dom'
import '../App.css'

const Layout = () => (
  <div className="app-shell">
    <header className="app-header">
      <div>
        <p className="eyebrow">PWA • issuer-wallet</p>
        <h1>Wallet de credenciales</h1>
        <p className="app-subtitle">Guarda, revisa y comparte tus certificados firmados.</p>
      </div>
      <nav className="nav-links">
        <Link to="/" className="nav-link">
          Mis credenciales
        </Link>
        <Link to="/add-credential" className="nav-link accent">
          Agregar credencial
        </Link>
        <Link to="/settings" className="nav-link">
          Configuración
        </Link>
      </nav>
    </header>
    <main className="app-content">
      <Outlet />
    </main>
  </div>
)

export default Layout
