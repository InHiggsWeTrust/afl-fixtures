import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import type {
  FilteredFixture,
  FixtureFilters,
  NormalizedFixture,
} from '../types/fixture'
import { NO_FILTERS, filterFixture } from '../utils/filterFixture'

export type FilterKey = keyof FixtureFilters

/** Order here is the order the params are written to the URL. */
const FILTER_KEYS = ['round', 'team', 'venue'] as const satisfies readonly FilterKey[]

/* -------------------------------------------------------------------------- */
/* URL <-> filters                                                            */
/* -------------------------------------------------------------------------- */

/** Reads the filter params from a query string. Values are not yet validated. */
export function parseFilters(search: string): FixtureFilters {
  const params = new URLSearchParams(search)
  const read = (key: FilterKey) => params.get(key)?.trim() || null
  return { round: read('round'), team: read('team'), venue: read('venue') }
}

/**
 * Writes the filters into a query string, leaving any unrelated params
 * (campaign tags and the like) untouched.
 */
export function buildSearch(currentSearch: string, filters: FixtureFilters): string {
  const params = new URLSearchParams(currentSearch)
  for (const key of FILTER_KEYS) {
    params.delete(key)
    const value = filters[key]
    if (value) params.set(key, value)
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

type CodeLookup = Map<string, string>

/** Case-insensitive lookup from any accepted spelling to the canonical code. */
function buildLookup(entries: Iterable<readonly [alias: string, code: string]>): CodeLookup {
  const lookup: CodeLookup = new Map()
  for (const [alias, code] of entries) lookup.set(alias.toLowerCase(), code)
  return lookup
}

function resolve(value: string | null, lookup: CodeLookup): string | null {
  return value ? (lookup.get(value.toLowerCase()) ?? null) : null
}

/**
 * Checks URL-supplied values against the loaded fixture. Anything unknown
 * (a typo, a stale link) becomes `null` rather than producing a confusing
 * empty page, and `?team=adel` or `?round=r3` resolve to their real codes.
 */
export function sanitizeFilters(
  requested: FixtureFilters,
  fixture: NormalizedFixture,
): FixtureFilters {
  const rounds = buildLookup(
    fixture.rounds.flatMap((round) => [
      [round.shortName, round.code],
      [round.code, round.code],
    ]),
  )
  const teams = buildLookup(fixture.teams.map((team) => [team.code, team.code]))
  const venues = buildLookup(fixture.venues.map((venue) => [venue.code, venue.code]))

  return {
    round: resolve(requested.round, rounds),
    team: resolve(requested.team, teams),
    venue: resolve(requested.venue, venues),
  }
}

/* -------------------------------------------------------------------------- */
/* A tiny external store over `location.search`                               */
/* -------------------------------------------------------------------------- */

const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Back/forward navigation changes the URL without going through us.
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

function getSearch(): string {
  return window.location.search
}

function getServerSearch(): string {
  return ''
}

/**
 * `replaceState`, not `pushState`: filters are view state rather than
 * navigation, so tapping through 27 round pills should not leave 27 entries
 * for the Back button to wade through. The URL is still always shareable.
 */
function writeSearch(search: string): void {
  if (search === window.location.search) return
  const { pathname, hash } = window.location
  window.history.replaceState(window.history.state, '', `${pathname}${search}${hash}`)
  // History updates fire no event of their own, so notify subscribers.
  listeners.forEach((listener) => listener())
}

/* -------------------------------------------------------------------------- */
/* Hook                                                                       */
/* -------------------------------------------------------------------------- */

const EMPTY_RESULT: FilteredFixture = { matches: [], byes: [] }

export interface UseFixtureFiltersResult extends FilteredFixture {
  /** Active filters, validated against the fixture once it has loaded. */
  filters: FixtureFilters
  setFilter: (key: FilterKey, value: string | null) => void
  resetFilters: () => void
  hasActiveFilters: boolean
}

/**
 * Round / team / venue filter state whose single source of truth is the URL
 * query string (`?round=R03&team=ADEL&venue=AO`). Filtered views are
 * therefore shareable, survive a refresh, and follow Back/Forward.
 */
export function useFixtureFilters(fixture: NormalizedFixture | undefined): UseFixtureFiltersResult {
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch)

  const requested = useMemo(() => parseFilters(search), [search])
  const { round, team, venue } = fixture ? sanitizeFilters(requested, fixture) : requested

  // Keyed on the primitive values so a rewritten-but-equivalent URL does not
  // produce a new object and needlessly re-filter.
  const filters = useMemo<FixtureFilters>(() => ({ round, team, venue }), [round, team, venue])

  const result = useMemo(
    () => (fixture ? filterFixture(fixture, filters) : EMPTY_RESULT),
    [fixture, filters],
  )

  // Once the fixture is known, tidy the address bar: drop values that did not
  // resolve and normalise the ones that did. Until then there is nothing to
  // validate against, so the URL is left exactly as the visitor supplied it.
  useEffect(() => {
    if (!fixture) return
    writeSearch(buildSearch(window.location.search, filters))
  }, [fixture, filters])

  const setFilter = useCallback((key: FilterKey, value: string | null) => {
    const current = parseFilters(window.location.search)
    writeSearch(buildSearch(window.location.search, { ...current, [key]: value }))
  }, [])

  const resetFilters = useCallback(() => {
    writeSearch(buildSearch(window.location.search, NO_FILTERS))
  }, [])

  return {
    ...result,
    filters,
    setFilter,
    resetFilters,
    hasActiveFilters: Boolean(round || team || venue),
  }
}
