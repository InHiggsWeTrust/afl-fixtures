import { describe, expect, it } from 'vitest'
import { MATCH_IDS, buildFixture } from '../test/fixtures'
import type { FixtureFilters } from '../types/fixture'
import { NO_FILTERS, filterFixture } from './filterFixture'

const fixture = buildFixture()

function run(filters: Partial<FixtureFilters>) {
  const result = filterFixture(fixture, { ...NO_FILTERS, ...filters })
  return {
    matches: result.matches.map((match) => match.id),
    byes: result.byes.map((bye) => bye.team.code),
  }
}

describe('filterFixture', () => {
  it('returns everything, by reference, when no filter is active', () => {
    const result = filterFixture(fixture, NO_FILTERS)

    expect(result.matches).toBe(fixture.matches)
    expect(result.byes).toBe(fixture.byes)
  })

  describe('round', () => {
    it('keeps only the matches in that round', () => {
      expect(run({ round: 'R01' })).toEqual({
        matches: [MATCH_IDS.R01_CARL_RICH, MATCH_IDS.R01_FREM_NM],
        byes: [],
      })
    })

    it('includes the round’s byes', () => {
      expect(run({ round: 'R12' })).toEqual({
        matches: [MATCH_IDS.R12_RICH_GEEL, MATCH_IDS.R12_CARL_BL],
        byes: ['ESS', 'HAW', 'STK'],
      })
    })

    it('supports finals rounds', () => {
      expect(run({ round: 'F04' })).toEqual({ matches: [MATCH_IDS.F04_RICH_GWS], byes: [] })
    })
  })

  describe('team', () => {
    it('matches the team whether it is home or away', () => {
      const { matches } = filterFixture(fixture, { ...NO_FILTERS, team: 'RICH' })

      expect(matches.map((match) => [match.home.team.code, match.away.team.code])).toEqual([
        ['CARL', 'RICH'], // away
        ['RICH', 'GEEL'], // home
        ['RICH', 'GWS'], // home
      ])
    })

    it('includes that team’s byes alongside its matches', () => {
      expect(run({ team: 'STK' })).toEqual({ matches: [MATCH_IDS.R11_STK_PA], byes: ['STK'] })
    })

    it('shows just the bye for a team with no matches in view', () => {
      expect(run({ team: 'HAW' })).toEqual({ matches: [], byes: ['HAW'] })
    })
  })

  describe('venue', () => {
    it('keeps only the matches at that venue', () => {
      expect(run({ venue: 'OS' }).matches).toEqual([
        MATCH_IDS.R01_FREM_NM,
        MATCH_IDS.F01_WCE_ESS,
      ])
    })

    it('excludes byes, which have no venue', () => {
      expect(run({ venue: 'MCG' }).byes).toEqual([])
      expect(run({ round: 'R12', venue: 'MCG' }).byes).toEqual([])
    })
  })

  describe('combined', () => {
    it('applies round + team together', () => {
      expect(run({ round: 'R12', team: 'CARL' })).toEqual({
        matches: [MATCH_IDS.R12_CARL_BL],
        byes: [],
      })
    })

    it('narrows a round to the one team on a bye', () => {
      expect(run({ round: 'R12', team: 'HAW' })).toEqual({ matches: [], byes: ['HAW'] })
    })

    it('applies team + venue together', () => {
      expect(run({ team: 'RICH', venue: 'MCG' }).matches).toEqual([
        MATCH_IDS.R01_CARL_RICH,
        MATCH_IDS.R12_RICH_GEEL,
        MATCH_IDS.F04_RICH_GWS,
      ])
    })

    it('applies round + team + venue together', () => {
      expect(run({ round: 'R12', team: 'RICH', venue: 'MCG' })).toEqual({
        matches: [MATCH_IDS.R12_RICH_GEEL],
        byes: [],
      })
    })

    it('returns nothing when the combination cannot be satisfied', () => {
      expect(run({ round: 'R01', team: 'CARL', venue: 'OS' })).toEqual({ matches: [], byes: [] })
    })
  })

  it('preserves chronological order', () => {
    const { matches } = filterFixture(fixture, { ...NO_FILTERS, venue: 'MCG' })
    const starts = matches.map((match) => Date.parse(match.utcStart))

    expect(starts).toEqual([...starts].sort((a, b) => a - b))
  })

  it('does not mutate the fixture', () => {
    const before = fixture.matches.length

    filterFixture(fixture, { round: 'R01', team: 'CARL', venue: 'MCG' })

    expect(fixture.matches).toHaveLength(before)
    expect(fixture.byes).toHaveLength(3)
  })
})
