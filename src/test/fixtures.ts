/*
 * Test data. A small season modelled on the real payload: results, ids,
 * venues and time zones are genuine 2019 values, trimmed to the handful of
 * rounds needed to exercise every code path (byes, finals, overseas venue).
 */
import type {
  ByeMatch,
  FixtureMatch,
  NormalizedFixture,
  RawFixture,
  RawMatch,
  RawMatchStatus,
  RawMatchType,
  RawPhase,
  RawRound,
  RawScore,
  RawSquad,
  RawVenue,
  ScheduledMatch,
} from '../types/fixture'
import { normalizeFixture } from '../utils/normalizeFixture'

export const SQUADS = {
  ADEL: { id: 10, code: 'ADEL', name: 'Adelaide Crows' },
  BL: { id: 20, code: 'BL', name: 'Brisbane Lions' },
  CARL: { id: 30, code: 'CARL', name: 'Carlton' },
  ESS: { id: 50, code: 'ESS', name: 'Essendon' },
  FREM: { id: 60, code: 'FREM', name: 'Fremantle' },
  GEEL: { id: 70, code: 'GEEL', name: 'Geelong Cats' },
  GWS: { id: 1010, code: 'GWS', name: 'GWS GIANTS' },
  HAW: { id: 80, code: 'HAW', name: 'Hawthorn' },
  MELB: { id: 90, code: 'MELB', name: 'Melbourne' },
  NM: { id: 100, code: 'NM', name: 'North Melbourne' },
  PA: { id: 110, code: 'PA', name: 'Port Adelaide' },
  RICH: { id: 120, code: 'RICH', name: 'Richmond' },
  STK: { id: 130, code: 'STK', name: 'St Kilda' },
  WCE: { id: 150, code: 'WCE', name: 'West Coast Eagles' },
} as const satisfies Record<string, RawSquad>

export type SquadCode = keyof typeof SQUADS

export const VENUES = {
  AAJS: {
    id: 2765,
    code: 'AAJS',
    name: 'Adelaide Arena at Jiangwan Stadium',
    timeZone: 'Asia/Shanghai',
  },
  MCG: { id: 40, code: 'MCG', name: 'MCG', timeZone: 'Australia/Melbourne' },
  MRVL: { id: 190, code: 'MRVL', name: 'Marvel Stadium', timeZone: 'Australia/Melbourne' },
  OS: { id: 2925, code: 'OS', name: 'Optus Stadium', timeZone: 'Australia/Perth' },
  TIO: { id: 160, code: 'TIO', name: 'TIO Stadium', timeZone: 'Australia/Darwin' },
} as const satisfies Record<string, RawVenue>

export type VenueCode = keyof typeof VENUES

export const STATUS = {
  COMPLETE: { id: 22, code: 'COMP', name: 'Complete', typeId: 4, typeName: 'Complete' },
  // The 2019 feed only ever reports COMP and BYE. These two are stand-ins
  // for "any other status", used to prove unknown codes are handled.
  SCHEDULED: { id: 1, code: 'SCHD', name: 'Scheduled', typeId: 1, typeName: 'Scheduled' },
  LIVE: { id: 2, code: 'LIVE', name: 'In Progress', typeId: 2, typeName: 'Live' },
} as const satisfies Record<string, RawMatchStatus>

const BYE_STATUS: RawMatchStatus<'BYE'> = {
  id: 24,
  code: 'BYE',
  name: 'Bye',
  typeId: 1,
  typeName: 'Unscheduled',
}

export const MATCH_TYPE = {
  REGULAR: { id: 1, code: 'REG', name: 'Regular Season' },
  BYE: { id: 2, code: 'BYE', name: 'Bye' },
  ELIMINATION: { id: 11, code: 'ELIM', name: 'Elimination Final' },
  GRAND: { id: 15, code: 'GRAND', name: 'Grand Final' },
} as const satisfies Record<string, RawMatchType>

type GoalsBehinds = readonly [goals: number, behinds: number]

