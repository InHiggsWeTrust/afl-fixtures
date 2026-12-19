import { cn } from '../../utils/cn'

interface SkeletonProps {
  /** Sizing and spacing, e.g. `h-4 w-32`. */
  className?: string
  shape?: 'block' | 'pill'
  /** `inverse` is for dark surfaces such as the header. */
  tone?: 'default' | 'inverse'
}

/**
 * Decorative placeholder block. It is hidden from assistive tech; the
 * surrounding region is responsible for announcing the loading state.
 */
export function Skeleton({ className, shape = 'block', tone = 'default' }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'block animate-pulse motion-reduce:animate-none',
        shape === 'pill' ? 'rounded-full' : 'rounded-md',
        tone === 'inverse' ? 'bg-white/15' : 'bg-hairline',
        className,
      )}
    />
  )
}
