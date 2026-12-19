import { describe, expect, it } from 'vitest'
import { MATCH_IDS, STATUS, buildFixture, buildMatch, getMatch } from '../test/fixtures'
import {
  compareMatches,
  describeResult,
  describeScore,
  formatDateHeading,
  formatKickoff,
  formatMargin,
  formatRoundShortName,
  formatScoreline,
  formatShortDate,
  getWinner,
  groupMatchesByDate,
  toDateKey,
} from './formatters'

const score = (goals: number, behinds: number) => ({ goals, behinds, points: goals * 6 + behinds })

describe('toDateKey', () => {
  it('returns the calendar date at the venue', () => {
    // 8:25am UTC is 7:25pm the same day in Melbourne (UTC+11 in March).
    expect(toDateKey('2019-03-21T08:25:00.000Z', 'Australia/Melbourne')).toBe('2019-03-21')
  })

  it('rolls over to the next day when the venue is ahead of UTC', () => {
    const lateEveningUtc = '2019-06-01T15:30:00.000Z'

    expect(toDateKey(lateEveningUtc, 'UTC')).toBe('2019-06-01')
    expect(toDateKey(lateEveningUtc, 'Australia/Perth')).toBe('2019-06-01') // 11:30pm
    expect(toDateKey(lateEveningUtc, 'Asia/Shanghai')).toBe('2019-06-01') // 11:30pm
    expect(toDateKey(lateEveningUtc, 'Australia/Melbourne')).toBe('2019-06-02') // 1:30am
  })

  it('returns null for an unknown zone or an invalid instant', () => {
    expect(toDateKey('2019-03-21T08:25:00.000Z', 'Mars/Olympus_Mons')).toBeNull()
    expect(toDateKey('not a date', 'Australia/Melbourne')).toBeNull()
  })
})

describe('formatDateHeading', () => {
  it('formats a date key as a full heading', () => {
    expect(formatDateHeading('2019-03-21')).toBe('Thursday, 21 March 2019')
    expect(formatDateHeading('2019-09-28')).toBe('Saturday, 28 September 2019')
  })

  it('does not drift a day whatever zone the code runs in', () => {
    // Parsed as UTC midnight and formatted in UTC, so the first of the month
    // can never render as the last day of the previous one.
    expect(formatDateHeading('2019-06-01')).toBe('Saturday, 1 June 2019')
  })

  it('returns the input untouched when it is not a date key', () => {
    expect(formatDateHeading('TBC')).toBe('TBC')
    expect(formatDateHeading('2019-13-45')).not.toMatch(/undefined|Invalid/)
  })
})

describe('formatShortDate', () => {
  it('formats a compact weekday / day / month', () => {
    expect(formatShortDate('2019-03-21')).toBe('Thu 21 Mar')
    expect(formatShortDate('2019-06-02')).toMatch(/^Sun 2 Jun/)
  })

  it('returns the input untouched when it is not a date key', () => {
    expect(formatShortDate('')).toBe('')
  })
})