function toScore([goals, behinds]: GoalsBehinds): RawScore {
  return { goals, behinds, points: goals * 6 + behinds }
}

export interface RawMatchInput {
  id: number
  home: SquadCode
  away: SquadCode
  /** Omit for a match that has not started. */
  score?: readonly [home: GoalsBehinds, away: GoalsBehinds]
  venue: VenueCode | RawVenue
  utc: string
  /** Venue-local date and time, as the API reports them. */
  local: readonly [date: string, time: string]
  type?: RawMatchType
  status?: RawMatchStatus
  roundOrder?: number
}

export function rawMatch(input: RawMatchInput): ScheduledMatch {
  const [homeScore, awayScore] = input.score ?? []
  return {
    id: input.id,
    roundOrder: input.roundOrder ?? 1,
    squads: {
      home: { ...SQUADS[input.home], ...(homeScore && { score: toScore(homeScore) }) },
      away: { ...SQUADS[input.away], ...(awayScore && { score: toScore(awayScore) }) },
    },
    date: { startDate: input.local[0], startTime: input.local[1], utcMatchStart: input.utc },
    status: input.status ?? (input.score ? STATUS.COMPLETE : STATUS.SCHEDULED),
    type: input.type ?? MATCH_TYPE.REGULAR,
    venue: typeof input.venue === 'string' ? { ...VENUES[input.venue] } : input.venue,
  }
}

export function rawBye(id: number, squad: SquadCode, roundOrder = 9): ByeMatch {
  return {
    id,
    roundOrder,
    squads: { home: { ...SQUADS[squad] } },
    status: BYE_STATUS,
    type: MATCH_TYPE.BYE,
  }
}

export function rawRound(
  code: string,
  name: string,
  number: number,
  phaseNumber: number,
  matches: RawMatch[],
): RawRound {
  return { id: 20238 + number, code, name, number, phaseNumber, matches }
}

export function rawFixture(phases: RawPhase[]): RawFixture {
  return {
    competitionCode: 'AFL2019',
    competitionId: 2019010674,
    competitionName: 'AFL Premiership Season 2019',
    competitionType: 'Premiership',
    seasonId: 2019,
    startDate: '2019-03-21',
    endDate: '2019-09-28',
    startYear: 2019,
    endYear: 2019,
    firstMatchStart: '2019-03-21T08:25:00.000Z',
    phases,
  }
}

export const MATCH_IDS = {
  R01_CARL_RICH: 199470609,
  R01_FREM_NM: 199478320,
  R11_MELB_ADEL: 199625297,
  R11_STK_PA: 199623298,
  R12_RICH_GEEL: 199633011,
  R12_CARL_BL: 199642640,
  F01_WCE_ESS: 106750101,
  F04_RICH_GWS: 106750401,
} as const

/**
 * 8 matches and 3 byes across 5 rounds, 14 teams and 5 venues.
 * Built fresh on every call so tests can mutate it freely. Matches and byes
 * are deliberately *not* in chronological or alphabetical order.
 */
