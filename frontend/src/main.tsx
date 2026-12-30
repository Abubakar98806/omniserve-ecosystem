import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
import './index.css'
import { ApiError } from './lib/api'
import { SessionProvider } from './state/SessionProvider'
import { ToastProvider } from './state/ToastProvider'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      refetchOnWindowFocus: true,
      // Retrying cannot fix auth, tenant, missing-resource or validation errors.
      retry: (failureCount, error) => !(error instanceof ApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 2,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </SessionProvider>
      </QueryClientProvider>
    </ToastProvider>
  </StrictMode>,
)
