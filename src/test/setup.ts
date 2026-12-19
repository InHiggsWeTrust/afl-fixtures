import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // Filters live in the query string; start every test from a clean URL.
  window.history.replaceState(null, '', '/')
})
