import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildRawFixture } from '../test/fixtures'
import { jsonResponse } from '../test/render'
import {
  FIXTURE_TIMEOUT_MS,
  FixtureApiError,
  fetchFixture,
  getFixtureApiUrl,
  getTeamLogoUrl,
} from './fixture'

function stubFetch(implementation: typeof fetch) {
  const mock = vi.fn(implementation)
  vi.stubGlobal('fetch', mock)
  return mock
}

/** A request that never answers, but does honour its abort signal. */
const hangingFetch: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () =>
      reject(new DOMException('The operation was aborted.', 'AbortError')),
    )
  })

describe('configuration', () => {
  it('reads the endpoint from the environment', () => {
    expect(getFixtureApiUrl()).toBe('https://fixture.test/api/fixture')
  })

  it('treats a blank value as not configured', () => {
    vi.stubEnv('VITE_FIXTURE_API_URL', '   ')

    expect(getFixtureApiUrl()).toBeNull()
  })
})

describe('getTeamLogoUrl', () => {
  it('builds the logo URL from the squad code', () => {
    expect(getTeamLogoUrl('ADEL')).toBe('https://logos.test/logos/ADEL.svg')
    expect(getTeamLogoUrl('GWS')).toBe('https://logos.test/logos/GWS.svg')
  })

  it('tolerates a trailing slash on the base URL', () => {
    vi.stubEnv('VITE_TEAM_LOGO_BASE_URL', 'https://logos.test/logos//')

    expect(getTeamLogoUrl('RICH')).toBe('https://logos.test/logos/RICH.svg')
  })

  it('encodes the code so it cannot alter the path', () => {
    expect(getTeamLogoUrl('A/B?c')).toBe('https://logos.test/logos/A%2FB%3Fc.svg')
  })

  it('returns null when no logo bucket is configured, or there is no code', () => {
    expect(getTeamLogoUrl('')).toBeNull()

    vi.stubEnv('VITE_TEAM_LOGO_BASE_URL', '')
    expect(getTeamLogoUrl('ADEL')).toBeNull()
  })
})

describe('fetchFixture', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('requests the configured endpoint and returns the payload', async () => {
    const payload = buildRawFixture()
    const fetchMock = stubFetch(async () => jsonResponse(payload))

    await expect(fetchFixture()).resolves.toEqual(payload)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'https://fixture.test/api/fixture',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('fails with a config error, without a request, when no endpoint is set', async () => {
    vi.stubEnv('VITE_FIXTURE_API_URL', '')
    const fetchMock = stubFetch(async () => jsonResponse({}))

    await expect(fetchFixture()).rejects.toMatchObject({
      name: 'FixtureApiError',
      kind: 'config',
      isRetryable: false,
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a server error as retryable', async () => {
    stubFetch(async () => jsonResponse({ message: 'down' }, 503))

    await expect(fetchFixture()).rejects.toMatchObject({
      kind: 'http',
      status: 503,
      isRetryable: true,
    })
  })

  it('reports a client error as not worth retrying', async () => {
    stubFetch(async () => jsonResponse({ message: 'Forbidden' }, 403))

    await expect(fetchFixture()).rejects.toMatchObject({
      kind: 'http',
      status: 403,
      isRetryable: false,
    })
  })

  it('reports a network failure', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch')
    })

    const error = await fetchFixture().catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(FixtureApiError)
    expect(error).toMatchObject({ kind: 'network', isRetryable: true })
    // The low-level reason is kept for debugging but not shown to users.
    expect((error as FixtureApiError).message).not.toContain('Failed to fetch')
    expect((error as FixtureApiError).cause).toBeInstanceOf(TypeError)
  })

  it('reports a body that is not JSON', async () => {
    stubFetch(async () => new Response('<html>Bad gateway</html>', { status: 200 }))

    await expect(fetchFixture()).rejects.toMatchObject({ kind: 'parse' })
  })

  it.each([
    ['an object without phases', { competitionName: 'AFL' }],
    ['phases that are not a list', { phases: 'none' }],
    ['null', null],
    ['an array', []],
  ])('rejects %s as an unexpected response', async (_label, body) => {
    stubFetch(async () => jsonResponse(body))

    await expect(fetchFixture()).rejects.toMatchObject({ kind: 'parse' })
  })

  it('times out a request that never answers', async () => {
    vi.useFakeTimers()
    stubFetch(hangingFetch)

    const outcome = fetchFixture().catch((caught: unknown) => caught)
    await vi.advanceTimersByTimeAsync(FIXTURE_TIMEOUT_MS)

    expect(await outcome).toMatchObject({ kind: 'timeout', isRetryable: true })
  })

  it('passes a caller’s cancellation through instead of reporting a failure', async () => {
    stubFetch(hangingFetch)
    const controller = new AbortController()

    const outcome = fetchFixture(controller.signal).catch((caught: unknown) => caught)
    controller.abort()
    const error = await outcome

    // TanStack Query needs to see the original abort to treat it as a cancel.
    expect(error).not.toBeInstanceOf(FixtureApiError)
    expect(error).toMatchObject({ name: 'AbortError' })
  })

  it('does not start a request for an already-cancelled signal', async () => {
    stubFetch(async (_input, init) => {
      init?.signal?.throwIfAborted()
      return jsonResponse(buildRawFixture())
    })

    await expect(fetchFixture(AbortSignal.abort())).rejects.not.toBeInstanceOf(FixtureApiError)
  })
})
