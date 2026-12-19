import type { FilteredFixture, FixtureFilters, NormalizedFixture } from '../types/fixture'

export const NO_FILTERS: FixtureFilters = { round: null, team: null, venue: null }

/**
 * Applies the round, team and venue filters together (logical AND).
 *
 * - Team matches either side of a game, and that team's byes.
 * - Byes have no venue, so any venue filter excludes them.
 */
export function filterFixture(
  fixture: NormalizedFixture,
  { round, team, venue }: FixtureFilters,
): FilteredFixture {
  if (!round && !team && !venue) {
    // Hand back the original arrays so memoized consumers see no change.
    return { matches: fixture.matches, byes: fixture.byes }
  }

  const matches = fixture.matches.filter(
    (match) =>
      (!round || match.round.code === round) &&
      (!team || match.home.team.code === team || match.away.team.code === team) &&
      (!venue || match.venue.code === venue),
  )

  const byes = venue
    ? []
    : fixture.byes.filter(
        (bye) => (!round || bye.round.code === round) && (!team || bye.team.code === team),
      )

  return { matches, byes }
}
