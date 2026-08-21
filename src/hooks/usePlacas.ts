import { useState, useEffect, useCallback } from 'react'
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

export interface PlacaSaidaRow {
  placa: string
  ultimaUnidade: string
  ultimaCompetencia: string
  multasPendentes: number
  aits: string[]
}

async function fetchSaidas(): Promise<{ rows: PlacaSaidaRow[]; periodoAtual: string }> {
  const { data: hist } = await supabase
    .from('historico_placas')
    .select('placa, unidade, competencia')

  if (!hist || hist.length === 0) return { rows: [], periodoAtual: '' }

  const latestComp = hist.reduce((max, r) => (r.competencia > max ? r.competencia : max), '')
  const ativasSet = new Set(hist.filter(r => r.competencia === latestComp).map(r => r.placa))

  const porPlaca = new Map<string, { unidade: string; competencia: string }>()
  for (const r of hist) {
    const prev = porPlaca.get(r.placa)
    if (!prev || r.competencia > prev.competencia) {
      porPlaca.set(r.placa, { unidade: r.unidade, competencia: r.competencia })
    }
  }

  const inativas = [...porPlaca.entries()].filter(([placa]) => !ativasSet.has(placa))
  if (inativas.length === 0) return { rows: [], periodoAtual: latestComp }

  const placasInativas = inativas.map(([p]) => p)
  const { data: multas } = await supabase
    .from('multas')
    .select('placa, ait')
    .in('placa', placasInativas)
    .neq('status', 'arquivada')

  const multasPorPlaca = new Map<string, string[]>()
  for (const m of multas ?? []) {
    const list = multasPorPlaca.get(m.placa) ?? []
    list.push(m.ait)
    multasPorPlaca.set(m.placa, list)
  }

  const rows: PlacaSaidaRow[] = inativas
    .map(([placa, { unidade, competencia }]) => ({
      placa,
      ultimaUnidade: unidade,
      ultimaCompetencia: competencia,
      multasPendentes: (multasPorPlaca.get(placa) ?? []).length,
      aits: multasPorPlaca.get(placa) ?? [],
    }))
    .sort((a, b) => b.multasPendentes - a.multasPendentes || a.placa.localeCompare(b.placa))

  return { rows, periodoAtual: latestComp }
}

export function usePlacasSaidas(enabled: boolean) {
  const [data, setData] = useState<PlacaSaidaRow[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [periodoAtual, setPeriodoAtual] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!enabled) return
    setLoading(true)
    fetchSaidas().then(({ rows, periodoAtual: p }) => {
      setData(rows)
      setPeriodoAtual(p)
      setLoading(false)
    })
  }, [enabled, tick])

  const refetch = useCallback(() => setTick(t => t + 1), [])
  return { data, loading, periodoAtual, refetch }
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
