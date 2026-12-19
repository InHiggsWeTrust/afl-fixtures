import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { buildRawFixture } from './test/fixtures'
import { jsonResponse, renderWithQueryClient } from './test/render'

/*
 * End-to-end through the real hooks and components; only the network is
 * faked. The sample season has 8 matches and 3 byes (see test/fixtures.ts).
 */

function stubFixtureApi(implementation: () => Promise<Response> = async () => jsonResponse(buildRawFixture())) {
  const mock = vi.fn(implementation)
  vi.stubGlobal('fetch', mock)
  return mock
}

async function renderApp(url = '/') {
  window.history.replaceState(null, '', url)
  renderWithQueryClient(<App />)
  return userEvent.setup()
}

const cards = () => screen.queryAllByRole('article')
const cardNames = () =>
  cards().map((card) => within(card).getByRole('heading', { level: 3 }).textContent)
const matchCount = () => screen.getByText(/^Showing/).textContent
const byeStrip = () => screen.queryByRole('region', { name: 'Teams on a Bye' })

async function chooseOption(user: ReturnType<typeof userEvent.setup>, select: RegExp, option: string) {
  await user.click(screen.getByRole('combobox', { name: select }))
  await user.click(screen.getByRole('option', { name: option }))
}

describe('App', () => {
  describe('loading the fixture', () => {
    it('shows skeletons, then the season', async () => {
      stubFixtureApi()
      await renderApp()

      expect(screen.getByText('Loading fixtures…')).toBeInTheDocument()

      expect(
        await screen.findByRole('heading', { level: 1, name: 'AFL Premiership Season 2019' }),
      ).toBeInTheDocument()
      expect(screen.queryByText('Loading fixtures…')).not.toBeInTheDocument()
      expect(cards()).toHaveLength(8)
      expect(matchCount()).toBe('Showing 8 of 8 matches · 3 on a bye')
    })

    it('shows the season totals in the header and sets the document title', async () => {
      stubFixtureApi()
      await renderApp()
      await screen.findAllByRole('article')

      const header = within(screen.getByRole('banner'))
      expect(header.getByText('Matches').nextElementSibling).toHaveTextContent('8')
      expect(header.getByText('Rounds').nextElementSibling).toHaveTextContent('5')
      expect(header.getByText('Teams').nextElementSibling).toHaveTextContent('14')
      await waitFor(() =>
        expect(document.title).toBe('AFL Premiership Season 2019 · Fixtures & Results'),
      )
    })

    it('requests the fixture once', async () => {
      const fetchMock = stubFixtureApi()
      await renderApp()
      await screen.findAllByRole('article')

      expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('lists matches chronologically and byes below them', async () => {
      stubFixtureApi()
      await renderApp()
      await screen.findAllByRole('article')

      expect(cardNames()).toEqual([
        'Carlton v Richmond',
        'Fremantle v North Melbourne',
        'Melbourne v Adelaide Crows',
        'St Kilda v Port Adelaide',
        'Richmond v Geelong Cats',
        'Carlton v Brisbane Lions',
        'West Coast Eagles v Essendon',
        'Richmond v GWS GIANTS',
      ])
      expect(byeStrip()).toBeInTheDocument()
    })
  })

  describe('filtering', () => {
    it('filters by round and syncs the URL', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await user.click(screen.getByRole('radio', { name: 'Round 1' }))

      expect(cardNames()).toEqual(['Carlton v Richmond', 'Fremantle v North Melbourne'])
      expect(matchCount()).toBe('Showing 2 of 8 matches')
      expect(window.location.search).toBe('?round=R01')
      expect(byeStrip()).not.toBeInTheDocument()
    })

    it('shows the teams on a bye for a bye round', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await user.click(screen.getByRole('radio', { name: 'Round 12' }))

      expect(cards()).toHaveLength(2)
      expect(matchCount()).toBe('Showing 2 of 8 matches · 3 on a bye')
      const byes = within(byeStrip()!).getAllByRole('listitem')
      expect(byes.map((bye) => bye.textContent)).toEqual(['Essendon', 'Hawthorn', 'St Kilda'])
    })

    it('filters by a finals round', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await user.click(screen.getByRole('radio', { name: 'Finals Round 4' }))

      expect(cardNames()).toEqual(['Richmond v GWS GIANTS'])
      expect(within(cards()[0]!).getByText('Grand Final')).toBeInTheDocument()
      expect(window.location.search).toBe('?round=F04')
    })

    it('filters by team, home or away', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await chooseOption(user, /Team/, 'Richmond')

      expect(cardNames()).toEqual([
        'Carlton v Richmond',
        'Richmond v Geelong Cats',
        'Richmond v GWS GIANTS',
      ])
      expect(window.location.search).toBe('?team=RICH')
    })

    it('filters by venue', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await chooseOption(user, /Venue/, 'Optus Stadium')

      expect(cardNames()).toEqual(['Fremantle v North Melbourne', 'West Coast Eagles v Essendon'])
      expect(window.location.search).toBe('?venue=OS')
      // Byes have no venue, so they drop out of a venue-filtered view.
      expect(byeStrip()).not.toBeInTheDocument()
    })

    it('combines round, team and venue', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await chooseOption(user, /Team/, 'Richmond')
      await chooseOption(user, /Venue/, 'MCG')
      expect(cards()).toHaveLength(3)

      await user.click(screen.getByRole('radio', { name: 'Round 12' }))

      expect(cardNames()).toEqual(['Richmond v Geelong Cats'])
      expect(matchCount()).toBe('Showing 1 of 8 matches')
      expect(window.location.search).toBe('?round=R12&team=RICH&venue=MCG')
    })

    it('shows a team’s bye when it has no match in the selected round', async () => {
      stubFixtureApi()
      const user = await renderApp()
      await screen.findAllByRole('article')

      await user.click(screen.getByRole('radio', { name: 'Round 12' }))
      await chooseOption(user, /Team/, 'Hawthorn')

      expect(cards()).toHaveLength(0)
      expect(matchCount()).toBe('Showing 0 of 8 matches · 1 on a bye')
      expect(within(byeStrip()!).getByText('Hawthorn')).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'No matches found' })).not.toBeInTheDocument()
    })

    it('removes one filter from its chip, keeping the rest', async () => {
      stubFixtureApi()
      const user = await renderApp('/?round=R12&team=CARL')
      await screen.findAllByRole('article')
      expect(cards()).toHaveLength(1)

      await user.click(screen.getByRole('button', { name: 'Remove team filter: Carlton' }))

      expect(cards()).toHaveLength(2)
      expect(window.location.search).toBe('?round=R12')
    })
  })

  describe('empty state and reset', () => {
    it('explains when nothing matches, and resets from the empty state', async () => {
      stubFixtureApi()
      const user = await renderApp('/?round=R01&team=CARL&venue=OS')

      expect(await screen.findByRole('heading', { name: 'No matches found' })).toBeInTheDocument()
      expect(cards()).toHaveLength(0)
      expect(matchCount()).toBe('Showing 0 of 8 matches')

      // One reset lives in the filter bar, one in the empty state itself.
      const emptyState = screen.getByRole('heading', { name: 'No matches found' }).closest('[role="status"]')
      await user.click(within(emptyState as HTMLElement).getByRole('button', { name: 'Reset filters' }))

      expect(cards()).toHaveLength(8)
      expect(window.location.search).toBe('')
      expect(screen.queryByRole('heading', { name: 'No matches found' })).not.toBeInTheDocument()
    })

    it('resets every filter in one click from the filter bar', async () => {
      stubFixtureApi()
      const user = await renderApp('/?round=R12&team=RICH&venue=MCG')
      await screen.findAllByRole('article')
      expect(cards()).toHaveLength(1)

      await user.click(screen.getByRole('button', { name: 'Reset filters' }))

      expect(cards()).toHaveLength(8)
      expect(window.location.search).toBe('')
      expect(screen.getByRole('radio', { name: 'All Rounds' })).toBeChecked()
      expect(screen.getByRole('combobox', { name: /Team/ })).toHaveAccessibleName('Team All teams')
      expect(screen.getByRole('combobox', { name: /Venue/ })).toHaveAccessibleName('Venue All venues')
      expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument()
    })
  })

  describe('shareable URLs', () => {
    it('restores a filtered view from the URL', async () => {
      stubFixtureApi()
      await renderApp('/?round=R12&team=CARL&venue=MRVL')

      await screen.findAllByRole('article')

      expect(cardNames()).toEqual(['Carlton v Brisbane Lions'])
      expect(screen.getByRole('radio', { name: 'Round 12' })).toBeChecked()
      expect(screen.getByRole('combobox', { name: /Team/ })).toHaveAccessibleName('Team Carlton')
      expect(screen.getByRole('combobox', { name: /Venue/ })).toHaveAccessibleName(
        'Venue Marvel Stadium',
      )
      expect(window.location.search).toBe('?round=R12&team=CARL&venue=MRVL')
    })

    it('ignores unknown values instead of showing an empty page', async () => {
      stubFixtureApi()
      await renderApp('/?round=R99&team=NOPE')

      await screen.findAllByRole('article')

      expect(cards()).toHaveLength(8)
      expect(screen.getByRole('radio', { name: 'All Rounds' })).toBeChecked()
      expect(window.location.search).toBe('')
    })
  })

  describe('errors', () => {
    it('shows a retryable error, then recovers', async () => {
      const fetchMock = stubFixtureApi(async () => {
        throw new TypeError('Failed to fetch')
      })
      const user = await renderApp()

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('We couldn’t load the fixture')
      expect(cards()).toHaveLength(0)
      // The initial attempt plus two automatic retries.
      expect(fetchMock).toHaveBeenCalledTimes(3)

      fetchMock.mockImplementation(async () => jsonResponse(buildRawFixture()))
      await user.click(within(alert).getByRole('button', { name: 'Try again' }))

      expect(await screen.findAllByRole('article')).toHaveLength(8)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('does not retry a request the server rejected outright', async () => {
      const fetchMock = stubFixtureApi(async () => jsonResponse({ message: 'Forbidden' }, 403))
      await renderApp()

      expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 403')
      expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('explains a missing endpoint without calling the network', async () => {
      vi.stubEnv('VITE_FIXTURE_API_URL', '')
      const fetchMock = stubFixtureApi()
      await renderApp()

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('The fixture API is not configured')
      expect(within(alert).queryByRole('button')).not.toBeInTheDocument()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('renders a season with no matches without crashing', async () => {
      stubFixtureApi(async () => jsonResponse({ ...buildRawFixture(), phases: [] }))
      await renderApp()

      expect(await screen.findByRole('heading', { name: 'No matches found' })).toBeInTheDocument()
      expect(screen.getByText(/no fixtures to show/)).toBeInTheDocument()
    })
  })
})