export function buildRawFixture(): RawFixture {
  return rawFixture([
    {
      id: 10674,
      code: 'HA',
      name: 'Home & Away',
      rounds: [
        rawRound('R01', 'Round 1', 1, 1, [
          rawMatch({
            id: MATCH_IDS.R01_FREM_NM,
            roundOrder: 9,
            home: 'FREM',
            away: 'NM',
            score: [[21, 15], [9, 5]],
            venue: 'OS',
            utc: '2019-03-24T07:20:00.000Z',
            local: ['2019-03-24', '15:20:00'],
          }),
          rawMatch({
            id: MATCH_IDS.R01_CARL_RICH,
            roundOrder: 1,
            home: 'CARL',
            away: 'RICH',
            score: [[9, 10], [14, 13]],
            venue: 'MCG',
            utc: '2019-03-21T08:25:00.000Z',
            local: ['2019-03-21', '19:25:00'],
          }),
        ]),
        rawRound('R11', 'Round 11', 11, 11, [
          rawMatch({
            id: MATCH_IDS.R11_STK_PA,
            roundOrder: 7,
            home: 'STK',
            away: 'PA',
            score: [[9, 15], [22, 7]],
            venue: 'AAJS',
            utc: '2019-06-02T04:20:00.000Z',
            local: ['2019-06-02', '12:20:00'],
          }),
          rawMatch({
            id: MATCH_IDS.R11_MELB_ADEL,
            roundOrder: 6,
            home: 'MELB',
            away: 'ADEL',
            score: [[12, 16], [14, 6]],
            venue: 'TIO',
            utc: '2019-06-01T09:40:00.000Z',
            local: ['2019-06-01', '19:10:00'],
          }),
        ]),
        rawRound('R12', 'Round 12', 12, 12, [
          rawMatch({
            id: MATCH_IDS.R12_RICH_GEEL,
            roundOrder: 1,
            home: 'RICH',
            away: 'GEEL',
            score: [[5, 7], [16, 8]],
            venue: 'MCG',
            utc: '2019-06-07T09:50:00.000Z',
            local: ['2019-06-07', '19:50:00'],
          }),
          rawMatch({
            id: MATCH_IDS.R12_CARL_BL,
            roundOrder: 2,
            home: 'CARL',
            away: 'BL',
            score: [[11, 12], [9, 9]],
            venue: 'MRVL',
            utc: '2019-06-08T03:45:00.000Z',
            local: ['2019-06-08', '13:45:00'],
          }),
          rawBye(199639122, 'HAW', 7),
          rawBye(199639682, 'STK', 9),
          rawBye(199639602, 'ESS', 8),
        ]),
      ],
    },
    {
      id: 10675,
      code: 'FIN',
      name: 'Finals',
      rounds: [
        rawRound('F01', 'Finals Round 1', 24, 1, [
          rawMatch({
            id: MATCH_IDS.F01_WCE_ESS,
            home: 'WCE',
            away: 'ESS',
            score: [[17, 14], [9, 7]],
            venue: 'OS',
            utc: '2019-09-05T10:10:00.000Z',
            local: ['2019-09-05', '18:10:00'],
            type: MATCH_TYPE.ELIMINATION,
          }),
        ]),
        rawRound('F04', 'Finals Round 4', 27, 4, [
          rawMatch({
            id: MATCH_IDS.F04_RICH_GWS,
            home: 'RICH',
            away: 'GWS',
            score: [[17, 12], [3, 7]],
            venue: 'MCG',
            utc: '2019-09-28T04:30:00.000Z',
            local: ['2019-09-28', '14:30:00'],
            type: MATCH_TYPE.GRAND,
          }),
        ]),
      ],
    },
  ])
}

export function buildFixture(): NormalizedFixture {
  return normalizeFixture(buildRawFixture())
}

/** Normalizes loose matches by wrapping them in a single home & away round. */
export function normalizeMatches(matches: RawMatch[]): NormalizedFixture {
  return normalizeFixture(
    rawFixture([
      {
        id: 10674,
        code: 'HA',
        name: 'Home & Away',
        rounds: [rawRound('R01', 'Round 1', 1, 1, matches)],
      },
    ]),
  )
}

export function getMatch(fixture: NormalizedFixture, id: number): FixtureMatch {
  const match = fixture.matches.find((candidate) => candidate.id === id)
  if (!match) throw new Error(`Test fixture has no match ${id}`)
  return match
}

/** A single normalized match, for component tests. */
export function buildMatch(input: Partial<RawMatchInput> = {}): FixtureMatch {
  const fixture = normalizeMatches([
    rawMatch({
      id: MATCH_IDS.R01_CARL_RICH,
      home: 'CARL',
      away: 'RICH',
      score: [[9, 10], [14, 13]],
      venue: 'MCG',
      utc: '2019-03-21T08:25:00.000Z',
      local: ['2019-03-21', '19:25:00'],
      ...input,
    }),
  ])
  return getMatch(fixture, input.id ?? MATCH_IDS.R01_CARL_RICH)
}
