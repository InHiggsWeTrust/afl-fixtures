import { Check, ChevronDown } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { cn } from '../../utils/cn'

export interface SelectOption {
  value: string
  label: string
  icon?: ReactNode
}

interface SelectProps {
  /** Visible label; also the accessible name of the control. */
  label: string
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  /** Leading icon shown in the trigger when the selected option has none. */
  icon?: ReactNode
  /** Draws the trigger in its "filter applied" style. */
  highlighted?: boolean
  /** Which edge of the trigger the popup lines up with. */
  align?: 'start' | 'end'
  className?: string
}

const TYPEAHEAD_RESET_MS = 500
const PAGE_SIZE = 8

function isPrintableKey(event: KeyboardEvent): boolean {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
}

/**
 * A select built on the WAI-ARIA "select-only combobox" pattern.
 *
 * DOM focus never leaves the trigger: the highlighted option is exposed via
 * `aria-activedescendant`, which keeps screen-reader and keyboard behaviour
 * aligned with a native `<select>`.
 *
 * Keyboard: ↑/↓, Home/End, PageUp/PageDown, Enter/Space to choose, Esc to
 * dismiss, Tab to choose and move on, and type-ahead by label.
 */
export function Select({
  label,
  value,
  options,
  onChange,
  icon,
  highlighted = false,
  align = 'start',
  className,
}: SelectProps) {
  const id = useId()
  const labelId = `${id}-label`
  const valueId = `${id}-value`
  const listboxId = `${id}-listbox`
  const optionId = (index: number) => `${id}-option-${index}`

  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const typeahead = useRef<{ buffer: string; timer: ReturnType<typeof setTimeout> | undefined }>({
    buffer: '',
    timer: undefined,
  })

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const lastIndex = options.length - 1
  // An unknown value falls back to the first option (conventionally "All").
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const selected = options[selectedIndex]

  const clamp = (index: number) => Math.min(Math.max(index, 0), Math.max(lastIndex, 0))

  const openAt = (index: number) => {
    setActiveIndex(clamp(index))
    setOpen(true)
  }

  const close = () => setOpen(false)

  const commit = (index: number) => {
    const option = options[index]
    if (option && option.value !== value) onChange(option.value)
    close()
  }

  // Safari does not focus a button on click, so blur alone cannot be relied
  // on to detect an outside press.
  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    // Optional call: jsdom does not implement scrollIntoView.
    document.getElementById(`${id}-option-${activeIndex}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, activeIndex, id])

  useEffect(() => {
    const state = typeahead.current
    return () => clearTimeout(state.timer)
  }, [])

  /** Index of the next option matching what has been typed, if any. */
  const findTypeaheadMatch = (character: string): number | null => {
    const state = typeahead.current
    clearTimeout(state.timer)
    state.buffer += character.toLowerCase()
    state.timer = setTimeout(() => {
      state.buffer = ''
    }, TYPEAHEAD_RESET_MS)

    const query = state.buffer
    // Pressing one letter repeatedly cycles through options starting with it.
    const isCycling = query.length > 1 && [...query].every((char) => char === query[0])
    const term = isCycling ? query.charAt(0) : query
    const current = open ? activeIndex : selectedIndex
    const start = isCycling || query.length === 1 ? current + 1 : current

    for (let offset = 0; offset < options.length; offset += 1) {
      const index = (start + offset) % options.length
      if (options[index]?.label.toLowerCase().startsWith(term)) return index
    }
    return null
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const isTyping = typeahead.current.buffer !== ''
    const isTypeaheadKey = isPrintableKey(event) && (event.key !== ' ' || isTyping)

    if (isTypeaheadKey) {
      event.preventDefault()
      const match = findTypeaheadMatch(event.key)
      if (match !== null) openAt(match)
      else if (!open) openAt(selectedIndex)
      return
    }

    if (!open) {
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp':
        case 'Enter':
        case ' ':
          event.preventDefault()
          openAt(selectedIndex)
          break
        case 'Home':
          event.preventDefault()
          openAt(0)
          break
        case 'End':
          event.preventDefault()
          openAt(lastIndex)
          break
      }
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActiveIndex((index) => clamp(index + 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        if (event.altKey) commit(activeIndex)
        else setActiveIndex((index) => clamp(index - 1))
        break
      case 'Home':
        event.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        event.preventDefault()
        setActiveIndex(clamp(lastIndex))
        break
      case 'PageDown':
        event.preventDefault()
        setActiveIndex((index) => clamp(index + PAGE_SIZE))
        break
      case 'PageUp':
        event.preventDefault()
        setActiveIndex((index) => clamp(index - PAGE_SIZE))
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        commit(activeIndex)
        break
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        close()
        break
      case 'Tab':
        // Not prevented: the choice is committed and focus moves on naturally.
        commit(activeIndex)
        break
    }
  }

  const handleBlur = (event: FocusEvent<HTMLButtonElement>) => {
    if (!rootRef.current?.contains(event.relatedTarget)) close()
  }

  const leadingIcon = selected?.icon ?? icon

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <span
        id={labelId}
        className="mb-1 block text-[11px] font-semibold tracking-wider text-ink-muted uppercase"
      >
        {label}
      </span>

      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-activedescendant={open ? optionId(activeIndex) : undefined}
        onClick={() => {
          triggerRef.current?.focus()
          if (open) close()
          else openAt(selectedIndex)
        }}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        className={cn(
          'flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg border bg-card pr-2.5 pl-3 text-left text-sm shadow-card transition-colors motion-reduce:transition-none',
          highlighted
            ? 'border-afl-blue font-semibold text-afl-navy'
            : 'border-hairline text-ink hover:border-afl-blue/60',
          open && 'border-afl-blue',
        )}
      >
        {leadingIcon && (
          <span aria-hidden="true" className="flex shrink-0 items-center text-ink-muted">
            {leadingIcon}
          </span>
        )}
        <span id={valueId} className="min-w-0 flex-1 truncate">
          {selected?.label}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-ink-muted transition-transform motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          tabIndex={-1}
          // Keep DOM focus on the trigger when an option is pressed.
          onMouseDown={(event) => event.preventDefault()}
          className={cn(
            'absolute top-full z-40 mt-1 max-h-72 w-max max-w-[calc(100vw-2rem)] min-w-full overflow-y-auto overscroll-contain rounded-lg border border-hairline bg-card py-1 shadow-popover',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex
            const isActive = index === activeIndex
            return (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={isSelected}
                onClick={() => commit(index)}
                onPointerMove={() => {
                  if (!isActive) setActiveIndex(index)
                }}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-2 text-sm',
                  isActive ? 'bg-afl-blue-tint text-afl-navy' : 'text-ink',
                  isSelected && 'font-semibold',
                )}
              >
                {option.icon && (
                  <span aria-hidden="true" className="flex shrink-0 items-center">
                    {option.icon}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                <Check
                  aria-hidden="true"
                  className={cn('size-4 shrink-0 text-afl-blue', !isSelected && 'invisible')}
                />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
