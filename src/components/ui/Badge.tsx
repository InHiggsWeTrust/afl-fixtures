import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

type BadgeVariant = 'neutral' | 'brand' | 'highlight'

const VARIANTS: Record<BadgeVariant, string> = {
  neutral: 'border-hairline bg-surface text-ink-muted',
  brand: 'border-transparent bg-afl-blue-tint text-afl-blue',
  // White on AFL red is 4.9:1; red text on a tint would fall short of AA.
  highlight: 'border-transparent bg-afl-red text-white',
}

interface BadgeProps {
  variant?: BadgeVariant
  icon?: ReactNode
  className?: string
  children: ReactNode
}

export function Badge({ variant = 'neutral', icon, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-wide whitespace-nowrap uppercase',
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
