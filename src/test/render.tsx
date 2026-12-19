import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'

/** Renders with an isolated query cache, so no data leaks between tests. */
export function renderWithQueryClient(ui: ReactElement) {
  const queryClient = new QueryClient({
    // Retries still happen (the hook decides how many); they just don't wait.
    defaultOptions: { queries: { retryDelay: 0 } },
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
