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