describe('formatKickoff', () => {
  it.each([
    // [venue zone, UTC instant, expected local time, expected zone]
    ['Australia/Melbourne', '2019-03-21T08:25:00.000Z', '7:25 pm', 'AEDT'], // daylight saving
    ['Australia/Melbourne', '2019-06-07T09:50:00.000Z', '7:50 pm', 'AEST'], // standard time
    ['Australia/Perth', '2019-03-24T07:20:00.000Z', '3:20 pm', 'AWST'],
    ['Australia/Darwin', '2019-06-01T09:40:00.000Z', '7:10 pm', 'ACST'], // half-hour offset
    ['Australia/Adelaide', '2019-03-23T05:35:00.000Z', '4:05 pm', 'ACDT'],
    ['Australia/Brisbane', '2019-03-23T09:25:00.000Z', '7:25 pm', 'AEST'], // no DST in March
    ['Australia/Sydney', '2019-03-21T08:25:00.000Z', '7:25 pm', 'AEDT'],
    ['Australia/Sydney', '2019-06-07T09:50:00.000Z', '7:50 pm', 'AEST'],
    ['Australia/Hobart', '2019-03-21T08:25:00.000Z', '7:25 pm', 'AEDT'],
    ['Australia/Hobart', '2019-06-07T09:50:00.000Z', '7:50 pm', 'AEST'],
    ['Australia/Canberra', '2019-03-21T08:25:00.000Z', '7:25 pm', 'AEDT'],
    ['Australia/Canberra', '2019-06-07T09:50:00.000Z', '7:50 pm', 'AEST'],
  ])('renders %s kickoffs in venue-local time', (timeZone, utc, time, zone) => {
    expect(formatKickoff(utc, timeZone)).toEqual({ time, zone })
  })

  it('renders the Shanghai match in China time, not Australian time', () => {
    const kickoff = formatKickoff('2019-06-02T04:20:00.000Z', 'Asia/Shanghai')

    expect(kickoff.time).toBe('12:20 pm')
    // ICU has no agreed English abbreviation for China Standard Time.
    expect(kickoff.zone).toMatch(/^(GMT\+8|CST)$/)
  })

  it('matches the wall-clock time the API reports for every sample match', () => {
    for (const match of buildFixture().matches) {
      const { time } = formatKickoff(match.utcStart, match.venue.timeZone)
      const fromApi = formatKickoff('invalid', 'Invalid/Zone', match.localStartTime).time

      expect(time).toBe(fromApi)
    }
  })

  it('uses 12 for midnight and noon', () => {
    expect(formatKickoff('2019-06-01T14:00:00.000Z', 'Australia/Melbourne').time).toBe('12:00 am')
    expect(formatKickoff('2019-06-01T02:00:00.000Z', 'Australia/Melbourne').time).toBe('12:00 pm')
  })

  describe('fallback', () => {
    it('uses the API’s local time when the zone is unrecognised', () => {
      expect(formatKickoff('2019-03-21T08:25:00.000Z', 'Mars/Olympus_Mons', '19:25:00')).toEqual({
        time: '7:25 pm',
        zone: null,
      })
    })

    it('uses the API’s local time when the instant is invalid', () => {
      expect(formatKickoff('', 'Australia/Melbourne', '09:05:00').time).toBe('9:05 am')
      expect(formatKickoff('', 'Australia/Melbourne', '00:00:00').time).toBe('12:00 am')
      expect(formatKickoff('', 'Australia/Melbourne', '12:30:00').time).toBe('12:30 pm')
    })

    it('says so when there is nothing usable at all', () => {
      expect(formatKickoff('', 'Nope/Nope')).toEqual({ time: 'Time TBC', zone: null })
      expect(formatKickoff('', 'Nope/Nope', '25:00:00').time).toBe('Time TBC')
    })
  })
})

describe('formatRoundShortName', () => {
  it.each([
    ['R01', 'R1'],
    ['R09', 'R9'],
    ['R10', 'R10'],
    ['R23', 'R23'],
    ['F01', 'F1'],
    ['F04', 'F4'],
    ['r03', 'R3'],
  ])('shortens %s to %s', (code, expected) => {
    expect(formatRoundShortName(code)).toBe(expected)
  })

  it('leaves unrecognised codes alone', () => {
    expect(formatRoundShortName('PRE')).toBe('PRE')
    expect(formatRoundShortName('')).toBe('')
  })
})

describe('AFL scores', () => {
  it('formats goals.behinds', () => {
    expect(formatScoreline(score(14, 13))).toBe('14.13')
    expect(formatScoreline(score(0, 0))).toBe('0.0')
    expect(formatScoreline(score(9, 10))).toBe('9.10')
  })

  it('describes a score in words, with correct plurals', () => {
    expect(describeScore(score(14, 13))).toBe('14 goals, 13 behinds, 97 points')
    expect(describeScore(score(1, 1))).toBe('1 goal, 1 behind, 7 points')
    expect(describeScore({ goals: 0, behinds: 1, points: 1 })).toBe('0 goals, 1 behind, 1 point')
  })
})

describe('getWinner', () => {
  it('picks the side with more points', () => {
    expect(getWinner(score(14, 13), score(9, 10), true)).toBe('home')
    expect(getWinner(score(9, 10), score(14, 13), true)).toBe('away')
  })

  it('compares total points, not goals', () => {
    // 9.16 (70) beats 10.9 (69) despite kicking fewer goals.
    expect(getWinner(score(10, 9), score(9, 16), true)).toBe('away')
  })

  it('recognises a draw', () => {
    expect(getWinner(score(10, 10), score(9, 16), true)).toBe('draw')
  })

  it('declares nothing until the match is complete and both sides have a score', () => {
    expect(getWinner(score(5, 5), score(1, 1), false)).toBeNull()
    expect(getWinner(null, null, true)).toBeNull()
    expect(getWinner(score(5, 5), null, true)).toBeNull()
  })
})

