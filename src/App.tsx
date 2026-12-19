import { useEffect, useMemo, useRef } from 'react'
import { FilterBar } from './components/fixture/FilterBar'
import { MatchList } from './components/fixture/MatchList'
import { RoundSelector } from './components/fixture/RoundSelector'
import { Header } from './components/layout/Header'
import { createDemoFixture } from './data/demoFixture'
import { useFixture } from './hooks/useFixture'
import { useFixtureFilters } from './hooks/useFixtureFilters'
import { useFixtureMode } from './hooks/useFixtureMode'

export default function App() {
  const { isDemo, setDemo } = useFixtureMode()
  const { data: apiFixture, error, isPending, isFetching, refetch } = useFixture(!isDemo)
  const demoFixture = useMemo(() => createDemoFixture(), [])
  const fixture = isDemo ? demoFixture : apiFixture
  const isLoading = !isDemo && isPending
  const { filters, setFilter, resetFilters, hasActiveFilters, matches, byes } =
    useFixtureFilters(fixture)

  // Marks the top of the sticky round bar. A filter change can shrink the list
  // dramatically; if the reader was deep in it, bring them back to the start
  // of the new results instead of leaving them stranded mid-page.
  const topRef = useRef<HTMLDivElement>(null)
  const { round, team, venue } = filters
  useEffect(() => {
    const anchor = topRef.current
    if (!anchor) return
    const top = anchor.getBoundingClientRect().top + window.scrollY
    if (window.scrollY > top) window.scrollTo({ top })
  }, [round, team, venue])

  return (
    <div className="flex min-h-dvh flex-col">
      {/* React 19 hoists <title> into <head>. */}
      {fixture && <title>{`${fixture.competitionName} · Fixtures & Results`}</title>}

      <a
        href="#fixture"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-afl-blue focus:shadow-popover"
      >
        Skip to fixtures
      </a>

      <Header
        competitionName={fixture?.competitionName}
        seasonId={fixture?.seasonId}
        isLoading={isLoading}
        isDemo={isDemo}
        onToggleDemo={() => setDemo(!isDemo)}
      />

      <div ref={topRef} />
      <RoundSelector
        rounds={fixture?.rounds ?? []}
        value={filters.round}
        onChange={(code) => setFilter('round', code)}
        isLoading={isLoading}
      />

      <main id="fixture" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 outline-none">
        {fixture && (
          <FilterBar
            rounds={fixture.rounds}
            teams={fixture.teams}
            venues={fixture.venues}
            filters={filters}
            onFilterChange={setFilter}
            onReset={resetFilters}
            matchCount={matches.length}
            totalCount={fixture.matches.length}
            byeCount={byes.length}
          />
        )}

        <MatchList
          matches={matches}
          byes={byes}
          isLoading={isLoading}
          // With cached data on screen, a failed background refresh is not worth replacing it for.
          error={fixture ? null : error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
        />
      </main>

      <footer className="border-t border-hairline px-4 py-6 text-center text-xs text-ink-muted">
        Kickoff times are shown in each venue’s local time.
      </footer>
    </div>
  )
}
