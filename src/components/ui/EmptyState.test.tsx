import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  it('renders a title and description as a polite status by default', () => {
    render(<EmptyState title="No matches found" description="Try another filter." />)

    const region = screen.getByRole('status')
    expect(region).toContainElement(screen.getByRole('heading', { name: 'No matches found' }))
    expect(region).toHaveTextContent('Try another filter.')
  })

  it('renders the action it is given', () => {
    render(<EmptyState title="No matches found" action={<button type="button">Reset filters</button>} />)

    expect(screen.getByRole('button', { name: 'Reset filters' })).toBeInTheDocument()
  })

  it('renders nothing extra when optional parts are omitted', () => {
    render(<EmptyState title="No matches found" />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/^No matches found$/)
  })

  it('can be announced assertively for failures', () => {
    render(<EmptyState role="alert" tone="danger" title="We couldn’t load the fixture" />)

    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t load the fixture')
  })

  it('hides its icon from assistive tech', () => {
    render(<EmptyState title="No matches found" icon={<svg data-testid="icon" />} />)

    expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true')
  })
})
