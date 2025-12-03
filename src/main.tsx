import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import './index.css'
import App from './App.tsx'
import { PinLockProvider } from './security/PinLockContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PinLockProvider>
      <Toaster position="top-right" />
      <App />
    </PinLockProvider>
  </StrictMode>,
)
