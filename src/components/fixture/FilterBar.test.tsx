import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { buildFixture } from '../../test/fixtures'
import { NO_FILTERS } from '../../utils/filterFixture'
import { FilterBar } from './FilterBar'

const fixture = buildFixture()

type Props = ComponentProps<typeof FilterBar>

function setup(overrides: Partial<Props> = {}) {
  const props: Props = {
    rounds: fixture.rounds,
    teams: fixture.teams,
    venues: fixture.venues,
    filters: NO_FILTERS,
    onFilterChange: vi.fn(),
    onReset: vi.fn(),
    matchCount: 8,
    totalCount: 8,
    byeCount: 0,
    ...overrides,
  }
  render(<FilterBar {...props} />)
  return { user: userEvent.setup(), ...props }
}

describe('FilterBar', () => {
  it('lists every team, after an "All teams" option', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('combobox', { name: /Team/ }))

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options[0]).toBe('All teams')
    expect(options).toHaveLength(fixture.teams.length + 1)
    expect(options).toContain('Hawthorn')
  })

  it('lists every venue, after an "All venues" option', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('combobox', { name: /Venue/ }))

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All venues',
      'Adelaide Arena at Jiangwan Stadium',
      'Marvel Stadium',
      'MCG',
      'Optus Stadium',
      'TIO Stadium',
    ])
  })

  it('reports a chosen team by its code', async () => {
    const { user, onFilterChange } = setup()

    await user.click(screen.getByRole('combobox', { name: /Team/ }))
    await user.click(screen.getByRole('option', { name: 'Carlton' }))

    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith('team', 'CARL')
  })

  it('reports a chosen venue by its code', async () => {
    const { user, onFilterChange } = setup()

    await user.click(screen.getByRole('combobox', { name: /Venue/ }))
    await user.click(screen.getByRole('option', { name: 'Optus Stadium' }))

    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith('venue', 'OS')
  })

  it('clears a filter when its "All" option is chosen', async () => {
    const { user, onFilterChange } = setup({ filters: { ...NO_FILTERS, team: 'CARL' } })

    await user.click(screen.getByRole('combobox', { name: /Team/ }))
    await user.click(screen.getByRole('option', { name: 'All teams' }))

    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith('team', null)
  })

  it('reflects the active filters in the selects', () => {
    setup({ filters: { round: null, team: 'RICH', venue: 'MCG' } })

    expect(screen.getByRole('combobox', { name: /Team/ })).toHaveAccessibleName('Team Richmond')
    expect(screen.getByRole('combobox', { name: /Venue/ })).toHaveAccessibleName('Venue MCG')
  })

  describe('match count', () => {
    it('shows how many of the season’s matches are in view, as a live region', () => {
      setup({ matchCount: 2, totalCount: 8 })

      expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 8 matches')
    })

    it('mentions byes only when the view has some', () => {
      setup({ matchCount: 2, totalCount: 8, byeCount: 3 })

      expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 8 matches · 3 on a bye')
    })
  })

  describe('active filter chips', () => {
    it('shows no chips or reset button when nothing is filtered', () => {
      setup()

      expect(screen.queryByRole('list', { name: 'Active filters' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument()
    })

    it('shows a chip per active filter, using readable names', () => {
      setup({ filters: { round: 'R12', team: 'CARL', venue: 'MRVL' } })

      const chips = within(screen.getByRole('list', { name: 'Active filters' }))
      expect(chips.getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
        'Round 12',
        'Carlton',
        'Marvel Stadium',
      ])
    })

    it('removes a single filter from its chip', async () => {
      const { user, onFilterChange } = setup({
        filters: { round: 'R12', team: 'CARL', venue: null },
      })

      await user.click(screen.getByRole('button', { name: 'Remove team filter: Carlton' }))

      expect(onFilterChange).toHaveBeenCalledExactlyOnceWith('team', null)
    })

    it('resets everything in one click', async () => {
      const { user, onReset } = setup({ filters: { round: 'R12', team: 'CARL', venue: 'MRVL' } })

      await user.click(screen.getByRole('button', { name: 'Reset filters' }))

      expect(onReset).toHaveBeenCalledOnce()
    })
  })
})
