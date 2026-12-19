import type { RawFixture } from '../types/fixture'

/**
 * Endpoints are injected at build time from `.env.local` (see `.env.example`)
 * rather than hard-coded, so they stay out of source control.
 */
function readEnv(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function getFixtureApiUrl(): string | null {
  return readEnv(import.meta.env.VITE_FIXTURE_API_URL)
}

/**
 * Logo URL for a squad code (`ADEL`, `GWS`, ...), or `null` when no logo
 * bucket is configured, in which case the UI falls back to a text badge.
 */
export function getTeamLogoUrl(code: string): string | null {
  const base = readEnv(import.meta.env.VITE_TEAM_LOGO_BASE_URL)
  if (!base || !code) return null
  return `${base.replace(/\/+$/, '')}/${encodeURIComponent(code)}.svg`
}

export type FixtureErrorKind = 'config' | 'network' | 'timeout' | 'http' | 'parse'

/** A request that has not answered by now is treated as failed. */
export const FIXTURE_TIMEOUT_MS = 15_000

/** A failure with a message that is safe to show to the user. */
export class FixtureApiError extends Error {
  readonly kind: FixtureErrorKind
  readonly status: number | undefined

  constructor(
    kind: FixtureErrorKind,
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(message, { cause: options?.cause })
    this.name = 'FixtureApiError'
    this.kind = kind
    this.status = options?.status
  }

  /** Retrying cannot fix a missing endpoint or a client-side (4xx) rejection. */
  get isRetryable(): boolean {
    if (this.kind === 'config') return false
    if (this.kind === 'http') return this.status === undefined || this.status >= 500
    return true
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Checks only the envelope. Individual rounds and matches are validated
 * during normalization, where a malformed entry is skipped instead of
 * failing the whole season.
 */
function isRawFixture(value: unknown): value is RawFixture {
  return isRecord(value) && Array.isArray(value.phases)
}

/**
 * Derives a signal that aborts when the caller's signal does *or* when the
 * time limit passes. Without it, a connection that never answers would
 * leave the UI on its loading skeleton indefinitely.
 */
function withTimeout(signal: AbortSignal | undefined, ms: number) {
  const controller = new AbortController()
  let timedOut = false

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, ms)
  const forwardAbort = () => controller.abort()

  if (signal?.aborted) forwardAbort()
  else signal?.addEventListener('abort', forwardAbort, { once: true })

  return {
    signal: controller.signal,
    didTimeOut: () => timedOut,
    dispose: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', forwardAbort)
    },
  }
}

export async function fetchFixture(signal?: AbortSignal): Promise<RawFixture> {
  const url = getFixtureApiUrl()
  if (!url) {
    throw new FixtureApiError(
      'config',
      'The fixture API is not configured. Copy .env.example to .env.local, set VITE_FIXTURE_API_URL, and restart the dev server.',
    )
  }

  const request = withTimeout(signal, FIXTURE_TIMEOUT_MS)
  let payload: unknown

  try {
    const response = await fetch(url, {
      signal: request.signal,
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) {
      throw new FixtureApiError(
        'http',
        `The fixture service responded with an error (HTTP ${response.status}).`,
        { status: response.status },
      )
    }

    // The body is still streaming here, so it stays under the same time limit.
    payload = await response.json()
  } catch (cause) {
    if (cause instanceof FixtureApiError) throw cause
    // Let TanStack Query see a cancellation as a cancellation, not a failure.
    if (signal?.aborted) throw cause
    if (request.didTimeOut()) {
      throw new FixtureApiError('timeout', 'The fixture service took too long to respond.', {
        cause,
      })
    }
    if (cause instanceof SyntaxError) {
      throw new FixtureApiError('parse', 'The fixture service returned an unreadable response.', {
        cause,
      })
    }
    throw new FixtureApiError(
      'network',
      'We couldn’t reach the fixture service. Check your connection and try again.',
      { cause },
    )
  } finally {
    request.dispose()
  }

  if (!isRawFixture(payload)) {
    throw new FixtureApiError('parse', 'The fixture service returned an unexpected response.')
  }

  return payload
}
