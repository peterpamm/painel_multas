import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export interface FrotaRow {
  placa: string
  unidade: string
  competencia: string
}

export interface MovimentacaoRow {
  placa: string
  competencia: string
  unidade_nova: string
  unidade_anterior: string | null
  tipo: 'entrada' | 'transferencia'
}

export function useFrotaAtual(unidade?: string | null) {
  const [data, setData] = useState<FrotaRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    supabase
      .rpc('get_frota_atual', { p_unidade: unidade ?? null })
      .then(({ data: rows }) => {
        setData((rows as FrotaRow[]) ?? [])
        setLoading(false)
      })
  }, [unidade])

  return { data, loading }
}

export function useMovimentacoes(unidade?: string | null) {
  const [data, setData] = useState<MovimentacaoRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    supabase
      .rpc('get_movimentacoes', { p_unidade: unidade ?? null })
      .then(({ data: rows }) => {
        setData((rows as MovimentacaoRow[]) ?? [])
        setLoading(false)
      })
  }, [unidade])

  return { data, loading }
}
