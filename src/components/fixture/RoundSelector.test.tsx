import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { buildFixture } from '../../test/fixtures'
import { RoundSelector } from './RoundSelector'

const { rounds } = buildFixture() // R01, R11, R12, F01, F04

function setup(initialValue: string | null = null) {
  const onChange = vi.fn()

  function Harness() {
    const [value, setValue] = useState(initialValue)
    return (
      <RoundSelector
        rounds={rounds}
        value={value}
        onChange={(code) => {
          onChange(code)
          setValue(code)
        }}
      />
    )
  }

  render(<Harness />)
  return { user: userEvent.setup(), onChange }
}

const checked = () => screen.getByRole('radio', { checked: true })

describe('RoundSelector', () => {
  it('offers All Rounds, every round and every finals round', () => {
    setup()

    expect(screen.getByRole('radiogroup', { name: 'Filter by round' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((radio) => radio.textContent)).toEqual([
      'All Rounds',
      'R1',
      'R11',
      'R12',
      'F1',
      'F4',
    ])
  })

  it('gives the abbreviated pills their full name for assistive tech', () => {
    setup()

    expect(screen.getByRole('radio', { name: 'Round 1' })).toHaveTextContent('R1')
    expect(screen.getByRole('radio', { name: 'Finals Round 4' })).toHaveTextContent('F4')
  })

  it('checks All Rounds when no round is selected', () => {
    setup(null)

    expect(checked()).toHaveAccessibleName('All Rounds')
  })

  it('checks the selected round, and only that one', () => {
    setup('R12')

    expect(checked()).toHaveAccessibleName('Round 12')
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1)
  })

  it('selects a round on click', async () => {
    const { user, onChange } = setup()

    await user.click(screen.getByRole('radio', { name: 'Round 11' }))

    expect(onChange).toHaveBeenCalledExactlyOnceWith('R11')
    expect(checked()).toHaveAccessibleName('Round 11')
  })

  it('selects a finals round on click', async () => {
    const { user, onChange } = setup()

    await user.click(screen.getByRole('radio', { name: 'Finals Round 1' }))

    expect(onChange).toHaveBeenCalledExactlyOnceWith('F01')
  })

  it('returns to all rounds via the All Rounds pill', async () => {
    const { user, onChange } = setup('R12')

    await user.click(screen.getByRole('radio', { name: 'All Rounds' }))

    expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
  })

  describe('keyboard', () => {
    it('is a single tab stop (roving tabindex)', () => {
      setup('R11')

      const tabbable = screen.getAllByRole('radio').filter((radio) => radio.tabIndex === 0)
      expect(tabbable).toHaveLength(1)
      expect(tabbable[0]).toHaveAccessibleName('Round 11')
    })

    it('moves selection and focus together with the arrow keys', async () => {
      const { user, onChange } = setup()

      await user.tab()
      expect(screen.getByRole('radio', { name: 'All Rounds' })).toHaveFocus()

      await user.keyboard('{ArrowRight}')
      expect(onChange).toHaveBeenLastCalledWith('R01')
      expect(screen.getByRole('radio', { name: 'Round 1' })).toHaveFocus()

      await user.keyboard('{ArrowRight}{ArrowLeft}{ArrowLeft}')
      expect(onChange).toHaveBeenLastCalledWith(null)
      expect(screen.getByRole('radio', { name: 'All Rounds' })).toHaveFocus()
    })

    it('wraps around at either end', async () => {
      const { user, onChange } = setup()

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(onChange).toHaveBeenLastCalledWith('F04')

      await user.keyboard('{ArrowRight}')
      expect(onChange).toHaveBeenLastCalledWith(null)
    })

    it('jumps to the first and last option with Home and End', async () => {
      const { user, onChange } = setup('R11')

      await user.tab()
      await user.keyboard('{End}')
      expect(onChange).toHaveBeenLastCalledWith('F04')
      expect(screen.getByRole('radio', { name: 'Finals Round 4' })).toHaveFocus()

      await user.keyboard('{Home}')
      expect(onChange).toHaveBeenLastCalledWith(null)
    })
  })

  it('marks the group busy and shows only All Rounds while loading', () => {
    render(<RoundSelector rounds={[]} value={null} onChange={vi.fn()} isLoading />)

    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getAllByRole('radio')).toHaveLength(1)
  })
})
