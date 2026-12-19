import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Header } from './Header'

describe('Header', () => {
  it('shows the competition name and season', () => {
    render(<Header competitionName="AFL Premiership Season 2019" seasonId={2019} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'AFL Premiership Season 2019' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Season 2019/, { selector: 'p' })).toBeInTheDocument()
  })

  it('shows the season totals as labelled values', () => {
    render(
      <Header
        competitionName="AFL Premiership Season 2019"
        stats={[
          { label: 'Matches', value: 207 },
          { label: 'Rounds', value: 27 },
        ]}
      />,
    )

    expect(screen.getByText('Matches').tagName).toBe('DT')
    expect(screen.getByText('207').tagName).toBe('DD')
    expect(screen.getByText('27')).toBeInTheDocument()
  })

  it('keeps a page heading while the fixture is loading', () => {
    render(<Header isLoading />)

    expect(screen.getByRole('heading', { level: 1, name: 'Loading fixtures' })).toBeInTheDocument()
  })

  it('falls back to a generic title when there is no data', () => {
    render(<Header />)

    expect(screen.getByRole('heading', { level: 1, name: 'AFL Fixtures' })).toBeInTheDocument()
    expect(screen.queryByRole('term')).not.toBeInTheDocument()
  })
})
