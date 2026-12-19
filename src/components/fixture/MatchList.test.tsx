import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { FixtureApiError } from '../../api/fixture'
import { buildFixture } from '../../test/fixtures'
import { MatchList } from './MatchList'

const fixture = buildFixture()

type Props = ComponentProps<typeof MatchList>

function renderList(overrides: Partial<Props> = {}) {
  const props: Props = {
    matches: fixture.matches,
    byes: [],
    isLoading: false,
    error: null,
    isRetrying: false,
    onRetry: vi.fn(),
    hasActiveFilters: false,
    onResetFilters: vi.fn(),
    ...overrides,
  }
  render(<MatchList {...props} />)
  return props
}

describe('MatchList', () => {
  describe('with matches', () => {
    it('renders a card for every match', () => {
      renderList()

      expect(screen.getAllByRole('article')).toHaveLength(8)
    })

    it('groups matches under date headings, in chronological order', () => {
      renderList()

      const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
      expect(headings).toEqual([
        'Thursday, 21 March 2019',
        'Sunday, 24 March 2019',
        'Saturday, 1 June 2019',
        'Sunday, 2 June 2019',
        'Friday, 7 June 2019',
        'Saturday, 8 June 2019',
        'Thursday, 5 September 2019',
        'Saturday, 28 September 2019',
      ])
    })

    it('places each match in the group for its date', () => {
      renderList()

      const group = within(screen.getByRole('region', { name: 'Thursday, 21 March 2019' }))
      expect(group.getAllByRole('article')).toHaveLength(1)
      expect(group.getByRole('article', { name: 'Carlton v Richmond' })).toBeInTheDocument()
      expect(group.getByText('1 match')).toBeInTheDocument()
    })

    it('pluralises the per-day match count', () => {
      const sameDay = fixture.matches.map((match) => ({ ...match, dateKey: '2019-03-21' }))

      renderList({ matches: sameDay })

      expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)
      expect(screen.getByText('8 matches')).toBeInTheDocument()
    })

    it('makes the date headings sticky', () => {
      renderList()

      const heading = screen.getByRole('heading', { name: 'Thursday, 21 March 2019' })
      expect(heading.parentElement).toHaveClass('sticky')
    })
  })

  describe('byes', () => {
    it('renders the bye strip below the matches when the view includes byes', () => {
      renderList({ byes: fixture.byes })

      const strip = screen.getByRole('region', { name: 'Teams on a Bye' })
      const names = within(strip)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
      expect(names).toEqual(['Essendon', 'Hawthorn', 'St Kilda'])
      expect(within(strip).getByRole('heading', { name: 'Round 12' })).toBeInTheDocument()

      // Below the match list, not above or within it.
      const lastCard = screen.getAllByRole('article').at(-1)!
      expect(lastCard.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('renders no bye strip when there are no byes', () => {
      renderList()

      expect(screen.queryByRole('region', { name: 'Teams on a Bye' })).not.toBeInTheDocument()
    })

    it('does not treat a byes-only view as empty', () => {
      const hawthorn = fixture.byes.filter((bye) => bye.team.code === 'HAW')

      renderList({ matches: [], byes: hawthorn, hasActiveFilters: true })

      expect(screen.queryByRole('heading', { name: 'No matches found' })).not.toBeInTheDocument()
      expect(screen.getByText('No matches to show for this selection.')).toBeInTheDocument()
      expect(
        within(screen.getByRole('region', { name: 'Teams on a Bye' })).getByText('Hawthorn'),
      ).toBeInTheDocument()
    })
  })

  describe('loading', () => {
    it('announces loading and shows skeletons instead of content', () => {
      renderList({ isLoading: true, matches: [] })

      expect(screen.getByRole('status')).toHaveTextContent('Loading fixtures…')
      expect(screen.queryByRole('article')).not.toBeInTheDocument()
      expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    })
  })

  describe('empty', () => {
    it('explains that no matches fit the filters and offers a reset', async () => {
      const user = userEvent.setup()
      const { onResetFilters } = renderList({ matches: [], hasActiveFilters: true })

      expect(screen.getByRole('heading', { name: 'No matches found' })).toBeInTheDocument()
      expect(screen.getByText(/No matches fit this combination/)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Reset filters' }))

      expect(onResetFilters).toHaveBeenCalledOnce()
    })

    it('offers no reset when there is nothing to reset', () => {
      renderList({ matches: [], hasActiveFilters: false })

      expect(screen.getByRole('heading', { name: 'No matches found' })).toBeInTheDocument()
      expect(screen.getByText(/no fixtures to show/)).toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })
  })

  describe('error', () => {
    it('shows the failure as an alert with a retry button', async () => {
      const user = userEvent.setup()
      const error = new FixtureApiError('network', 'We couldn’t reach the fixture service.')
      const { onRetry } = renderList({ matches: [], error })

      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent('We couldn’t load the fixture')
      expect(alert).toHaveTextContent('We couldn’t reach the fixture service.')

      await user.click(within(alert).getByRole('button', { name: 'Try again' }))

      expect(onRetry).toHaveBeenCalledOnce()
    })

    it('disables the button and says so while a retry is in flight', () => {
      const error = new FixtureApiError('http', 'HTTP 503', { status: 503 })

      renderList({ matches: [], error, isRetrying: true })

      expect(screen.getByRole('button', { name: 'Retrying…' })).toBeDisabled()
    })

    it('offers no retry for a problem a retry cannot fix', () => {
      const error = new FixtureApiError('config', 'The fixture API is not configured.')

      renderList({ matches: [], error })

      expect(screen.getByRole('alert')).toHaveTextContent('The fixture API is not configured.')
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('never shows the raw message of an unexpected error', () => {
      renderList({ matches: [], error: new Error('Cannot read properties of undefined') })

      const alert = screen.getByRole('alert')
      expect(alert).not.toHaveTextContent('Cannot read properties')
      expect(alert).toHaveTextContent('Something went wrong while loading the fixture.')
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    })

    it('takes precedence over the empty state', () => {
      renderList({ matches: [], error: new FixtureApiError('network', 'Offline') })

      expect(screen.queryByRole('heading', { name: 'No matches found' })).not.toBeInTheDocument()
    })
  })
})
