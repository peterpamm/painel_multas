import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Tratativa } from '@/types'

export function useTratativas(multaAit: string | undefined) {
  const [data, setData] = useState<Tratativa[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!multaAit) return
    setLoading(true)
    const { data: rows } = await supabase
      .from('tratativas')
      .select('*')
      .eq('multa_ait', multaAit)
      .order('created_at', { ascending: false })
    setData((rows as Tratativa[]) ?? [])
    setLoading(false)
  }, [multaAit])

  useEffect(() => { fetch() }, [fetch])

  return { data, loading, refetch: fetch }
}

export async function createTratativa(
  multaAit: string,
  statusAnterior: string,
  statusNovo: string,
  observacao: string,
  usuarioId: string,
  usuarioEmail: string,
  mesOc?: string,
  colaborador?: string,
): Promise<{ error: string | null }> {
  const { error: errT } = await supabase.from('tratativas').insert({
    multa_ait: multaAit,
    status_anterior: statusAnterior,
    status_novo: statusNovo,
    observacao: observacao || null,
    usuario_id: usuarioId,
    usuario_email: usuarioEmail,
    mes_oc: mesOc || null,
    colaborador: colaborador || null,
  })
  if (errT) return { error: errT.message }

  const { error: errM } = await supabase
    .from('multas')
    .update({ status: statusNovo })
    .eq('ait', multaAit)
  if (errM) return { error: errM.message }

  return { error: null }
}

const BULK_CHUNK = 500

export async function createTratativasBulk(
  aits: string[],
  statusNovo: string,
  observacao: string,
  usuarioId: string,
  usuarioEmail: string,
  mesOc?: string,
  colaborador?: string,
): Promise<{ error: string | null }> {
  // status_anterior precisa refletir o status de CADA multa antes da mudança, não um valor fixo
  const statusMap = new Map<string, string>()
  for (let i = 0; i < aits.length; i += BULK_CHUNK) {
    const chunk = aits.slice(i, i + BULK_CHUNK)
    const { data, error } = await supabase.from('multas').select('ait, status').in('ait', chunk)
    if (error) return { error: error.message }
    for (const row of data ?? []) statusMap.set(row.ait, row.status)
  }

  const tratativasRows = aits.map(ait => ({
    multa_ait: ait,
    status_anterior: statusMap.get(ait) ?? 'pendente',
    status_novo: statusNovo,
    observacao: observacao || null,
    usuario_id: usuarioId,
    usuario_email: usuarioEmail,
    mes_oc: mesOc || null,
    colaborador: colaborador || null,
  }))

  for (let i = 0; i < tratativasRows.length; i += BULK_CHUNK) {
    const { error } = await supabase.from('tratativas').insert(tratativasRows.slice(i, i + BULK_CHUNK))
    if (error) return { error: error.message }
  }

  for (let i = 0; i < aits.length; i += BULK_CHUNK) {
    const chunk = aits.slice(i, i + BULK_CHUNK)
    const { error } = await supabase.from('multas').update({ status: statusNovo }).in('ait', chunk)
    if (error) return { error: error.message }
  }

  return { error: null }
}

export async function transferirMulta(
  ait: string,
  novaUnidade: string,
  observacao: string,
  usuarioId: string,
  usuarioEmail: string,
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('transferir_multa', {
    p_ait: ait,
    p_nova_unidade: novaUnidade,
    p_observacao: observacao || null,
    p_usuario_id: usuarioId,
    p_usuario_email: usuarioEmail,
  })
  return { error: error?.message ?? null }
}
