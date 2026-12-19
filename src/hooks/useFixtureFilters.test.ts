import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MATCH_IDS, buildFixture } from '../test/fixtures'
import type { NormalizedFixture } from '../types/fixture'
import { buildSearch, parseFilters, sanitizeFilters, useFixtureFilters } from './useFixtureFilters'

const fixture = buildFixture()

function visit(url: string) {
  window.history.replaceState(null, '', url)
}

function ids(result: { matches: { id: number }[] }) {
  return result.matches.map((match) => match.id)
}

describe('parseFilters', () => {
  it('reads the three filter params', () => {
    expect(parseFilters('?round=R03&team=ADEL&venue=AO')).toEqual({
      round: 'R03',
      team: 'ADEL',
      venue: 'AO',
    })
  })

  it('treats missing, empty and blank params as "all"', () => {
    expect(parseFilters('')).toEqual({ round: null, team: null, venue: null })
    expect(parseFilters('?round=&team=%20%20')).toEqual({ round: null, team: null, venue: null })
  })

  it('ignores unrelated params', () => {
    expect(parseFilters('?utm_source=email&team=CARL')).toEqual({
      round: null,
      team: 'CARL',
      venue: null,
    })
  })
})

describe('buildSearch', () => {
  it('writes active filters in a stable order', () => {
    expect(buildSearch('', { venue: 'AO', team: 'ADEL', round: 'R03' })).toBe(
      '?round=R03&team=ADEL&venue=AO',
    )
  })

  it('omits inactive filters, and the "?" when nothing is left', () => {
    expect(buildSearch('?round=R03', { round: null, team: 'ADEL', venue: null })).toBe('?team=ADEL')
    expect(buildSearch('?round=R03', { round: null, team: null, venue: null })).toBe('')
  })

  it('preserves params it does not own', () => {
    expect(buildSearch('?utm_source=email&round=R01', { round: 'R02', team: null, venue: null })).toBe(
      '?utm_source=email&round=R02',
    )
  })

  it('round-trips through parseFilters', () => {
    const filters = { round: 'F04', team: 'RICH', venue: 'MCG' }

    expect(parseFilters(buildSearch('', filters))).toEqual(filters)
  })
})

describe('sanitizeFilters', () => {
  it('keeps values that exist in the fixture', () => {
    const filters = { round: 'R12', team: 'CARL', venue: 'MCG' }

    expect(sanitizeFilters(filters, fixture)).toEqual(filters)
  })

  it('drops values that do not', () => {
    expect(sanitizeFilters({ round: 'R99', team: 'NOPE', venue: '???' }, fixture)).toEqual({
      round: null,
      team: null,
      venue: null,
    })
  })

  it('resolves case-insensitively, and accepts the short round name', () => {
    expect(sanitizeFilters({ round: 'r1', team: 'carl', venue: 'mcg' }, fixture)).toEqual({
      round: 'R01',
      team: 'CARL',
      venue: 'MCG',
    })
  })
})

