import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/outfit'
import './styles/tokens.css'
import './index.css'
import App from './App.tsx'
import { createQueryClient } from './queries'

// Lets the installed app open without a connection. Off in development, where it would serve old code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
