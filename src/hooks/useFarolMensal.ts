import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export interface FarolMensalRow {
  unidade: string
  competencia: string
  qtd: number
}

export function useFarolMensal(cobertura?: string, unidade?: string) {
  const [data, setData] = useState<FarolMensalRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    supabase
      .rpc('get_farol_mensal', { p_cobertura: cobertura || null, p_unidade: unidade || null })
      .then(({ data: rows }) => {
        setData((rows as FarolMensalRow[]) ?? [])
        setLoading(false)
      })
  }, [cobertura, unidade])

  return { data, loading }
}
