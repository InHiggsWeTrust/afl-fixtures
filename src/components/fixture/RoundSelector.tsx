import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { RoundSummary } from '../../types/fixture'
import { cn } from '../../utils/cn'
import { Skeleton } from '../ui/Skeleton'

interface RoundSelectorProps {
  rounds: readonly RoundSummary[]
  /** Selected round code, or `null` for all rounds. */
  value: string | null
  onChange: (code: string | null) => void
  isLoading?: boolean
}

const ALL_ROUNDS_LABEL = 'All Rounds'

interface PillProps {
  label: string
  /** Full name for assistive tech when the visible label is abbreviated. */
  accessibleName?: string
  checked: boolean
  isFinals?: boolean
  onSelect: () => void
}

function Pill({ label, accessibleName, checked, isFinals = false, onSelect }: PillProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={accessibleName}
      // Roving tabindex: the group is a single tab stop; arrows move within it.
      tabIndex={checked ? 0 : -1}
      onClick={onSelect}
      className={cn(
        'h-10 min-w-11 shrink-0 cursor-pointer rounded-full px-3.5 text-sm font-semibold whitespace-nowrap tabular-nums transition-colors motion-reduce:transition-none',
        checked && (isFinals ? 'bg-afl-red text-white shadow-card' : 'bg-afl-blue text-white shadow-card'),
        !checked && (isFinals ? 'text-afl-red hover:bg-afl-red-tint hover:text-afl-navy' : 'text-ink hover:bg-afl-blue-tint'),
      )}
    >
      {label}
    </button>
  )
}

interface ScrollButtonProps {
  direction: 'left' | 'right'
  disabled: boolean
  onClick: () => void
}

/** Pointer-only affordance; keyboard users reach every round with the arrow keys. */
function ScrollButton({ direction, disabled, onClick }: ScrollButtonProps) {
  const Icon = direction === 'left' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Scroll rounds ${direction}`}
      disabled={disabled}
      onClick={onClick}
      className="hidden size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-afl-blue-tint hover:text-afl-blue disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink-muted md:grid"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  )
}

/**
 * Sticky, horizontally scrollable round picker.
 *
 * Semantically a radio group: exactly one option ("All Rounds" or a round)
 * is selected at a time. ←/→ (and ↑/↓), Home and End move the selection, as
 * they would for native radio buttons.
 */
export function RoundSelector({ rounds, value, onChange, isLoading = false }: RoundSelectorProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState({ left: false, right: false })

  const codes: (string | null)[] = [null, ...rounds.map((round) => round.code)]
  const firstFinalsIndex = rounds.findIndex((round) => round.isFinals)

  // Bring the selected pill into view, e.g. when deep-linking to ?round=R20.
  useEffect(() => {
    const scroller = scrollerRef.current
    const selected = scroller?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!scroller || !selected) return
    const left = selected.offsetLeft - (scroller.clientWidth - selected.offsetWidth) / 2
    // Optional call: jsdom does not implement Element.scrollTo.
    scroller.scrollTo?.({ left: Math.max(0, left) })
  }, [value, rounds.length])

  // Track whether there is more to scroll in either direction.
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const measure = () => {
      const { scrollLeft, scrollWidth, clientWidth } = scroller
      const next = { left: scrollLeft > 1, right: scrollLeft + clientWidth < scrollWidth - 1 }
      setOverflow((prev) => (prev.left === next.left && prev.right === next.right ? prev : next))
    }

    scroller.addEventListener('scroll', measure, { passive: true })
    // Fires once on observe, which also takes the initial measurement.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(scroller)

    return () => {
      scroller.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, [rounds.length])

  const scrollByPage = (direction: -1 | 1) => {
    const scroller = scrollerRef.current
    scroller?.scrollBy?.({ left: direction * scroller.clientWidth * 0.8 })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = Math.max(0, codes.indexOf(value))
    let next: number

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = (current + 1) % codes.length
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (current - 1 + codes.length) % codes.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = codes.length - 1
        break
      default:
        return
    }

    event.preventDefault()
    // Focus follows selection, as with native radios.
    scrollerRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
    onChange(codes[next] ?? null)
  }

  return (
    <div className="sticky top-0 z-30 h-round-bar border-b border-hairline bg-card/95 shadow-card backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-5xl items-center md:px-2">
        <ScrollButton direction="left" disabled={!overflow.left} onClick={() => scrollByPage(-1)} />

        <div
          ref={scrollerRef}
          role="radiogroup"
          aria-label="Filter by round"
          aria-busy={isLoading}
          onKeyDown={handleKeyDown}
          className="scrollbar-none relative flex h-full min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain px-4 motion-safe:scroll-smooth md:px-2"
        >
          <Pill label={ALL_ROUNDS_LABEL} checked={value === null} onSelect={() => onChange(null)} />

          {isLoading &&
            Array.from({ length: 10 }, (_, index) => (
              <Skeleton key={index} shape="pill" className="h-8 w-11 shrink-0" />
            ))}

          {rounds.map((round, index) => (
            <Fragment key={round.code}>
              {index === firstFinalsIndex && index > 0 && (
                <span aria-hidden="true" className="mx-1.5 h-6 w-px shrink-0 bg-hairline" />
              )}
              <Pill
                label={round.shortName}
                accessibleName={round.name}
                checked={value === round.code}
                isFinals={round.isFinals}
                onSelect={() => onChange(round.code)}
              />
            </Fragment>
          ))}
        </div>

        <ScrollButton direction="right" disabled={!overflow.right} onClick={() => scrollByPage(1)} />
      </div>
    </div>
  )
}
