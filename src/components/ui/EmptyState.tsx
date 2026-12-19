import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface EmptyStateProps {
  title: string
  description?: ReactNode
  icon?: ReactNode
  /** Usually a single button offering a way out (reset, retry). */
  action?: ReactNode
  /**
   * `status` is announced politely; use `alert` for failures that need
   * immediate attention.
   */
  role?: 'status' | 'alert'
  tone?: 'neutral' | 'danger'
  className?: string
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  role = 'status',
  tone = 'neutral',
  className,
}: EmptyStateProps) {
  return (
    <div
      role={role}
      className={cn(
        'flex flex-col items-center rounded-xl border border-dashed border-hairline bg-card px-6 py-10 text-center',
        className,
      )}
    >
      {icon && (
        <span
          aria-hidden="true"
          className={cn(
            'mb-4 grid size-12 place-items-center rounded-full',
            tone === 'danger' ? 'bg-afl-red-tint text-afl-red' : 'bg-afl-blue-tint text-afl-blue',
          )}
        >
          {icon}
        </span>
      )}
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {description && <p className="mt-1 max-w-sm text-sm text-pretty text-ink-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
