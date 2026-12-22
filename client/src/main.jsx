import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { wakeServer } from './services/serverStatus'
import { startPwa } from './utils/pwa'
import UpdatePrompt from './components/UpdatePrompt'

wakeServer()
startPwa()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <UpdatePrompt />
  </StrictMode>,
)
