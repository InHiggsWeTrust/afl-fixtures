import { useState } from 'react'
import { getTeamLogoUrl } from '../../api/fixture'
import { cn } from '../../utils/cn'

type LogoSize = 'sm' | 'md' | 'lg'

const SIZES: Record<LogoSize, { px: number; box: string; text: string }> = {
  sm: { px: 24, box: 'size-6', text: 'text-[8px]' },
  md: { px: 40, box: 'size-10', text: 'text-[10px]' },
  lg: { px: 48, box: 'size-12', text: 'text-xs' },
}

interface TeamLogoProps {
  /** Squad code, e.g. `ADEL`. Resolves the logo and doubles as the fallback text. */
  code: string
  name: string
  size?: LogoSize
  /**
   * Set when the team name is already rendered alongside the logo, so
   * assistive tech does not announce the team twice.
   */
  decorative?: boolean
  className?: string
}

/**
 * Team logo with a built-in fallback: if the image is missing or fails to
 * load, a badge showing the squad code takes its place at the same size, so
 * a broken asset never shifts the layout or leaves a blank gap.
 */
export function TeamLogo({ code, name, size = 'md', decorative = false, className }: TeamLogoProps) {
  const src = getTeamLogoUrl(code)
  // Remember *which* URL failed rather than a boolean, so the fallback resets
  // by itself if this instance is later given a different team.
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  const { px, box, text } = SIZES[size]
  const label = `${name} logo`

  if (!src || failedSrc === src) {
    return (
      <span
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : label}
        aria-hidden={decorative ? true : undefined}
        className={cn(
          'grid shrink-0 place-items-center rounded-full bg-afl-navy font-bold tracking-tight text-white select-none',
          box,
          text,
          className,
        )}
      >
        {code}
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={decorative ? '' : label}
      width={px}
      height={px}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailedSrc(src)}
      className={cn('shrink-0 object-contain', box, className)}
    />
  )
}
