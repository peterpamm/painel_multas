import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { DashboardStats } from '@/types'

export function useDashboard(unidade?: string) {
  const [data, setData] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetch() {
      setLoading(true)
      const { data: result, error: err } = await supabase.rpc('dashboard_stats', {
        p_unidade: unidade || null,
      })
      if (err) {
        setError(err.message)
      } else {
        setData(result as DashboardStats)
      }
      setLoading(false)
    }
    fetch()
  }, [unidade])

  return { data, loading, error }
}
