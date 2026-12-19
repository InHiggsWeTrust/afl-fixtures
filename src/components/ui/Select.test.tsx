import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Select, type SelectOption } from './Select'

const OPTIONS: SelectOption[] = [
  { value: '', label: 'All teams' },
  { value: 'ADEL', label: 'Adelaide Crows' },
  { value: 'BL', label: 'Brisbane Lions' },
  { value: 'CARL', label: 'Carlton' },
  { value: 'COLL', label: 'Collingwood' },
  { value: 'STK', label: 'St Kilda' },
  { value: 'SYD', label: 'Sydney Swans' },
]

function setup(initialValue = '') {
  const onChange = vi.fn()

  function Harness() {
    const [value, setValue] = useState(initialValue)
    return (
      <>
        <Select
          label="Team"
          value={value}
          options={OPTIONS}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
        <button type="button">After</button>
      </>
    )
  }

  render(<Harness />)
  return { user: userEvent.setup(), onChange, trigger: screen.getByRole('combobox') }
}

/** The option currently highlighted, as exposed to assistive tech. */
function activeOption(trigger: HTMLElement): HTMLElement | null {
  const id = trigger.getAttribute('aria-activedescendant')
  return id ? document.getElementById(id) : null
}

describe('Select', () => {
  describe('semantics', () => {
    it('is a labelled combobox that announces its current value', () => {
      const { trigger } = setup('CARL')

      expect(trigger).toHaveAccessibleName('Team Carlton')
      expect(trigger).toHaveAttribute('aria-haspopup', 'listbox')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })

    it('exposes the options as a labelled listbox with one selected', async () => {
      const { user, trigger } = setup('CARL')

      await user.click(trigger)

      const listbox = screen.getByRole('listbox', { name: 'Team' })
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(trigger).toHaveAttribute('aria-controls', listbox.id)
      expect(within(listbox).getAllByRole('option')).toHaveLength(OPTIONS.length)
      expect(within(listbox).getAllByRole('option', { selected: true })).toHaveLength(1)
      expect(within(listbox).getByRole('option', { name: 'Carlton' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
    })

    it('falls back to the first option for a value it does not know', () => {
      const { trigger } = setup('NOPE')

      expect(trigger).toHaveAccessibleName('Team All teams')
    })
  })

  describe('pointer', () => {
    it('selects an option on click and closes', async () => {
      const { user, onChange, trigger } = setup()

      await user.click(trigger)
      await user.click(screen.getByRole('option', { name: 'Carlton' }))

      expect(onChange).toHaveBeenCalledExactlyOnceWith('CARL')
      expect(trigger).toHaveAccessibleName('Team Carlton')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })

    it('keeps focus on the trigger after choosing, so keyboard use can continue', async () => {
      const { user, trigger } = setup()

      await user.click(trigger)
      await user.click(screen.getByRole('option', { name: 'Carlton' }))

      expect(trigger).toHaveFocus()
    })

    it('toggles closed when the trigger is clicked again', async () => {
      const { user, trigger } = setup()

      await user.click(trigger)
      await user.click(trigger)

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })

    it('closes on an outside press without changing the value', async () => {
      const { user, onChange, trigger } = setup()

      await user.click(trigger)
      await user.click(document.body)

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not fire onChange when the selected option is chosen again', async () => {
      const { user, onChange, trigger } = setup('CARL')

      await user.click(trigger)
      await user.click(screen.getByRole('option', { name: 'Carlton' }))

      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('keyboard', () => {
    it.each(['{ArrowDown}', '{ArrowUp}', '{Enter}', ' '])(
      'opens with %s, highlighting the selected option',
      async (key) => {
        const { user, trigger } = setup('BL')

        await user.tab()
        expect(trigger).toHaveFocus()
        await user.keyboard(key)

        expect(screen.getByRole('listbox')).toBeInTheDocument()
        expect(activeOption(trigger)).toHaveTextContent('Brisbane Lions')
      },
    )

    it('moves the highlight with the arrow keys and selects with Enter', async () => {
      const { user, onChange, trigger } = setup()

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}')
      expect(activeOption(trigger)).toHaveTextContent('Adelaide Crows')

      await user.keyboard('{Enter}')

      expect(onChange).toHaveBeenCalledExactlyOnceWith('ADEL')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(trigger).toHaveFocus()
    })

    it('selects with Space', async () => {
      const { user, onChange } = setup()

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown} ')

      expect(onChange).toHaveBeenCalledExactlyOnceWith('ADEL')
    })

    it('stops at the ends of the list rather than wrapping', async () => {
      const { user, trigger } = setup()

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowUp}{ArrowUp}')
      expect(activeOption(trigger)).toHaveTextContent('All teams')

      await user.keyboard('{End}{ArrowDown}')
      expect(activeOption(trigger)).toHaveTextContent('Sydney Swans')
    })

    it('jumps to the first and last option with Home and End', async () => {
      const { user, trigger } = setup('CARL')

      await user.tab()
      await user.keyboard('{Enter}{End}')
      expect(activeOption(trigger)).toHaveTextContent('Sydney Swans')

      await user.keyboard('{Home}')
      expect(activeOption(trigger)).toHaveTextContent('All teams')
    })

    it('dismisses with Escape, leaving the value unchanged and focus in place', async () => {
      const { user, onChange, trigger } = setup('CARL')

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{Escape}')

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(onChange).not.toHaveBeenCalled()
      expect(trigger).toHaveAccessibleName('Team Carlton')
      expect(trigger).toHaveFocus()
    })

    it('commits the highlighted option on Tab and lets focus move on', async () => {
      const { user, onChange } = setup()

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      await user.tab()

      expect(onChange).toHaveBeenCalledExactlyOnceWith('BL')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    })

    it('never moves DOM focus into the list', async () => {
      const { user, trigger } = setup()

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')

      expect(trigger).toHaveFocus()
      expect(activeOption(trigger)).toHaveAttribute('role', 'option')
    })
  })

  describe('type-ahead', () => {
    it('opens and jumps to the first option starting with the typed letter', async () => {
      const { user, trigger } = setup()

      await user.tab()
      await user.keyboard('b')

      expect(screen.getByRole('listbox')).toBeInTheDocument()
      expect(activeOption(trigger)).toHaveTextContent('Brisbane Lions')
    })

    it('narrows as more letters are typed', async () => {
      const { user, trigger } = setup()

      await user.tab()
      await user.keyboard('co')

      expect(activeOption(trigger)).toHaveTextContent('Collingwood')
    })

    it('cycles through matches when the same letter is repeated', async () => {
      const { user, trigger } = setup()

      await user.tab()
      await user.keyboard('s')
      expect(activeOption(trigger)).toHaveTextContent('St Kilda')

      await user.keyboard('s')
      expect(activeOption(trigger)).toHaveTextContent('Sydney Swans')

      await user.keyboard('s')
      expect(activeOption(trigger)).toHaveTextContent('St Kilda')
    })

    it('treats a space as part of the search while typing', async () => {
      const { user, onChange, trigger } = setup()

      await user.tab()
      await user.keyboard('st k')

      expect(activeOption(trigger)).toHaveTextContent('St Kilda')
      expect(onChange).not.toHaveBeenCalled()
    })
  })
})
