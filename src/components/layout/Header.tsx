import { Button } from '../ui/Button'
import { Skeleton } from '../ui/Skeleton'

interface HeaderProps {
  /** Undefined while the fixture is loading. */
  competitionName?: string
  seasonId?: number
  isLoading?: boolean
  isDemo: boolean
  onToggleDemo: () => void
}

const FALLBACK_TITLE = 'AFL Fixtures'

export function Header({ competitionName, seasonId, isLoading = false, isDemo, onToggleDemo }: HeaderProps) {
  return (
    <header className="bg-linear-to-br from-afl-navy to-afl-navy-deep text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 pt-6 pb-5 md:flex-row md:items-end md:justify-between md:pt-8 md:pb-7">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-white/70 uppercase">
            Fixtures &amp; Results{seasonId ? ` · Season ${seasonId}` : ''}
          </p>
          {isLoading && !competitionName ? (
            <>
              <h1 className="sr-only">Loading fixtures</h1>
              <Skeleton tone="inverse" className="mt-2 h-8 w-64 max-w-full md:h-9" />
            </>
          ) : (
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-balance md:text-3xl">
              {competitionName ?? FALLBACK_TITLE}
            </h1>
          )}
          {isDemo && (
            <p className="mt-2 text-sm text-white">
              Demo mode: fictional fixtures. These matchups and dates are not an official AFL schedule.
            </p>
          )}
        </div>

        <Button onClick={onToggleDemo} className="self-start shrink-0 focus-visible:outline-white">
          {isDemo ? 'View Real Fixtures' : 'View Demo Fixtures'}
        </Button>
      </div>
      <div aria-hidden="true" className="h-1 bg-afl-red" />
    </header>
  )
}
