import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import CredentialDetail from './pages/CredentialDetail'
import AddCredential from './pages/AddCredential'
import ClaimCredentialPage from './pages/ClaimCredentialPage'
import Settings from './pages/Settings'
import { usePeriodicVerificationScheduler } from './verification/scheduler'
import './App.css'

function App() {
  usePeriodicVerificationScheduler()
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="credentials/:credentialId" element={<CredentialDetail />} />
          <Route path="add-credential" element={<AddCredential />} />
          <Route path="claim" element={<ClaimCredentialPage />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
