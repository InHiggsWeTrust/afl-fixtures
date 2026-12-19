import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TeamLogo } from './TeamLogo'

describe('TeamLogo', () => {
  it('renders the team logo with descriptive alt text', () => {
    render(<TeamLogo code="ADEL" name="Adelaide Crows" />)

    const logo = screen.getByRole('img', { name: 'Adelaide Crows logo' })
    expect(logo.tagName).toBe('IMG')
    expect(logo).toHaveAttribute('src', 'https://logos.test/logos/ADEL.svg')
  })

  it('lazy-loads and reserves its space to avoid layout shift', () => {
    render(<TeamLogo code="ADEL" name="Adelaide Crows" />)

    const logo = screen.getByRole('img', { name: 'Adelaide Crows logo' })
    expect(logo).toHaveAttribute('loading', 'lazy')
    expect(logo).toHaveAttribute('width', '40')
    expect(logo).toHaveAttribute('height', '40')
  })

  it('falls back to a badge showing the squad code when the image fails', () => {
    render(<TeamLogo code="GWS" name="GWS GIANTS" />)

    fireEvent.error(screen.getByRole('img', { name: 'GWS GIANTS logo' }))

    const fallback = screen.getByRole('img', { name: 'GWS GIANTS logo' })
    expect(fallback.tagName).not.toBe('IMG')
    expect(fallback).toHaveTextContent('GWS')
    expect(document.querySelector('img')).not.toBeInTheDocument()
  })

  it('shows the fallback straight away when no logo bucket is configured', () => {
    vi.stubEnv('VITE_TEAM_LOGO_BASE_URL', '')

    render(<TeamLogo code="RICH" name="Richmond" />)

    expect(screen.getByRole('img', { name: 'Richmond logo' })).toHaveTextContent('RICH')
    expect(document.querySelector('img')).not.toBeInTheDocument()
  })

  it('recovers when it is given a different team after a failure', () => {
    const { rerender } = render(<TeamLogo code="GWS" name="GWS GIANTS" />)
    fireEvent.error(screen.getByRole('img', { name: 'GWS GIANTS logo' }))

    rerender(<TeamLogo code="RICH" name="Richmond" />)

    const logo = screen.getByRole('img', { name: 'Richmond logo' })
    expect(logo.tagName).toBe('IMG')
    expect(logo).toHaveAttribute('src', 'https://logos.test/logos/RICH.svg')
  })

  describe('decorative', () => {
    it('hides the image from assistive tech when the name is shown beside it', () => {
      render(<TeamLogo code="ADEL" name="Adelaide Crows" decorative />)

      expect(screen.queryByRole('img')).not.toBeInTheDocument()
      expect(document.querySelector('img')).toHaveAttribute('alt', '')
    })

    it('hides the fallback badge too', () => {
      render(<TeamLogo code="ADEL" name="Adelaide Crows" decorative />)

      fireEvent.error(document.querySelector('img')!)

      expect(screen.queryByRole('img')).not.toBeInTheDocument()
      expect(screen.getByText('ADEL')).toHaveAttribute('aria-hidden', 'true')
    })
  })
})