describe('result summaries', () => {
  it('summarises an away win', () => {
    const match = getMatch(buildFixture(), MATCH_IDS.R01_CARL_RICH)

    expect(formatMargin(match)).toBe('Richmond by 33')
    expect(describeResult(match)).toBe('Richmond defeated Carlton by 33 points')
  })

  it('summarises a home win', () => {
    const match = getMatch(buildFixture(), MATCH_IDS.F04_RICH_GWS)

    expect(formatMargin(match)).toBe('Richmond by 89')
    expect(describeResult(match)).toBe('Richmond defeated GWS GIANTS by 89 points')
  })

  it('uses the singular for a one-point margin', () => {
    const match = buildMatch({ score: [[10, 10], [10, 9]] })

    expect(formatMargin(match)).toBe('Carlton by 1')
    expect(describeResult(match)).toBe('Carlton defeated Richmond by 1 point')
  })

  it('summarises a draw', () => {
    const match = buildMatch({ score: [[10, 10], [9, 16]] })

    expect(formatMargin(match)).toBe('Draw')
    expect(describeResult(match)).toBe('Carlton and Richmond drew')
  })

  it('has nothing to say before a result exists', () => {
    const upcoming = buildMatch({ score: undefined })
    const live = buildMatch({ status: STATUS.LIVE })

    expect(formatMargin(upcoming)).toBeNull()
    expect(describeResult(upcoming)).toBeNull()
    expect(formatMargin(live)).toBeNull()
  })
})

describe('compareMatches', () => {
  it('orders by start time', () => {
    const earlier = buildMatch({ id: 2, utc: '2019-03-21T08:25:00.000Z' })
    const later = buildMatch({ id: 1, utc: '2019-03-21T09:25:00.000Z' })

    expect([later, earlier].sort(compareMatches).map((match) => match.id)).toEqual([2, 1])
  })

  it('breaks ties between simultaneous starts by id, for a stable order', () => {
    const a = buildMatch({ id: 7 })
    const b = buildMatch({ id: 3 })

    expect([a, b].sort(compareMatches).map((match) => match.id)).toEqual([3, 7])
  })
})

describe('groupMatchesByDate', () => {
  it('groups matches under one heading per venue-local date, in order', () => {
    const groups = groupMatchesByDate(buildFixture().matches)

    expect(groups.map((group) => [group.label, group.matches.length])).toEqual([
      ['Thursday, 21 March 2019', 1],
      ['Sunday, 24 March 2019', 1],
      ['Saturday, 1 June 2019', 1],
      ['Sunday, 2 June 2019', 1],
      ['Friday, 7 June 2019', 1],
      ['Saturday, 8 June 2019', 1],
      ['Thursday, 5 September 2019', 1],
      ['Saturday, 28 September 2019', 1],
    ])
  })

  it('puts same-day matches in one group, keeping their order', () => {
    const afternoon = buildMatch({ id: 1, utc: '2019-03-23T02:45:00.000Z' })
    const twilight = buildMatch({ id: 2, utc: '2019-03-23T05:35:00.000Z' })
    const nextDay = buildMatch({ id: 3, utc: '2019-03-24T02:10:00.000Z' })

    const groups = groupMatchesByDate([afternoon, twilight, nextDay])

    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({ dateKey: '2019-03-23', label: 'Saturday, 23 March 2019' })
    expect(groups[0]?.matches.map((match) => match.id)).toEqual([1, 2])
    expect(groups[1]?.matches.map((match) => match.id)).toEqual([3])
  })

  it('sorts the groups by date even if the input is not sorted', () => {
    const later = buildMatch({ id: 1, utc: '2019-04-01T08:00:00.000Z' })
    const earlier = buildMatch({ id: 2, utc: '2019-03-01T08:00:00.000Z' })

    expect(groupMatchesByDate([later, earlier]).map((group) => group.dateKey)).toEqual([
      '2019-03-01',
      '2019-04-01',
    ])
  })

  it('returns no groups for no matches', () => {
    expect(groupMatchesByDate([])).toEqual([])
  })
})
