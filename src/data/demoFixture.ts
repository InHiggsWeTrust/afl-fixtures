import type { RawFixture, RawSquad, RawVenue, ScheduledMatch } from '../types/fixture'
import { normalizeFixture } from '../utils/normalizeFixture'

const teams = {
  CARL: { id: 30, code: 'CARL', name: 'Carlton' },
  RICH: { id: 120, code: 'RICH', name: 'Richmond' },
  GEEL: { id: 70, code: 'GEEL', name: 'Geelong Cats' },
  HAW: { id: 80, code: 'HAW', name: 'Hawthorn' },
  FREM: { id: 60, code: 'FREM', name: 'Fremantle' },
  WCE: { id: 150, code: 'WCE', name: 'West Coast Eagles' },
  ADEL: { id: 10, code: 'ADEL', name: 'Adelaide Crows' },
  PA: { id: 110, code: 'PA', name: 'Port Adelaide' },
} satisfies Record<string, RawSquad>

const melbourne: RawVenue = { id: 40, code: 'MCG', name: 'MCG', timeZone: 'Australia/Melbourne' }
const perth: RawVenue = { id: 2925, code: 'OS', name: 'Optus Stadium', timeZone: 'Australia/Perth' }
const adelaide: RawVenue = { id: 50, code: 'AO', name: 'Adelaide Oval', timeZone: 'Australia/Adelaide' }

function match(
  id: number,
  home: RawSquad,
  away: RawSquad,
  venue: RawVenue,
  date: string,
  utcTime: string,
  localTime: string,
): ScheduledMatch {
  return {
    id,
    roundOrder: -id,
    squads: { home, away },
    venue,
    date: { startDate: date, startTime: localTime, utcMatchStart: `${date}T${utcTime}Z` },
    status: { id: 1, code: 'SCHD', name: 'Scheduled', typeId: 1, typeName: 'Scheduled' },
    type: { id: 1, code: 'REG', name: 'Regular Season' },
  }
}

/** Fictional fixtures in July of the next calendar year; never mixed into API data. */
export function createDemoFixture(now = new Date()) {
  const year = now.getUTCFullYear() + 1
  const date = (day: number) => `${year}-07-${String(day).padStart(2, '0')}`
  const rounds = [
    {
      id: -1, code: 'R01', name: 'Round 1', number: 1, phaseNumber: 1,
      matches: [
        match(-1, teams.CARL, teams.RICH, melbourne, date(10), '09:20:00', '19:20:00'),
        match(-2, teams.GEEL, teams.HAW, melbourne, date(11), '03:30:00', '13:30:00'),
        match(-3, teams.FREM, teams.WCE, perth, date(11), '08:10:00', '16:10:00'),
        match(-4, teams.ADEL, teams.PA, adelaide, date(12), '05:40:00', '15:10:00'),
      ],
    },
    {
      id: -2, code: 'R02', name: 'Round 2', number: 2, phaseNumber: 2,
      matches: [
        match(-5, teams.RICH, teams.HAW, melbourne, date(17), '09:20:00', '19:20:00'),
        match(-6, teams.CARL, teams.GEEL, melbourne, date(18), '03:30:00', '13:30:00'),
        match(-7, teams.WCE, teams.ADEL, perth, date(18), '08:10:00', '16:10:00'),
        match(-8, teams.PA, teams.FREM, adelaide, date(19), '05:40:00', '15:10:00'),
      ],
    },
  ]
  const raw: RawFixture = {
    competitionCode: 'DEMO',
    competitionId: -1,
    competitionName: 'Hypothetical AFL Fixtures',
    competitionType: 'Demo',
    seasonId: year,
    startDate: date(10),
    endDate: date(19),
    startYear: year,
    endYear: year,
    firstMatchStart: `${date(10)}T09:20:00Z`,
    phases: [{ id: -1, code: 'HA', name: 'Home & Away', rounds }],
  }
  return normalizeFixture(raw)
}
