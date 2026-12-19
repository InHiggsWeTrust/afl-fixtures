import { MapPin, RotateCcw, Shield, X } from 'lucide-react'
import { useMemo } from 'react'
import type { FilterKey } from '../../hooks/useFixtureFilters'
import type { FixtureFilters, RoundSummary, Team, Venue } from '../../types/fixture'
import { Button } from '../ui/Button'
import { Select, type SelectOption } from '../ui/Select'
import { TeamLogo } from './TeamLogo'

interface FilterBarProps {
  rounds: readonly RoundSummary[]
  teams: readonly Team[]
  venues: readonly Venue[]
  filters: FixtureFilters
  onFilterChange: (key: FilterKey, value: string | null) => void
  onReset: () => void
  /** Matches in the current view. */
  matchCount: number
  /** Matches in the whole season. */
  totalCount: number
  /** Teams on a bye in the current view. */
  byeCount: number
}

/** The custom Select works with strings, so "all" is the empty string. */
const ALL = ''

interface Chip {
  key: FilterKey
  /** Spoken only: "Remove <category> filter: <label>". */
  category: string
  label: string
}

export function FilterBar({
  rounds,
  teams,
  venues,
  filters,
  onFilterChange,
  onReset,
  matchCount,
  totalCount,
  byeCount,
}: FilterBarProps) {
  const teamOptions = useMemo<SelectOption[]>(
    () => [
      {
        value: ALL,
        label: 'All teams',
        // Same footprint as a team logo, so every label in the list lines up.
        icon: (
          <span className="grid size-6 place-items-center text-ink-muted">
            <Shield className="size-4" />
          </span>
        ),
      },
      ...teams.map((team) => ({
        value: team.code,
        label: team.name,
        icon: <TeamLogo code={team.code} name={team.name} size="sm" decorative />,
      })),
    ],
    [teams],
  )

  const venueOptions = useMemo<SelectOption[]>(
    () => [
      { value: ALL, label: 'All venues' },
      ...venues.map((venue) => ({ value: venue.code, label: venue.name })),
    ],
    [venues],
  )

  const chips: Chip[] = []
  const round = rounds.find((candidate) => candidate.code === filters.round)
  const team = teams.find((candidate) => candidate.code === filters.team)
  const venue = venues.find((candidate) => candidate.code === filters.venue)
  if (round) chips.push({ key: 'round', category: 'round', label: round.name })
  if (team) chips.push({ key: 'team', category: 'team', label: team.name })
  if (venue) chips.push({ key: 'venue', category: 'venue', label: venue.name })

  return (
    <section aria-label="Filters" className="pt-4 pb-1">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 md:flex md:items-end md:gap-4">
        <Select
          label="Team"
          className="md:w-60"
          value={filters.team ?? ALL}
          options={teamOptions}
          onChange={(value) => onFilterChange('team', value || null)}
          highlighted={filters.team !== null}
        />
        <Select
          label="Venue"
          className="md:w-64"
          align="end"
          value={filters.venue ?? ALL}
          options={venueOptions}
          onChange={(value) => onFilterChange('venue', value || null)}
          icon={<MapPin className="size-4" />}
          highlighted={filters.venue !== null}
        />

        {/* Polite live region: filter changes are announced without stealing focus. */}
        <p role="status" className="col-span-2 text-sm text-ink-muted md:ml-auto md:pb-3">
          Showing <strong className="font-bold text-ink tabular-nums">{matchCount}</strong> of{' '}
          <span className="tabular-nums">{totalCount}</span> matches
          {byeCount > 0 && (
            <>
              {' · '}
              <span className="tabular-nums">{byeCount}</span> on a bye
            </>
          )}
        </p>
      </div>

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ul aria-label="Active filters" className="flex min-w-0 flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.key} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onFilterChange(chip.key, null)}
                  aria-label={`Remove ${chip.category} filter: ${chip.label}`}
                  className="inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full bg-afl-blue-tint pr-2 pl-3 text-xs font-semibold text-afl-navy transition-colors hover:bg-afl-blue hover:text-white motion-reduce:transition-none"
                >
                  <span className="truncate">{chip.label}</span>
                  <X aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={onReset}
            icon={<RotateCcw aria-hidden="true" className="size-3.5" />}
          >
            Reset filters
          </Button>
        </div>
      )}
    </section>
  )
}
