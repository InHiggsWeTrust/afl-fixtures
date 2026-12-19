import { CalendarDays, MapPin, Trophy } from 'lucide-react'
import { memo, useId } from 'react'
import type { FixtureMatch, MatchSide, TeamResult } from '../../types/fixture'
import { cn } from '../../utils/cn'
import {
  describeResult,
  describeScore,
  formatKickoff,
  formatMargin,
  formatScoreline,
  formatShortDate,
} from '../../utils/formatters'
import { Badge } from '../ui/Badge'
import { TeamLogo } from './TeamLogo'

/** How a side should be emphasised: winners are bold, losers are muted. */
type Emphasis = 'winner' | 'loser' | 'neutral'

function getEmphasis(match: FixtureMatch, side: MatchSide): Emphasis {
  if (match.winner === 'home' || match.winner === 'away') {
    return match.winner === side ? 'winner' : 'loser'
  }
  return 'neutral'
}

/*
 * One set of elements serves both layouts. Every cell is placed explicitly on
 * a grid that is 2 columns wide on mobile (stacked team rows) and 5 columns
 * wide from `md` (home | score | – | score | away), so the DOM (and therefore
 * the reading order: home, home score, away, away score) never changes.
 */
const PLACEMENT: Record<MatchSide, { team: string; score: string }> = {
  home: {
    team: 'col-start-1 row-start-1 md:flex-row-reverse md:text-right',
    score: 'col-start-2 row-start-1 md:col-start-2',
  },
  away: {
    team: 'col-start-1 row-start-2 md:col-start-5 md:row-start-1',
    score: 'col-start-2 row-start-2 md:col-start-4 md:row-start-1',
  },
}

interface SideProps {
  side: MatchSide
  result: TeamResult
  emphasis: Emphasis
}

function TeamCell({ side, result, emphasis }: SideProps) {
  const { team } = result
  return (
    <div className={cn('flex min-w-0 items-center gap-3 md:gap-4', PLACEMENT[side].team)}>
      <TeamLogo code={team.code} name={team.name} className="md:size-12" />
      <span
        data-emphasis={emphasis}
        className={cn(
          'min-w-0 truncate text-[15px] md:text-lg',
          emphasis === 'winner' && 'font-bold text-ink',
          emphasis === 'loser' && 'font-medium text-ink-muted',
          emphasis === 'neutral' && 'font-semibold text-ink',
        )}
      >
        {team.name}
      </span>
    </div>
  )
}

function ScoreCell({ side, result, emphasis }: SideProps) {
  const { score } = result
  if (!score) return null

  return (
    <div
      className={cn(
        'flex items-baseline justify-end gap-2.5 md:flex-col-reverse md:items-center md:justify-center md:gap-0',
        PLACEMENT[side].score,
      )}
    >
      <span aria-hidden="true" className="min-w-[5ch] text-right text-xs text-ink-muted tabular-nums md:text-center">
        {formatScoreline(score)}
      </span>
      <span
        data-emphasis={emphasis}
        aria-hidden="true"
        className={cn(
          'min-w-[3ch] text-right text-xl leading-7 tabular-nums md:text-center md:text-3xl md:leading-9',
          emphasis === 'winner' && 'font-extrabold text-ink',
          emphasis === 'loser' && 'font-semibold text-ink-muted',
          emphasis === 'neutral' && 'font-bold text-ink',
        )}
      >
        {score.points}
      </span>
      <span className="sr-only">{describeScore(score)}</span>
    </div>
  )
}

interface MatchCardProps {
  match: FixtureMatch
}

function MatchCardComponent({ match }: MatchCardProps) {
  const titleId = useId()
  const { home, away, venue, round, status, finalsType } = match

  const kickoff = formatKickoff(match.utcStart, venue.timeZone, match.localStartTime)
  const kickoffLabel = kickoff.zone ? `${kickoff.time} ${kickoff.zone}` : kickoff.time
  const hasScores = home.score !== null && away.score !== null
  const margin = formatMargin(match)

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-xl border border-hairline bg-card shadow-card transition duration-200 motion-reduce:transition-none md:hover:-translate-y-0.5 md:hover:border-afl-blue/30 md:hover:shadow-card-hover motion-reduce:md:hover:translate-y-0"
    >
      <h3 id={titleId} className="sr-only">
        {home.team.name} v {away.team.name}
      </h3>

      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {finalsType && (
            <Badge variant="highlight" icon={<Trophy aria-hidden="true" className="size-3" />}>
              {finalsType}
            </Badge>
          )}
          <Badge>{round.name}</Badge>
        </div>
        {status.isComplete ? (
          <span className="shrink-0 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Full time
          </span>
        ) : (
          <Badge variant="brand" className="shrink-0">
            {status.name}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_auto_auto_auto_minmax(0,1fr)] md:gap-x-5 md:py-4">
        <TeamCell side="home" result={home} emphasis={getEmphasis(match, 'home')} />
        {hasScores && <ScoreCell side="home" result={home} emphasis={getEmphasis(match, 'home')} />}
        <TeamCell side="away" result={away} emphasis={getEmphasis(match, 'away')} />
        {hasScores ? (
          <>
            <ScoreCell side="away" result={away} emphasis={getEmphasis(match, 'away')} />
            <span
              aria-hidden="true"
              className="hidden text-xl font-light text-ink-muted md:col-start-3 md:row-start-1 md:block"
            >
              –
            </span>
          </>
        ) : (
          // No score yet: the middle of the card carries "vs" and the kickoff.
          <div className="col-start-2 row-span-2 row-start-1 text-center md:col-span-3 md:col-start-2 md:row-span-1 md:px-2">
            <span className="block text-[11px] font-bold tracking-widest text-ink-muted uppercase">vs</span>
            <span className="block text-base leading-6 font-bold text-ink tabular-nums md:text-xl">
              {kickoff.time}
            </span>
            {kickoff.zone && <span className="block text-[11px] text-ink-muted">{kickoff.zone}</span>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hairline px-4 py-2.5 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
          <time dateTime={match.utcStart}>
            {formatShortDate(match.dateKey)} · {kickoffLabel}
          </time>
        </span>
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="sr-only">Venue: </span>
          <span className="truncate">{venue.name}</span>
        </span>
        {margin && (
          <span className="ml-auto font-semibold text-ink">
            <span aria-hidden="true">{margin}</span>
            <span className="sr-only">{describeResult(match)}</span>
          </span>
        )}
      </div>
    </article>
  )
}

// Match objects are referentially stable across filter changes, so cards
// that stay on screen skip re-rendering entirely.
export const MatchCard = memo(MatchCardComponent)
