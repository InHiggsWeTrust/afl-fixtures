import type { DateGroup, FixtureMatch, MatchWinner, Score } from '../types/fixture'

const LOCALE = 'en-AU'

/* -------------------------------------------------------------------------- */
/* Intl plumbing                                                              */
/* -------------------------------------------------------------------------- */

const FORMATS = {
  dateKey: { year: 'numeric', month: '2-digit', day: '2-digit' },
  heading: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  shortDate: { weekday: 'short', day: 'numeric', month: 'short' },
  kickoff: { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

type FormatName = keyof typeof FORMATS
type Parts = Partial<Record<Intl.DateTimeFormatPartTypes, string>>

// Constructing an Intl.DateTimeFormat is expensive and a season renders
// hundreds of dates, so formatters are built once per (format, zone) pair.
const formatterCache = new Map<string, Intl.DateTimeFormat | null>()

function getFormatter(name: FormatName, timeZone: string): Intl.DateTimeFormat | null {
  const cacheKey = `${name}|${timeZone}`
  const cached = formatterCache.get(cacheKey)
  if (cached !== undefined) return cached

  let formatter: Intl.DateTimeFormat | null
  try {
    formatter = new Intl.DateTimeFormat(LOCALE, { ...FORMATS[name], timeZone })
  } catch {
    // An unrecognised IANA zone throws a RangeError; callers fall back.
    formatter = null
  }
  formatterCache.set(cacheKey, formatter)
  return formatter
}

/**
 * Formats to named parts instead of a finished string. Separators, comma
 * placement and the space before "pm" differ between ICU versions, so the
 * output is assembled by hand to stay identical across browsers and Node.
 */
function getParts(name: FormatName, timeZone: string, date: Date): Parts | null {
  if (Number.isNaN(date.getTime())) return null
  const formatter = getFormatter(name, timeZone)
  if (!formatter) return null

  const parts: Parts = {}
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = part.value
  }
  return parts
}

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** Reads a `YYYY-MM-DD` key as midnight UTC so it formats without drifting a day. */
function parseDateKey(dateKey: string): Date | null {
  const match = DATE_KEY_PATTERN.exec(dateKey)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return Number.isNaN(date.getTime()) ? null : date
}

/* -------------------------------------------------------------------------- */
/* Dates and kickoff times                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The calendar date (`YYYY-MM-DD`) on which an instant falls *at the venue*.
 * Returns `null` for an invalid instant or zone.
 */
export function toDateKey(utcIso: string, timeZone: string): string | null {
  const parts = getParts('dateKey', timeZone, new Date(utcIso))
  if (!parts?.year || !parts.month || !parts.day) return null
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** `2019-03-21` → `Thursday, 21 March 2019`. */
export function formatDateHeading(dateKey: string): string {
  const date = parseDateKey(dateKey)
  const parts = date && getParts('heading', 'UTC', date)
  if (!parts) return dateKey
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`
}

/** `2019-03-21` → `Thu 21 Mar`. */
export function formatShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey)
  const parts = date && getParts('shortDate', 'UTC', date)
  if (!parts) return dateKey
  return `${parts.weekday} ${parts.day} ${parts.month}`
}

export interface Kickoff {
  /** e.g. `7:25 pm`. */
  time: string
  /** Zone abbreviation at the venue, e.g. `AEDT`, `AWST`, `GMT+8`. */
  zone: string | null
}

function normalizeDayPeriod(dayPeriod: string | undefined): string {
  return (dayPeriod ?? '').replace(/\./g, '').trim().toLowerCase()
}

/** `19:25:00` → `7:25 pm`. Used when the instant or zone cannot be formatted. */
function formatWallClock(localTime: string | undefined): string | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(localTime ?? '')
  if (!match) return null
  const hours = Number(match[1])
  if (hours > 23) return null
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'am' : 'pm'}`
}

/**
 * Kickoff as experienced at the ground: the UTC instant rendered in the
 * venue's own zone. Falls back to the API's venue-local wall-clock string.
 */
export function formatKickoff(
  utcIso: string,
  timeZone: string,
  fallbackLocalTime?: string,
): Kickoff {
  const parts = getParts('kickoff', timeZone, new Date(utcIso))
  if (parts?.hour && parts.minute) {
    const dayPeriod = normalizeDayPeriod(parts.dayPeriod)
    return {
      time: `${parts.hour}:${parts.minute}${dayPeriod ? ` ${dayPeriod}` : ''}`,
      zone: parts.timeZoneName ?? null,
    }
  }
  return { time: formatWallClock(fallbackLocalTime) ?? 'Time TBC', zone: null }
}

/* -------------------------------------------------------------------------- */
/* Rounds                                                                     */
/* -------------------------------------------------------------------------- */

/** `R01` → `R1`, `F04` → `F4`. Unrecognised codes are returned untouched. */
export function formatRoundShortName(code: string): string {
  const match = /^([A-Za-z]+)0*(\d+)$/.exec(code)
  return match ? `${match[1]!.toUpperCase()}${match[2]}` : code
}

/* -------------------------------------------------------------------------- */
/* Scores and results                                                         */
/* -------------------------------------------------------------------------- */

/** AFL notation: goals.behinds, e.g. `14.13`. */
export function formatScoreline(score: Score): string {
  return `${score.goals}.${score.behinds}`
}

function pluralize(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : 's'}`
}

/** Spoken form for assistive tech: `14 goals, 13 behinds, 97 points`. */
export function describeScore(score: Score): string {
  return [
    pluralize(score.goals, 'goal'),
    pluralize(score.behinds, 'behind'),
    pluralize(score.points, 'point'),
  ].join(', ')
}

/** A winner is only declared once the match is complete and both sides have scored. */
export function getWinner(
  home: Score | null,
  away: Score | null,
  isComplete: boolean,
): MatchWinner {
  if (!isComplete || !home || !away) return null
  if (home.points === away.points) return 'draw'
  return home.points > away.points ? 'home' : 'away'
}

/** One-line result, e.g. `Richmond defeated Carlton by 33 points`. */
export function describeResult(match: FixtureMatch): string | null {
  const { home, away, winner } = match
  if (!winner || !home.score || !away.score) return null
  if (winner === 'draw') return `${home.team.name} and ${away.team.name} drew`

  const [victor, loser] = winner === 'home' ? [home, away] : [away, home]
  const margin = Math.abs(home.score.points - away.score.points)
  return `${victor.team.name} defeated ${loser.team.name} by ${pluralize(margin, 'point')}`
}

/** Compact visual result, e.g. `Richmond by 33` or `Draw`. */
export function formatMargin(match: FixtureMatch): string | null {
  const { home, away, winner } = match
  if (!winner || !home.score || !away.score) return null
  if (winner === 'draw') return 'Draw'

  const victor = winner === 'home' ? home : away
  return `${victor.team.name} by ${Math.abs(home.score.points - away.score.points)}`
}

/* -------------------------------------------------------------------------- */
/* Ordering and grouping                                                      */
/* -------------------------------------------------------------------------- */

/** Chronological, with the match id as a stable tie-breaker for simultaneous starts. */
export function compareMatches(a: FixtureMatch, b: FixtureMatch): number {
  const delta = Date.parse(a.utcStart) - Date.parse(b.utcStart)
  if (Number.isFinite(delta) && delta !== 0) return delta
  return a.dateKey.localeCompare(b.dateKey) || a.id - b.id
}

/**
 * Buckets matches by venue-local calendar date. Groups are ordered by date
 * and keep the incoming (chronological) order of the matches inside them.
 */
export function groupMatchesByDate(matches: readonly FixtureMatch[]): DateGroup[] {
  const groups = new Map<string, FixtureMatch[]>()
  for (const match of matches) {
    const bucket = groups.get(match.dateKey)
    if (bucket) bucket.push(match)
    else groups.set(match.dateKey, [match])
  }

  return Array.from(groups, ([dateKey, grouped]) => ({
    dateKey,
    label: formatDateHeading(dateKey),
    matches: grouped,
  })).sort((a, b) => a.dateKey.localeCompare(b.dateKey))
}
