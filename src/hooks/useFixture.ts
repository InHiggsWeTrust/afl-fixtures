import { useQuery } from '@tanstack/react-query'
import { FixtureApiError, fetchFixture } from '../api/fixture'
import { normalizeFixture } from '../utils/normalizeFixture'

export const fixtureQueryKey = ['fixture'] as const

const MAX_RETRIES = 2

/**
 * Loads the season fixture.
 *
 * The cache holds the raw API response; `select` derives the flat,
 * render-ready model from it. TanStack Query memoizes `select` against the
 * cached data and this module-level function reference, so normalization
 * runs once per successful fetch, not once per render or per subscriber.
 */
export function useFixture(enabled = true) {
  return useQuery({
    queryKey: fixtureQueryKey,
    queryFn: ({ signal }) => fetchFixture(signal),
    enabled,
    select: normalizeFixture,
    staleTime: 5 * 60 * 1000,
    retry: (failureCount, error) =>
      failureCount < MAX_RETRIES && !(error instanceof FixtureApiError && !error.isRetryable),
  })
}
