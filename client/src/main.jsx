import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { wakeServer } from './services/serverStatus'
import { startPwa } from './utils/pwa'
import UpdatePrompt from './components/UpdatePrompt'

wakeServer()
startPwa()

// Pages don't zoom; photos do, while two fingers hold them (components/PinchZoom.jsx).
// iPhone Safari ignores user-scalable=no in index.html, so its pinch is stopped here.
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <UpdatePrompt />
  </StrictMode>,
)
