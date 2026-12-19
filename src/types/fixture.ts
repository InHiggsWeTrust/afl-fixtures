/* -------------------------------------------------------------------------- */
/* Raw API contract: exactly what the fixture endpoint returns.               */
/* -------------------------------------------------------------------------- */

export interface RawScore {
  goals: number
  behinds: number
  points: number
}

export interface RawSquad {
  id: number
  code: string
  name: string
}

export interface RawScoredSquad extends RawSquad {
  /** Absent until a match has started. */
  score?: RawScore | null
}

export interface RawMatchStatus<Code extends string = string> {
  id: number
  code: Code
  name: string
  typeId: number
  typeName: string
}

export interface RawMatchType {
  id: number
  code: string
  name: string
}

export interface RawMatchDate {
  /** Venue-local calendar date, `YYYY-MM-DD`. */
  startDate: string
  /** Venue-local wall-clock time, `HH:mm:ss`. */
  startTime: string
  /** ISO 8601 instant in UTC. */
  utcMatchStart: string
}

export interface RawVenue {
  id: number
  code: string
  name: string
  /** IANA zone, e.g. `Australia/Melbourne` or `Asia/Shanghai`. */
  timeZone: string
}

interface RawMatchBase {
  id: number
  roundOrder: number
  type: RawMatchType
}

/** A real game between two squads. */
export interface ScheduledMatch extends RawMatchBase {
  status: RawMatchStatus
  squads: { home: RawScoredSquad; away: RawScoredSquad }
  date: RawMatchDate
  venue: RawVenue
}

/**
 * A bye is delivered as a "match" with a single squad and nothing else.
 * The `never` members make that absence part of the type, so reading
 * `bye.venue.name` is a compile error rather than a runtime crash.
 */
export interface ByeMatch extends RawMatchBase {
  status: RawMatchStatus<'BYE'>
  squads: { home: RawSquad; away?: never }
  date?: never
  venue?: never
}

/**
 * The discriminant lives at `status.code`. TypeScript only narrows unions on
 * a direct property, so use the {@link isByeMatch} guard rather than
 * comparing `match.status.code` inline.
 */
export type RawMatch = ScheduledMatch | ByeMatch

export const BYE_STATUS_CODE = 'BYE'

export function isByeMatch(match: RawMatch): match is ByeMatch {
  return match.status.code === BYE_STATUS_CODE
}

export interface RawRound {
  id: number
  code: string
  name: string
  /** Position across the whole season (finals continue the sequence). */
  number: number
  /** Position within the phase. */
  phaseNumber: number
  matches: RawMatch[]
}

export interface RawPhase {
  id: number
  code: string
  name: string
  rounds: RawRound[]
}

export interface RawFixture {
  competitionCode: string
  competitionId: number
  competitionName: string
  competitionType: string
  seasonId: number
  startDate: string
  endDate: string
  startYear: number
  endYear: number
  firstMatchStart: string
  phases: RawPhase[]
}

/* -------------------------------------------------------------------------- */
/* Normalized model: the flat, render-ready shape the UI consumes.            */
/* -------------------------------------------------------------------------- */

export interface Team {
  id: number
  code: string
  name: string
}

export interface Venue {
  id: number
  code: string
  name: string
  timeZone: string
}

export interface Score {
  goals: number
  behinds: number
  points: number
}

export interface Round {
  id: number
  /** Stable identifier used in the URL, e.g. `R03` or `F01`. */
  code: string
  /** e.g. `Round 3`, `Finals Round 1`. */
  name: string
  /** Compact pill label, e.g. `R3`, `F1`. */
  shortName: string
  /** Season-wide ordering. */
  number: number
  phaseCode: string
  phaseName: string
  isFinals: boolean
}

export interface RoundSummary extends Round {
  matchCount: number
  byeCount: number
}

export interface TeamResult {
  team: Team
  /** `null` until the match has a score. */
  score: Score | null
}

export type MatchSide = 'home' | 'away'

/** `null` means there is no result yet. */
export type MatchWinner = MatchSide | 'draw' | null

export interface MatchStatus {
  code: string
  name: string
  isComplete: boolean
}

export interface FixtureMatch {
  kind: 'match'
  id: number
  round: Round
  home: TeamResult
  away: TeamResult
  venue: Venue
  /** ISO 8601 UTC instant of the first bounce. */
  utcStart: string
  /** Calendar date at the venue, `YYYY-MM-DD`. Matches are grouped by this. */
  dateKey: string
  /** Venue-local `HH:mm:ss` as sent by the API; a fallback for formatting. */
  localStartTime: string
  status: MatchStatus
  /** Finals type (`Grand Final`, `Semi Final`, ...); `null` in the regular season. */
  finalsType: string | null
  winner: MatchWinner
}

export interface FixtureBye {
  kind: 'bye'
  id: number
  round: Round
  team: Team
}

export interface NormalizedFixture {
  competitionName: string
  seasonId: number
  /** In season order: home & away rounds, then finals. */
  rounds: RoundSummary[]
  /** Alphabetical by name. */
  teams: Team[]
  /** Alphabetical by name. */
  venues: Venue[]
  /** Chronological. */
  matches: FixtureMatch[]
  /** In round order, alphabetical by team within a round. */
  byes: FixtureBye[]
}

/** Active filter selection. `null` means "all". */
export interface FixtureFilters {
  round: string | null
  team: string | null
  venue: string | null
}

export interface FilteredFixture {
  matches: FixtureMatch[]
  byes: FixtureBye[]
}

export interface DateGroup {
  dateKey: string
  /** e.g. `Thursday, 21 March 2019`. */
  label: string
  matches: FixtureMatch[]
}
