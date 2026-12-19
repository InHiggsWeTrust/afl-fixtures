import { describe, expect, it } from 'vitest'
import { formatKickoff, toDateKey } from '../utils/formatters'
import { createDemoFixture } from './demoFixture'

describe('demo fixtures', () => {
  it.each(['2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z'])(
    'schedules every match in the future from %s with no result',
    (instant) => {
      const now = new Date(instant)
      const fixture = createDemoFixture(now)

      expect(fixture.seasonId).toBe(2027)
      expect(fixture.rounds).toHaveLength(2)
      expect(fixture.matches).toHaveLength(8)
      expect(fixture.byes).toHaveLength(0)
      for (const match of fixture.matches) {
        expect(Date.parse(match.utcStart)).toBeGreaterThan(now.getTime())
        expect(match.home.score).toBeNull()
        expect(match.away.score).toBeNull()
        expect(match.winner).toBeNull()
        expect(match.status.isComplete).toBe(false)
        expect(match.status.name).toBe('Scheduled')
        expect(toDateKey(match.utcStart, match.venue.timeZone)).toBe(match.dateKey)
        expect(formatKickoff(match.utcStart, match.venue.timeZone).time).toBe(
          formatKickoff('', 'Invalid/Zone', match.localStartTime).time,
        )
      }
    },
  )

  it('moves the demo season forward in the next calendar year', () => {
    expect(createDemoFixture(new Date('2027-01-01T00:00:00Z')).seasonId).toBe(2028)
  })
})
