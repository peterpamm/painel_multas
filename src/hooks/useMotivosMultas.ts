import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export interface MotivoRow {
  codigo: string          // ex: "71850"
  descricao: string       // ex: "71850 - TRANSITAR EM VELOCIDADE..."
  count: number
  valor: number
  pct: number             // % sobre o total de multas
}

export function useMotivosMultas(unidade?: string, status?: string, dateFrom?: string, dateTo?: string) {
  const [data, setData] = useState<MotivoRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function run() {
      setLoading(true)

      // Busca paginada — só as colunas necessárias
      type Row = { descricao: string | null; valor: number }
      const all: Row[] = []
      const BATCH = 1000
      for (let from = 0; ; from += BATCH) {
        let q = supabase
          .from('multas')
          .select('descricao, valor')
          .neq('status', 'arquivada')
          .range(from, from + BATCH - 1)
        if (unidade)   q = q.eq('unidade', unidade)
        if (status)    q = q.eq('status', status)
        if (dateFrom)  q = q.gte('data_infracao', dateFrom)
        if (dateTo)    q = q.lte('data_infracao', dateTo)
        const { data: rows } = await q
        if (!rows || rows.length === 0) break
        all.push(...(rows as Row[]))
        if (rows.length < BATCH) break
      }

      if (all.length === 0) {
        setData([])
        setLoading(false)
        return
      }

      // Agrupa pelo código numérico do início da descrição
      const map = new Map<string, { descricao: string; count: number; valor: number }>()
      for (const r of all) {
        const desc = r.descricao?.trim() ?? 'Sem descrição'
        const codeMatch = desc.match(/^(\d+)/)
        const key = codeMatch ? codeMatch[1] : desc
        const prev = map.get(key)
        if (prev) {
          prev.count += 1
          prev.valor += r.valor ?? 0
        } else {
          map.set(key, { descricao: desc, count: 1, valor: r.valor ?? 0 })
        }
      }

      // Ordena por quantidade e pega top 15
      const total = all.length
      const rows: MotivoRow[] = [...map.entries()]
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 15)
        .map(([codigo, v]) => ({
          codigo,
          descricao: v.descricao,
          count: v.count,
          valor: v.valor,
          pct: total > 0 ? Math.round((v.count / total) * 100) : 0,
        }))

      setData(rows)
      setLoading(false)
    }

    run()
  }, [unidade, status, dateFrom, dateTo])

  return { data, loading }
}
