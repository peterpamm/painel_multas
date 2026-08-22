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
  const BATCH = 1000

  // Passo 1: competencia mais recente (1 linha — nunca bate limite)
  const { data: maxRow } = await supabase
    .from('historico_placas')
    .select('competencia')
    .order('competencia', { ascending: false })
    .limit(1)
    .single()

  if (!maxRow) return { rows: [], periodoAtual: '' }
  const latestComp = maxRow.competencia as string

  // Passo 2: placas ativas no período atual (paginado, frota pode ter >1000)
  const ativasRaw: { placa: string }[] = []
  for (let from = 0; ; from += BATCH) {
    const { data } = await supabase
      .from('historico_placas')
      .select('placa')
      .eq('competencia', latestComp)
      .range(from, from + BATCH - 1)
    if (!data || data.length === 0) break
    ativasRaw.push(...(data as { placa: string }[]))
    if (data.length < BATCH) break
  }
  const ativasSet = new Set(ativasRaw.map(r => r.placa))

  // Passo 3: histórico de períodos anteriores (paginado) para identificar quem saiu
  type HistRow = { placa: string; unidade: string; competencia: string }
  const hist: HistRow[] = []
  for (let from = 0; ; from += BATCH) {
    const { data } = await supabase
      .from('historico_placas')
      .select('placa, unidade, competencia')
      .neq('competencia', latestComp)
      .range(from, from + BATCH - 1)
    if (!data || data.length === 0) break
    hist.push(...(data as HistRow[]))
    if (data.length < BATCH) break
  }

  if (hist.length === 0) return { rows: [], periodoAtual: latestComp }

  // Última unidade/período conhecidos de cada placa (excluindo período atual)
  const porPlaca = new Map<string, { unidade: string; competencia: string }>()
  for (const r of hist) {
    const prev = porPlaca.get(r.placa)
    if (!prev || r.competencia > prev.competencia) {
      porPlaca.set(r.placa, { unidade: r.unidade, competencia: r.competencia })
    }
  }

  // Inativas = tinham histórico mas não estão no período mais recente
  const inativas = [...porPlaca.entries()].filter(([placa]) => !ativasSet.has(placa))
  if (inativas.length === 0) return { rows: [], periodoAtual: latestComp }

  // Passo 4: multas pendentes das placas inativas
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
    .filter(r => r.multasPendentes > 0)   // só exibe quem tem o que arquivar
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
