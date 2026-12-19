import { useCallback } from 'react'
import { NO_FILTERS } from '../utils/filterFixture'
import { buildSearch } from './useFixtureFilters'
import { useSearch, writeSearch } from './useSearch'

export function useFixtureMode() {
  const search = useSearch()
  const isDemo = new URLSearchParams(search).get('demo') === '1'

  const setDemo = useCallback((enabled: boolean) => {
    const params = new URLSearchParams(buildSearch(window.location.search, NO_FILTERS))
    params.delete('demo')
    if (enabled) params.set('demo', '1')
    const query = params.toString()
    writeSearch(query ? `?${query}` : '')
  }, [])

  return { isDemo, setDemo }
}
