import { CalendarOff } from 'lucide-react'
import { useId } from 'react'
import type { FixtureBye, Round } from '../../types/fixture'
import { TeamLogo } from './TeamLogo'

interface ByeStripProps {
  byes: readonly FixtureBye[]
}

interface RoundByes {
  round: Round
  byes: FixtureBye[]
}

function groupByRound(byes: readonly FixtureBye[]): RoundByes[] {
  const groups = new Map<string, RoundByes>()
  for (const bye of byes) {
    const group = groups.get(bye.round.code)
    if (group) group.byes.push(bye)
    else groups.set(bye.round.code, { round: bye.round, byes: [bye] })
  }
  return Array.from(groups.values()).sort((a, b) => a.round.number - b.round.number)
}

/**
 * Lists the teams sitting out a round. Byes have no opponent, date, venue or
 * score, so they are shown as a compact strip rather than as match cards.
 */
export function ByeStrip({ byes }: ByeStripProps) {
  const headingId = useId()
  if (byes.length === 0) return null

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-dashed border-hairline bg-card/70 px-4 py-4"
    >
      <h2 id={headingId} className="flex items-center gap-2 text-sm font-bold text-afl-navy">
        <CalendarOff aria-hidden="true" className="size-4 text-ink-muted" />
        Teams on a Bye
      </h2>

      <div className="mt-3 space-y-3">
        {groupByRound(byes).map(({ round, byes: roundByes }) => (
          <div key={round.code} className="flex flex-col gap-2 md:flex-row md:items-start md:gap-4">
            <h3 className="shrink-0 text-[11px] font-semibold tracking-wider text-ink-muted uppercase md:w-20 md:pt-2">
              {round.name}
            </h3>
            <ul className="flex flex-wrap gap-2">
              {roundByes.map((bye) => (
                <li
                  key={bye.id}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline bg-card py-1 pr-3 pl-1.5 text-sm font-medium text-ink"
                >
                  <TeamLogo code={bye.team.code} name={bye.team.name} size="sm" decorative />
                  {bye.team.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
