import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type { Multa, MultasFilter } from '@/types'
import { PAGE_SIZE } from '@/lib/constants'

export function useMultas(filters: MultasFilter, page: number) {
  const [data, setData] = useState<Multa[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    setError(null)

    let aitFilter: string[] | null = null

    // Filters via tratativas (cross-table)
    if (filters.mes_oc || filters.colaborador) {
      let tq = supabase.from('tratativas').select('multa_ait')
      if (filters.mes_oc)      tq = tq.eq('mes_oc', filters.mes_oc)
      if (filters.colaborador) tq = tq.ilike('colaborador', `%${filters.colaborador}%`)
      const { data: trats } = await tq
      const aits = [...new Set((trats ?? []).map(t => t.multa_ait as string))]
      aitFilter = aits.length > 0 ? aits : ['__no_match__']
    }

    // Filter via cobertura Ambev
    if (filters.cobertura_ambev) {
      const { data: cobAits } = await supabase.rpc('get_aits_por_cobertura', { p_tipo: filters.cobertura_ambev })
      const aits = (cobAits ?? []).map((r: { ait: string }) => r.ait)
      if (aitFilter) {
        const existing = new Set(aitFilter)
        aitFilter = aits.filter((a: string) => existing.has(a))
      } else {
        aitFilter = aits.length > 0 ? aits : ['__no_match__']
      }
    }

    let q = supabase
      .from('multas')
      .select('*', { count: 'exact' })
      .order('data_infracao', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)

    if (filters.status)   q = q.eq('status', filters.status)
    if (filters.unidade)  q = q.ilike('unidade', `%${filters.unidade}%`)
    if (filters.placa)    q = q.ilike('placa', `%${filters.placa}%`)
    if (filters.ait)      q = q.ilike('ait', `%${filters.ait}%`)
    if (filters.dateFrom) q = q.gte('data_infracao', filters.dateFrom)
    if (filters.dateTo)   q = q.lte('data_infracao', filters.dateTo)
    if (aitFilter)        q = q.in('ait', aitFilter)

    const { data: rows, count, error: err } = await q

    if (err) {
      setError(err.message)
    } else {
      setData((rows as Multa[]) ?? [])
      setTotal(count ?? 0)
    }
    setLoading(false)
  }, [filters, page])

  useEffect(() => { fetch() }, [fetch])

  return { data, total, loading, error, refetch: fetch }
}
