import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Header } from './Header'

describe('Header', () => {
  it('shows the competition name and season', () => {
    render(<Header competitionName="AFL Premiership Season 2019" seasonId={2019} isDemo={false} onToggleDemo={vi.fn()} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'AFL Premiership Season 2019' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Season 2019/, { selector: 'p' })).toBeInTheDocument()
  })

  it('offers the demo button instead of season totals', async () => {
    const onToggleDemo = vi.fn()
    render(<Header competitionName="AFL Premiership Season 2019" isDemo={false} onToggleDemo={onToggleDemo} />)

    await userEvent.click(screen.getByRole('button', { name: 'View Demo Fixtures' }))
    expect(onToggleDemo).toHaveBeenCalledOnce()
    expect(screen.queryByRole('term')).not.toBeInTheDocument()
  })

  it('labels demo fixtures and offers a return to real fixtures', () => {
    render(<Header isDemo onToggleDemo={vi.fn()} />)

    expect(screen.getByText(/Demo mode: fictional fixtures/)).toHaveTextContent('not an official AFL schedule')
    expect(screen.getByRole('button', { name: 'View Real Fixtures' })).toBeInTheDocument()
  })

  it('keeps a page heading while the fixture is loading', () => {
    render(<Header isLoading isDemo={false} onToggleDemo={vi.fn()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Loading fixtures' })).toBeInTheDocument()
  })

  it('falls back to a generic title when there is no data', () => {
    render(<Header isDemo={false} onToggleDemo={vi.fn()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'AFL Fixtures' })).toBeInTheDocument()
    expect(screen.queryByRole('term')).not.toBeInTheDocument()
  })
})
