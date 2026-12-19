import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MATCH_IDS, STATUS, buildFixture, buildMatch, getMatch } from '../../test/fixtures'
import { MatchCard } from './MatchCard'

describe('MatchCard', () => {
  describe('a completed match', () => {
    // Carlton 9.10 (64) lost to Richmond 14.13 (97) at the MCG.
    const match = buildMatch()

    it('is labelled by the two teams', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByRole('article', { name: 'Carlton v Richmond' })).toBeInTheDocument()
    })

    it('shows both team names and logos', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByText('Carlton')).toBeInTheDocument()
      expect(screen.getByText('Richmond')).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Carlton logo' })).toHaveAttribute(
        'src',
        'https://logos.test/logos/CARL.svg',
      )
      expect(screen.getByRole('img', { name: 'Richmond logo' })).toHaveAttribute(
        'src',
        'https://logos.test/logos/RICH.svg',
      )
    })

    it('shows total points, with goals.behinds alongside', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByText('64')).toBeInTheDocument()
      expect(screen.getByText('9.10')).toBeInTheDocument()
      expect(screen.getByText('97')).toBeInTheDocument()
      expect(screen.getByText('14.13')).toBeInTheDocument()
    })

    it('uses tabular figures so scores line up down the list', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByText('97')).toHaveClass('tabular-nums')
      expect(screen.getByText('14.13')).toHaveClass('tabular-nums')
    })

    it('spells the score out for screen readers', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByText('14 goals, 13 behinds, 97 points')).toBeInTheDocument()
      expect(screen.getByText('9 goals, 10 behinds, 64 points')).toBeInTheDocument()
    })

    it('shows the date and the kickoff in venue-local time', () => {
      render(<MatchCard match={match} />)

      const time = screen.getByText('Thu 21 Mar · 7:25 pm AEDT')
      expect(time.tagName).toBe('TIME')
      expect(time).toHaveAttribute('datetime', '2019-03-21T08:25:00.000Z')
    })

    it('shows the venue and the round', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByText('MCG')).toBeInTheDocument()
      expect(screen.getByText('Round 1')).toBeInTheDocument()
    })

    it('marks the match as full time and states the margin', () => {
      render(<MatchCard match={match} />)

      expect(screen.getByText('Full time')).toBeInTheDocument()
      expect(screen.getByText('Richmond by 33')).toBeInTheDocument()
      expect(screen.getByText('Richmond defeated Carlton by 33 points')).toBeInTheDocument()
    })
  })

  describe('winner styling', () => {
    it('bolds the winner’s name and score and mutes the loser’s (away win)', () => {
      render(<MatchCard match={buildMatch()} />)

      for (const text of ['Richmond', '97']) {
        expect(screen.getByText(text)).toHaveAttribute('data-emphasis', 'winner')
        expect(screen.getByText(text)).not.toHaveClass('text-ink-muted')
      }
      expect(screen.getByText('Richmond')).toHaveClass('font-bold')
      expect(screen.getByText('97')).toHaveClass('font-extrabold')

      for (const text of ['Carlton', '64']) {
        expect(screen.getByText(text)).toHaveAttribute('data-emphasis', 'loser')
        expect(screen.getByText(text)).toHaveClass('text-ink-muted')
      }
      expect(screen.getByText('Carlton')).not.toHaveClass('font-bold')
    })

    it('bolds the home side when the home side wins', () => {
      const match = getMatch(buildFixture(), MATCH_IDS.R01_FREM_NM) // Fremantle 141 – 59

      render(<MatchCard match={match} />)

      expect(screen.getByText('Fremantle')).toHaveAttribute('data-emphasis', 'winner')
      expect(screen.getByText('141')).toHaveAttribute('data-emphasis', 'winner')
      expect(screen.getByText('North Melbourne')).toHaveAttribute('data-emphasis', 'loser')
      expect(screen.getByText('59')).toHaveAttribute('data-emphasis', 'loser')
    })

    it('favours neither side in a draw', () => {
      render(<MatchCard match={buildMatch({ score: [[10, 10], [9, 16]] })} />)

      expect(screen.getByText('Carlton')).toHaveAttribute('data-emphasis', 'neutral')
      expect(screen.getByText('Richmond')).toHaveAttribute('data-emphasis', 'neutral')
      expect(screen.getAllByText('70')).toHaveLength(2)
      expect(screen.getByText('Draw')).toBeInTheDocument()
    })
  })

  describe('finals', () => {
    it('badges the Grand Final', () => {
      render(<MatchCard match={getMatch(buildFixture(), MATCH_IDS.F04_RICH_GWS)} />)

      expect(screen.getByText('Grand Final')).toBeInTheDocument()
      expect(screen.getByText('Finals Round 4')).toBeInTheDocument()
    })

    it('badges other finals with their own type', () => {
      render(<MatchCard match={getMatch(buildFixture(), MATCH_IDS.F01_WCE_ESS)} />)

      expect(screen.getByText('Elimination Final')).toBeInTheDocument()
      expect(screen.queryByText('Grand Final')).not.toBeInTheDocument()
    })

    it('shows no match-type badge in the regular season', () => {
      render(<MatchCard match={buildMatch()} />)

      expect(screen.queryByText('Regular Season')).not.toBeInTheDocument()
      expect(screen.queryByText(/Final$/)).not.toBeInTheDocument()
    })
  })

  describe('a match without a score', () => {
    const upcoming = buildMatch({ score: undefined })

    it('shows "vs" and the scheduled start time instead of a score', () => {
      render(<MatchCard match={upcoming} />)

      const card = within(screen.getByRole('article', { name: 'Carlton v Richmond' }))
      expect(card.getByText('vs')).toBeInTheDocument()
      expect(card.getByText('7:25 pm')).toBeInTheDocument()
      expect(card.getByText('AEDT')).toBeInTheDocument()
    })

    it('shows no result, margin or winner emphasis', () => {
      render(<MatchCard match={upcoming} />)

      expect(screen.queryByText('Full time')).not.toBeInTheDocument()
      expect(screen.queryByText(/ by \d+/)).not.toBeInTheDocument()
      expect(screen.queryByText(/goals/)).not.toBeInTheDocument()
      expect(screen.getByText('Scheduled')).toBeInTheDocument()
      expect(screen.getByText('Carlton')).toHaveAttribute('data-emphasis', 'neutral')
      expect(screen.getByText('Richmond')).toHaveAttribute('data-emphasis', 'neutral')
    })

    it('still shows the teams, logos, date and venue', () => {
      render(<MatchCard match={upcoming} />)

      expect(screen.getByRole('img', { name: 'Carlton logo' })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Richmond logo' })).toBeInTheDocument()
      expect(screen.getByText('Thu 21 Mar · 7:25 pm AEDT')).toBeInTheDocument()
      expect(screen.getByText('MCG')).toBeInTheDocument()
    })
  })

  it('shows live scores without declaring a winner', () => {
    render(<MatchCard match={buildMatch({ status: STATUS.LIVE })} />)

    expect(screen.getByText('In Progress')).toBeInTheDocument()
    expect(screen.getByText('97')).toHaveAttribute('data-emphasis', 'neutral')
    expect(screen.queryByText('Full time')).not.toBeInTheDocument()
    expect(screen.queryByText('Richmond by 33')).not.toBeInTheDocument()
  })

  describe('venue time zones', () => {
    it('shows the Shanghai match in Shanghai time', () => {
      render(<MatchCard match={getMatch(buildFixture(), MATCH_IDS.R11_STK_PA)} />)

      expect(screen.getByText(/^Sun 2 June? · 12:20 pm (GMT\+8|CST)$/)).toBeInTheDocument()
      expect(screen.getByText('Adelaide Arena at Jiangwan Stadium')).toBeInTheDocument()
    })

    it('shows a Perth match in Perth time', () => {
      render(<MatchCard match={getMatch(buildFixture(), MATCH_IDS.R01_FREM_NM)} />)

      expect(screen.getByText('Sun 24 Mar · 3:20 pm AWST')).toBeInTheDocument()
    })

    it('falls back to the API’s local time for an unrecognised zone', () => {
      const match = buildMatch({
        venue: { id: 1, code: 'XX', name: 'Nowhere Oval', timeZone: 'Mars/Olympus_Mons' },
      })

      render(<MatchCard match={match} />)

      expect(screen.getByText('Thu 21 Mar · 7:25 pm')).toBeInTheDocument()
    })
  })
})
