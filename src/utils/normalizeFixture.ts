import {
  isByeMatch,
  type FixtureBye,
  type FixtureMatch,
  type NormalizedFixture,
  type RawFixture,
  type RawMatch,
  type RawPhase,
  type RawRound,
  type RawScore,
  type RawSquad,
  type RawVenue,
  type Round,
  type RoundSummary,
  type ScheduledMatch,
  type Score,
  type Team,
  type Venue,
} from '../types/fixture'
import { compareMatches, formatRoundShortName, getWinner, toDateKey } from './formatters'

const FINALS_PHASE_CODE = 'FIN'
const COMPLETE_STATUS_CODE = 'COMP'

/*
 * The compiler trusts the API contract; these guards do not. A payload is
 * external input, so anything that fails them is skipped rather than being
 * allowed to throw halfway through a render.
 */

function asArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : []
}

function isSquad(squad: RawSquad | null | undefined): squad is RawSquad {
  return typeof squad?.code === 'string' && squad.code !== '' && typeof squad.name === 'string'
}

function isVenue(venue: RawVenue | null | undefined): venue is RawVenue {
  return typeof venue?.code === 'string' && venue.code !== '' && typeof venue.name === 'string'
}

/** True when a non-bye entry carries everything a match card needs. */
function isPlayable(match: RawMatch): match is ScheduledMatch {
  return (
    isSquad(match.squads?.home) &&
    isSquad(match.squads.away) &&
    isVenue(match.venue) &&
    typeof match.date?.utcMatchStart === 'string'
  )
}

function toTeam({ id, code, name }: RawSquad): Team {
  return { id, code, name }
}

function toVenue({ id, code, name, timeZone }: RawVenue): Venue {
  return { id, code, name, timeZone }
}

function toScore(score: RawScore | null | undefined): Score | null {
  if (!score) return null
  const { goals, behinds, points } = score
  return [goals, behinds, points].every(Number.isFinite) ? { goals, behinds, points } : null
}

function toRound(phase: RawPhase, round: RawRound): Round {
  return {
    id: round.id,
    code: round.code,
    name: round.name,
    shortName: formatRoundShortName(round.code),
    number: round.number,
    phaseCode: phase.code,
    phaseName: phase.name,
    isFinals: phase.code === FINALS_PHASE_CODE,
  }
}

function toMatch(raw: ScheduledMatch, round: Round): FixtureMatch {
  const home = { team: toTeam(raw.squads.home), score: toScore(raw.squads.home.score) }
  const away = { team: toTeam(raw.squads.away), score: toScore(raw.squads.away.score) }
  const isComplete = raw.status.code === COMPLETE_STATUS_CODE

  return {
    kind: 'match',
    id: raw.id,
    round,
    home,
    away,
    venue: toVenue(raw.venue),
    utcStart: raw.date.utcMatchStart,
    // Derived from the instant + venue zone; the API's own venue-local date
    // is the fallback if the zone is not one the runtime recognises.
    dateKey: toDateKey(raw.date.utcMatchStart, raw.venue.timeZone) ?? raw.date.startDate,
    localStartTime: raw.date.startTime,
    status: { code: raw.status.code, name: raw.status.name, isComplete },
    finalsType: round.isFinals ? (raw.type?.name ?? round.name) : null,
    winner: getWinner(home.score, away.score, isComplete),
  }
}

function byName<T extends { name: string }>(a: T, b: T): number {
  return a.name.localeCompare(b.name)
}

/**
 * Flattens `phases → rounds → matches` into render-ready collections and
 * splits byes from real matches, so nothing downstream ever has to ask
 * whether a "match" actually has an opponent, a venue or a date.
 */
export function normalizeFixture(raw: RawFixture): NormalizedFixture {
  const rounds: RoundSummary[] = []
  const matches: FixtureMatch[] = []
  const byes: FixtureBye[] = []
  const teams = new Map<string, Team>()
  const venues = new Map<string, Venue>()

  for (const phase of asArray(raw.phases)) {
    for (const rawRound of asArray(phase.rounds)) {
      const round = toRound(phase, rawRound)
      let matchCount = 0
      const roundByes: FixtureBye[] = []

      for (const rawMatch of asArray(rawRound.matches)) {
        if (!rawMatch?.status) continue

        if (isByeMatch(rawMatch)) {
          if (!isSquad(rawMatch.squads?.home)) continue
          const team = toTeam(rawMatch.squads.home)
          teams.set(team.code, team)
          roundByes.push({ kind: 'bye', id: rawMatch.id, round, team })
          continue
        }

        if (!isPlayable(rawMatch)) continue

        const match = toMatch(rawMatch, round)
        teams.set(match.home.team.code, match.home.team)
        teams.set(match.away.team.code, match.away.team)
        venues.set(match.venue.code, match.venue)
        matches.push(match)
        matchCount += 1
      }

      roundByes.sort((a, b) => byName(a.team, b.team))
      byes.push(...roundByes)
      rounds.push({ ...round, matchCount, byeCount: roundByes.length })
    }
  }

  return {
    competitionName: raw.competitionName,
    seasonId: raw.seasonId,
    rounds: rounds.sort((a, b) => a.number - b.number),
    teams: Array.from(teams.values()).sort(byName),
    venues: Array.from(venues.values()).sort(byName),
    matches: matches.sort(compareMatches),
    byes,
  }
}
