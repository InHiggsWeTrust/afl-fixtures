import { CalendarSearch, LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { FixtureApiError } from '../../api/fixture'
import type { FixtureBye, FixtureMatch } from '../../types/fixture'
import { groupMatchesByDate } from '../../utils/formatters'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { Skeleton } from '../ui/Skeleton'
import { ByeStrip } from './ByeStrip'
import { MatchCard } from './MatchCard'

interface MatchListProps {
  matches: readonly FixtureMatch[]
  byes: readonly FixtureBye[]
  isLoading: boolean
  /** A load failure with nothing cached to show in its place. */
  error: Error | null
  isRetrying: boolean
  onRetry: () => void
  hasActiveFilters: boolean
  onResetFilters: () => void
}

function pluralizeMatches(count: number): string {
  return `${count} ${count === 1 ? 'match' : 'matches'}`
}

function MatchCardSkeleton() {
  return (
    <div className="rounded-xl border border-hairline bg-card px-4 py-3.5 shadow-card">
      <Skeleton className="h-4 w-20" />
      <div className="mt-4 space-y-3.5">
        {[0, 1].map((row) => (
          <div key={row} className="flex items-center gap-3">
            <Skeleton shape="pill" className="size-10" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="ml-auto h-6 w-10" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-4 h-3 w-48" />
    </div>
  )
}

function MatchListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="pt-4">
      <span className="sr-only">Loading fixtures…</span>
      {[3, 2].map((cards, group) => (
        <div key={group} className="pb-6">
          <Skeleton className="mb-4 h-4 w-44" />
          <div className="space-y-3">
            {Array.from({ length: cards }, (_, card) => (
              <MatchCardSkeleton key={card} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

interface LoadErrorProps {
  error: Error
  isRetrying: boolean
  onRetry: () => void
}

function LoadError({ error, isRetrying, onRetry }: LoadErrorProps) {
  // Only our own errors carry copy written for users; anything else is
  // replaced so internals never leak into the UI.
  const isKnown = error instanceof FixtureApiError
  const message = isKnown ? error.message : 'Something went wrong while loading the fixture.'
  const canRetry = !isKnown || error.isRetryable

  return (
    <EmptyState
      role="alert"
      tone="danger"
      className="mt-6"
      icon={<TriangleAlert className="size-6" />}
      title="We couldn’t load the fixture"
      description={message}
      action={
        canRetry && (
          <Button
            variant="primary"
            onClick={onRetry}
            disabled={isRetrying}
            icon={
              isRetrying ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <RotateCcw aria-hidden="true" className="size-4" />
              )
            }
          >
            {isRetrying ? 'Retrying…' : 'Try again'}
          </Button>
        )
      }
    />
  )
}

export function MatchList({
  matches,
  byes,
  isLoading,
  error,
  isRetrying,
  onRetry,
  hasActiveFilters,
  onResetFilters,
}: MatchListProps) {
  const groups = useMemo(() => groupMatchesByDate(matches), [matches])

  if (isLoading) return <MatchListSkeleton />
  if (error) return <LoadError error={error} isRetrying={isRetrying} onRetry={onRetry} />

  if (matches.length === 0 && byes.length === 0) {
    return (
      <EmptyState
        className="mt-6"
        icon={<CalendarSearch className="size-6" />}
        title="No matches found"
        description={
          hasActiveFilters
            ? 'No matches fit this combination of round, team and venue. Try loosening a filter or start over.'
            : 'There are no fixtures to show for this season yet.'
        }
        action={
          hasActiveFilters && (
            <Button variant="primary" onClick={onResetFilters} icon={<RotateCcw aria-hidden="true" className="size-4" />}>
              Reset filters
            </Button>
          )
        }
      />
    )
  }

  return (
    <div>
      {groups.map((group) => {
        const headingId = `date-${group.dateKey}`
        return (
          <section key={group.dateKey} aria-labelledby={headingId}>
            {/* Sticks directly beneath the round bar; bleeds to the gutters so cards never peek out beside it. */}
            <div className="sticky top-round-bar z-20 -mx-4 flex items-baseline justify-between gap-3 border-b border-hairline bg-surface/95 px-4 py-2.5 backdrop-blur-sm">
              <h2 id={headingId} className="text-sm font-bold text-afl-navy">
                {group.label}
              </h2>
              <span className="shrink-0 text-xs font-medium text-ink-muted">
                {pluralizeMatches(group.matches.length)}
              </span>
            </div>
            <ul className="space-y-3 pt-3 pb-6">
              {group.matches.map((match) => (
                <li key={match.id}>
                  <MatchCard match={match} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      {matches.length === 0 && (
        // A team's bye round filtered on its own: no matches, but not "nothing found".
        <p role="status" className="py-6 text-center text-sm text-ink-muted">
          No matches to show for this selection.
        </p>
      )}

      <ByeStrip byes={byes} />
    </div>
  )
}
