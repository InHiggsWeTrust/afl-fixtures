import { describe, expect, it } from 'vitest'
import {
  MATCH_IDS,
  STATUS,
  buildFixture,
  buildRawFixture,
  getMatch,
  normalizeMatches,
  rawBye,
  rawMatch,
} from '../test/fixtures'
import type { RawFixture, RawMatch } from '../types/fixture'
import { normalizeFixture } from './normalizeFixture'

describe('normalizeFixture', () => {
  it('carries the competition name and season through', () => {
    const fixture = buildFixture()

    expect(fixture.competitionName).toBe('AFL Premiership Season 2019')
    expect(fixture.seasonId).toBe(2019)
  })

  it('flattens phases → rounds → matches into one chronological list', () => {
    const fixture = buildFixture()

    // The raw rounds list their matches out of order; the result must not.
    expect(fixture.matches.map((match) => match.id)).toEqual([
      MATCH_IDS.R01_CARL_RICH,
      MATCH_IDS.R01_FREM_NM,
      MATCH_IDS.R11_MELB_ADEL,
      MATCH_IDS.R11_STK_PA,
      MATCH_IDS.R12_RICH_GEEL,
      MATCH_IDS.R12_CARL_BL,
      MATCH_IDS.F01_WCE_ESS,
      MATCH_IDS.F04_RICH_GWS,
    ])
    expect(fixture.matches.every((match) => match.kind === 'match')).toBe(true)
  })

  it('maps a match to its render-ready shape', () => {
    const match = getMatch(buildFixture(), MATCH_IDS.R01_CARL_RICH)

    expect(match).toEqual({
      kind: 'match',
      id: MATCH_IDS.R01_CARL_RICH,
      round: {
        id: 20239,
        code: 'R01',
        name: 'Round 1',
        shortName: 'R1',
        number: 1,
        phaseCode: 'HA',
        phaseName: 'Home & Away',
        isFinals: false,
      },
      home: {
        team: { id: 30, code: 'CARL', name: 'Carlton' },
        score: { goals: 9, behinds: 10, points: 64 },
      },
      away: {
        team: { id: 120, code: 'RICH', name: 'Richmond' },
        score: { goals: 14, behinds: 13, points: 97 },
      },
      venue: { id: 40, code: 'MCG', name: 'MCG', timeZone: 'Australia/Melbourne' },
      utcStart: '2019-03-21T08:25:00.000Z',
      dateKey: '2019-03-21',
      localStartTime: '19:25:00',
      status: { code: 'COMP', name: 'Complete', isComplete: true },
      finalsType: null,
      winner: 'away',
    })
  })

  describe('byes', () => {
    it('separates BYE entries from matches', () => {
      const fixture = buildFixture()

      expect(fixture.matches).toHaveLength(8)
      expect(fixture.byes).toHaveLength(3)
      expect(fixture.byes.every((bye) => bye.kind === 'bye')).toBe(true)

      const byeIds = new Set(fixture.byes.map((bye) => bye.id))
      expect(fixture.matches.some((match) => byeIds.has(match.id))).toBe(false)
    })

    it('keeps the team and round of each bye, alphabetical within the round', () => {
      const { byes } = buildFixture()

      expect(byes.map((bye) => [bye.round.code, bye.team.name])).toEqual([
        ['R12', 'Essendon'],
        ['R12', 'Hawthorn'],
        ['R12', 'St Kilda'],
      ])
    })

    it('does not throw on the fields a bye is missing (away squad, date, venue, score)', () => {
      const bye = rawBye(1, 'HAW')

      expect(bye).not.toHaveProperty('date')
      expect(bye).not.toHaveProperty('venue')
      expect(bye.squads).not.toHaveProperty('away')
      expect(() => normalizeMatches([bye])).not.toThrow()
      expect(normalizeMatches([bye]).byes).toEqual([
        expect.objectContaining({ kind: 'bye', team: { id: 80, code: 'HAW', name: 'Hawthorn' } }),
      ])
    })

    it('includes teams that only appear as a bye in the team list', () => {
      const { teams, matches } = buildFixture()
      const playedCodes = new Set(matches.flatMap((m) => [m.home.team.code, m.away.team.code]))

      expect(playedCodes.has('HAW')).toBe(false)
      expect(teams.map((team) => team.code)).toContain('HAW')
    })

    it('counts matches and byes per round', () => {
      const { rounds } = buildFixture()

      expect(rounds.map((r) => [r.code, r.matchCount, r.byeCount])).toEqual([
        ['R01', 2, 0],
        ['R11', 2, 0],
        ['R12', 2, 3],
        ['F01', 1, 0],
        ['F04', 1, 0],
      ])
    })
  })

  describe('rounds and finals', () => {
    it('orders rounds across phases and derives short names', () => {
      const { rounds } = buildFixture()

      expect(rounds.map((round) => round.shortName)).toEqual(['R1', 'R11', 'R12', 'F1', 'F4'])
      expect(rounds.map((round) => round.isFinals)).toEqual([false, false, false, true, true])
    })

    it('surfaces the finals match type, and only for finals', () => {
      const fixture = buildFixture()

      expect(getMatch(fixture, MATCH_IDS.F01_WCE_ESS).finalsType).toBe('Elimination Final')
      expect(getMatch(fixture, MATCH_IDS.F04_RICH_GWS).finalsType).toBe('Grand Final')
      // "Regular Season" is a type name too, but it is not worth a badge.
      expect(getMatch(fixture, MATCH_IDS.R01_CARL_RICH).finalsType).toBeNull()
    })
  })

  describe('lookups', () => {
    it('lists each team once, alphabetically', () => {
      const { teams } = buildFixture()

      expect(teams.map((team) => team.name)).toEqual([
        'Adelaide Crows',
        'Brisbane Lions',
        'Carlton',
        'Essendon',
        'Fremantle',
        'Geelong Cats',
        'GWS GIANTS',
        'Hawthorn',
        'Melbourne',
        'North Melbourne',
        'Port Adelaide',
        'Richmond',
        'St Kilda',
        'West Coast Eagles',
      ])
    })

    it('lists each venue once, alphabetically, with its time zone', () => {
      const { venues } = buildFixture()

      expect(venues.map((venue) => [venue.code, venue.timeZone])).toEqual([
        ['AAJS', 'Asia/Shanghai'],
        ['MRVL', 'Australia/Melbourne'],
        ['MCG', 'Australia/Melbourne'],
        ['OS', 'Australia/Perth'],
        ['TIO', 'Australia/Darwin'],
      ])
    })
  })

  describe('results', () => {
    const base = {
      home: 'CARL',
      away: 'RICH',
      venue: 'MCG',
      utc: '2019-03-21T08:25:00.000Z',
      local: ['2019-03-21', '19:25:00'],
    } as const

    it('leaves score and winner empty for a match that has not started', () => {
      const [match] = normalizeMatches([rawMatch({ ...base, id: 1 })]).matches

      expect(match?.home.score).toBeNull()
      expect(match?.away.score).toBeNull()
      expect(match?.winner).toBeNull()
      expect(match?.status).toEqual({ code: 'SCHD', name: 'Scheduled', isComplete: false })
    })

    it('treats a null score the same as a missing one', () => {
      const raw = rawMatch({ ...base, id: 1 })
      raw.squads.home.score = null
      raw.squads.away.score = null

      expect(normalizeMatches([raw]).matches[0]?.home.score).toBeNull()
    })

    it('does not declare a winner while a match is still in progress', () => {
      const [match] = normalizeMatches([
        rawMatch({ ...base, id: 1, score: [[3, 2], [1, 1]], status: STATUS.LIVE }),
      ]).matches

      expect(match?.home.score?.points).toBe(20)
      expect(match?.winner).toBeNull()
    })

    it('records a draw when a completed match finishes level', () => {
      const [match] = normalizeMatches([
        rawMatch({ ...base, id: 1, score: [[10, 10], [9, 16]] }),
      ]).matches

      expect(match?.winner).toBe('draw')
    })
  })

  describe('venue time zones', () => {
    it('dates a match by the calendar day at its venue, not in UTC', () => {
      // One instant, two grounds: 11:30pm Saturday in Perth is already
      // 1:30am Sunday in Melbourne.
      const instant = '2019-06-01T15:30:00.000Z'
      const fixture = normalizeMatches([
        rawMatch({ id: 1, home: 'FREM', away: 'NM', venue: 'OS', utc: instant, local: ['2019-06-01', '23:30:00'] }),
        rawMatch({ id: 2, home: 'CARL', away: 'RICH', venue: 'MCG', utc: instant, local: ['2019-06-02', '01:30:00'] }),
      ])

      expect(getMatch(fixture, 1).dateKey).toBe('2019-06-01')
      expect(getMatch(fixture, 2).dateKey).toBe('2019-06-02')
    })

    it('handles the overseas venue (Asia/Shanghai)', () => {
      const match = getMatch(buildFixture(), MATCH_IDS.R11_STK_PA)

      expect(match.venue.timeZone).toBe('Asia/Shanghai')
      expect(match.dateKey).toBe('2019-06-02')
    })

    it('falls back to the API’s local date when the time zone is unrecognised', () => {
      const [match] = normalizeMatches([
        rawMatch({
          id: 1,
          home: 'CARL',
          away: 'RICH',
          venue: { id: 1, code: 'XX', name: 'Nowhere Oval', timeZone: 'Mars/Olympus_Mons' },
          utc: '2019-03-21T08:25:00.000Z',
          local: ['2019-03-21', '19:25:00'],
        }),
      ]).matches

      expect(match?.dateKey).toBe('2019-03-21')
    })
  })

  describe('malformed input', () => {
    it('skips unusable entries instead of throwing', () => {
      const noVenue = rawMatch({ id: 1, home: 'CARL', away: 'RICH', venue: 'MCG', utc: '2019-03-21T08:25:00.000Z', local: ['2019-03-21', '19:25:00'] })
      const noAway = rawMatch({ id: 2, home: 'CARL', away: 'RICH', venue: 'MCG', utc: '2019-03-21T08:25:00.000Z', local: ['2019-03-21', '19:25:00'] })
      const good = rawMatch({ id: 3, home: 'FREM', away: 'NM', venue: 'OS', utc: '2019-03-24T07:20:00.000Z', local: ['2019-03-24', '15:20:00'] })

      // Simulate a payload that breaks the contract the types describe.
      const broken = [
        { ...noVenue, venue: undefined },
        { ...noAway, squads: { home: noAway.squads.home } },
        { id: 4 },
        null,
        good,
      ] as unknown as RawMatch[]

      const fixture = normalizeMatches(broken)

      expect(fixture.matches.map((match) => match.id)).toEqual([3])
      expect(fixture.byes).toEqual([])
    })

    it('tolerates missing phase, round and match arrays', () => {
      const raw = buildRawFixture()
      const mangled = {
        ...raw,
        phases: [
          { ...raw.phases[0], rounds: undefined },
          { ...raw.phases[1], rounds: [{ ...raw.phases[1]?.rounds[0], matches: null }] },
        ],
      } as unknown as RawFixture

      const fixture = normalizeFixture(mangled)

      expect(fixture.matches).toEqual([])
      expect(fixture.rounds.map((round) => round.code)).toEqual(['F01'])
    })

    it('returns empty collections when there are no phases', () => {
      const fixture = normalizeFixture({ ...buildRawFixture(), phases: [] })

      expect(fixture).toMatchObject({ rounds: [], teams: [], venues: [], matches: [], byes: [] })
    })
  })
})
