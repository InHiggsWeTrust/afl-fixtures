import { Skeleton } from '../ui/Skeleton'

interface HeaderStat {
  label: string
  value: number
}

interface HeaderProps {
  /** Undefined while the fixture is loading. */
  competitionName?: string
  seasonId?: number
  /** Season totals, e.g. matches, rounds and teams. */
  stats?: readonly HeaderStat[]
  isLoading?: boolean
}

const FALLBACK_TITLE = 'AFL Fixtures'

export function Header({ competitionName, seasonId, stats = [], isLoading = false }: HeaderProps) {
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
        </div>

        {stats.length > 0 && (
          <dl className="flex shrink-0 gap-6 md:gap-8">
            {stats.map((stat) => (
              // Value first visually; label first in the DOM for assistive tech.
              <div key={stat.label} className="flex flex-col-reverse">
                <dt className="text-[11px] font-semibold tracking-wider text-white/70 uppercase">
                  {stat.label}
                </dt>
                <dd className="text-2xl leading-7 font-bold tabular-nums">{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div aria-hidden="true" className="h-1 bg-afl-red" />
    </header>
  )
}