describe('useFixtureFilters', () => {
  it('starts with no filters and every match and bye', () => {
    const { result } = renderHook(() => useFixtureFilters(fixture))

    expect(result.current.filters).toEqual({ round: null, team: null, venue: null })
    expect(result.current.hasActiveFilters).toBe(false)
    expect(result.current.matches).toHaveLength(8)
    expect(result.current.byes).toHaveLength(3)
  })

  it('initialises from the URL, so a shared link or refresh restores the view', () => {
    visit('/?round=R12&team=CARL')

    const { result } = renderHook(() => useFixtureFilters(fixture))

    expect(result.current.filters).toEqual({ round: 'R12', team: 'CARL', venue: null })
    expect(result.current.hasActiveFilters).toBe(true)
    expect(ids(result.current)).toEqual([MATCH_IDS.R12_CARL_BL])
  })

  it('writes filter changes to the URL', () => {
    const { result } = renderHook(() => useFixtureFilters(fixture))

    act(() => result.current.setFilter('round', 'R01'))
    expect(window.location.search).toBe('?round=R01')
    expect(ids(result.current)).toEqual([MATCH_IDS.R01_CARL_RICH, MATCH_IDS.R01_FREM_NM])

    act(() => result.current.setFilter('team', 'FREM'))
    expect(window.location.search).toBe('?round=R01&team=FREM')
    expect(ids(result.current)).toEqual([MATCH_IDS.R01_FREM_NM])

    act(() => result.current.setFilter('venue', 'OS'))
    expect(window.location.search).toBe('?round=R01&team=FREM&venue=OS')
    expect(ids(result.current)).toEqual([MATCH_IDS.R01_FREM_NM])
  })

  it('clears a single filter without touching the others', () => {
    visit('/?round=R01&team=FREM&venue=OS')
    const { result } = renderHook(() => useFixtureFilters(fixture))

    act(() => result.current.setFilter('team', null))

    expect(window.location.search).toBe('?round=R01&venue=OS')
    expect(result.current.filters).toEqual({ round: 'R01', team: null, venue: 'OS' })
  })

  it('resets every filter at once, keeping unrelated params', () => {
    visit('/?utm_source=email&round=R01&team=FREM&venue=OS')
    const { result } = renderHook(() => useFixtureFilters(fixture))

    act(() => result.current.resetFilters())

    expect(window.location.search).toBe('?utm_source=email')
    expect(result.current.hasActiveFilters).toBe(false)
    expect(result.current.matches).toHaveLength(8)
  })

  it('replaces the history entry rather than adding one per change', () => {
    const { result } = renderHook(() => useFixtureFilters(fixture))
    const before = window.history.length

    act(() => result.current.setFilter('round', 'R01'))
    act(() => result.current.setFilter('round', 'R11'))
    act(() => result.current.setFilter('round', 'R12'))

    expect(window.history.length).toBe(before)
  })

  it('preserves the path and hash', () => {
    visit('/fixtures#top')
    const { result } = renderHook(() => useFixtureFilters(fixture))

    act(() => result.current.setFilter('team', 'RICH'))

    expect(window.location.pathname).toBe('/fixtures')
    expect(window.location.hash).toBe('#top')
    expect(window.location.search).toBe('?team=RICH')
  })

  it('follows Back/Forward navigation', () => {
    const { result } = renderHook(() => useFixtureFilters(fixture))

    act(() => {
      visit('/?team=RICH')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(result.current.filters.team).toBe('RICH')
    expect(result.current.matches).toHaveLength(3)
  })

  it('shows a team’s bye when the team filter is combined with its bye round', () => {
    visit('/?round=R12&team=HAW')

    const { result } = renderHook(() => useFixtureFilters(fixture))

    expect(result.current.matches).toEqual([])
    expect(result.current.byes.map((bye) => bye.team.code)).toEqual(['HAW'])
  })

  describe('URL validation', () => {
    it('ignores unknown values and removes them from the URL', () => {
      visit('/?round=R99&team=CARL&venue=NOWHERE')

      const { result } = renderHook(() => useFixtureFilters(fixture))

      expect(result.current.filters).toEqual({ round: null, team: 'CARL', venue: null })
      expect(window.location.search).toBe('?team=CARL')
    })

    it('normalises case and short round names in the URL', () => {
      visit('/?round=r1&team=carl')

      const { result } = renderHook(() => useFixtureFilters(fixture))

      expect(result.current.filters).toEqual({ round: 'R01', team: 'CARL', venue: null })
      expect(window.location.search).toBe('?round=R01&team=CARL')
    })

    it('leaves the URL exactly as supplied until the fixture has loaded', () => {
      // Out of canonical order, and with a value that will not resolve.
      visit('/?venue=NOWHERE&team=carl&round=R12')

      const { result, rerender } = renderHook(
        ({ data }: { data: NormalizedFixture | undefined }) => useFixtureFilters(data),
        { initialProps: { data: undefined as NormalizedFixture | undefined } },
      )

      // Nothing to validate against yet, so nothing is rewritten or dropped.
      expect(window.location.search).toBe('?venue=NOWHERE&team=carl&round=R12')
      expect(result.current.matches).toEqual([])

      rerender({ data: fixture })

      expect(window.location.search).toBe('?round=R12&team=CARL')
      expect(result.current.filters).toEqual({ round: 'R12', team: 'CARL', venue: null })
      expect(ids(result.current)).toEqual([MATCH_IDS.R12_CARL_BL])
    })
  })

  it('keeps setFilter and resetFilters referentially stable', () => {
    const { result } = renderHook(() => useFixtureFilters(fixture))
    const { setFilter, resetFilters } = result.current

    act(() => result.current.setFilter('round', 'R01'))

    expect(result.current.setFilter).toBe(setFilter)
    expect(result.current.resetFilters).toBe(resetFilters)
  })
})
