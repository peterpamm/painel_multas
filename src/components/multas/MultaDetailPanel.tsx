import { useEffect, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useTratativas } from '@/hooks/useTratativas'
import { useAuth } from '@/context/AuthContext'
import { TratativaForm } from '@/components/tratativa/TratativaForm'
import { TratativaHistory } from '@/components/tratativa/TratativaHistory'
import { TransferUnidadeForm } from '@/components/multas/TransferUnidadeForm'
import { StatusBadge } from '@/components/multas/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Multa } from '@/types'

interface MultaDetailPanelProps {
  ait: string
  onClose: () => void
  onUpdated?: () => void
}

export function MultaDetailPanel({ ait, onClose, onUpdated }: MultaDetailPanelProps) {
  const { role } = useAuth()
  const [multa, setMulta] = useState<Multa | null>(null)
  const [loadingMulta, setLoadingMulta] = useState(true)
  const [coberturaAmbev, setCoberturaAmbev] = useState<string | null | 'nao_cobre'>('nao_cobre')

  const { data: tratativas, loading: loadingTrat, refetch } = useTratativas(ait)

  async function fetchMulta() {
    setLoadingMulta(true)
    const { data } = await supabase.from('multas').select('*').eq('ait', ait).single()
    const m = data as Multa
    setMulta(m)
    setLoadingMulta(false)

    const codigo = m?.descricao?.match(/^(\d+)/)?.[1]
    if (codigo) {
      // Regra específica da unidade tem prioridade sobre a global
      if (m.unidade) {
        const { data: regraUnidade } = await supabase
          .from('regras_ambev_unidade')
          .select('validacao')
          .eq('codigo', codigo)
          .eq('unidade', m.unidade)
          .maybeSingle()
        if (regraUnidade) {
          setCoberturaAmbev(regraUnidade.validacao)
          return
        }
      }
      const { data: cod } = await supabase
        .from('codigos_ambev')
        .select('validacao')
        .eq('codigo', codigo)
        .maybeSingle()
      setCoberturaAmbev(cod ? cod.validacao : 'nao_cobre')
    } else {
      setCoberturaAmbev('nao_cobre')
    }
  }

  useEffect(() => { fetchMulta() }, [ait])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function handleSuccess() {
    fetchMulta()
    refetch()
    onUpdated?.()
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-mono">
                {loadingMulta ? <Skeleton className="h-5 w-48" /> : ait}
              </CardTitle>
              {multa && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  multa.tipo === 'notificacao'
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-slate-100 text-slate-500'
                }`}>
                  {multa.tipo === 'notificacao' ? 'Notificação' : 'Multa'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {multa && <StatusBadge status={multa.status} />}
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loadingMulta
            ? <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
            : multa && (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div><dt className="text-muted-foreground">Placa</dt><dd className="font-mono font-medium">{multa.placa}</dd></div>
                <div>
                  <dt className="text-muted-foreground">Unidade</dt>
                  <dd className="flex items-center gap-2 flex-wrap">
                    <span>{multa.unidade ?? '—'}</span>
                    {multa.unidade_origem && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-purple-100 text-purple-700">
                        Transferida de {multa.unidade_origem}
                      </span>
                    )}
                  </dd>
                </div>
                <div><dt className="text-muted-foreground">Data da infração</dt><dd>{formatDate(multa.data_infracao)}</dd></div>
                <div><dt className="text-muted-foreground">Valor</dt><dd className="font-semibold">{formatCurrency(multa.valor)}</dd></div>
                <div><dt className="text-muted-foreground">Desconto SNE</dt><dd>{multa.desconto_sne ?? '—'}</dd></div>
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Descrição</dt>
                  <dd className="flex items-center gap-2 flex-wrap">
                    <span>{multa.descricao ?? '—'}</span>
                    {coberturaAmbev === 'OK' && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-100 text-green-700">
                        Ambev paga
                      </span>
                    )}
                    {coberturaAmbev !== 'nao_cobre' && coberturaAmbev !== 'OK' && coberturaAmbev !== null && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-yellow-100 text-yellow-700">
                        Ambev paga — c/ validação
                      </span>
                    )}
                    {coberturaAmbev === 'nao_cobre' && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-700">
                        Ambev não paga
                      </span>
                    )}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Multa originária</dt>
                  <dd className={`font-mono text-sm ${multa.originaria ? 'text-amber-700 font-medium' : 'text-muted-foreground'}`}>
                    {multa.originaria ?? '—'}
                  </dd>
                </div>
                {multa.motorista_sugerido && (
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Motorista (checklist)</dt>
                    <dd className="text-blue-700 font-medium">{multa.motorista_sugerido}</dd>
                  </div>
                )}
                <div className="col-span-2"><dt className="text-muted-foreground">Local</dt><dd>{multa.local_infracao ?? '—'}</dd></div>
                <div><dt className="text-muted-foreground">Município</dt><dd>{multa.municipio}{multa.uf ? ` / ${multa.uf}` : ''}</dd></div>
                <div className="flex gap-4">
                  {multa.url_boleto && (
                    <div>
                      <dt className="text-muted-foreground">Boleto</dt>
                      <dd>
                        <a href={multa.url_boleto} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline text-xs">
                          Abrir <ExternalLink className="h-3 w-3" />
                        </a>
                      </dd>
                    </div>
                  )}
                  {multa.url_np && (
                    <div>
                      <dt className="text-muted-foreground">Notificação</dt>
                      <dd>
                        <a href={multa.url_np} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline text-xs">
                          Abrir <ExternalLink className="h-3 w-3" />
                        </a>
                      </dd>
                    </div>
                  )}
                </div>
              </dl>
            )
          }
        </CardContent>
      </Card>

      {multa && (
        <Card>
          <CardHeader><CardTitle className="text-base">Registrar tratativa</CardTitle></CardHeader>
          <CardContent>
            <TratativaForm
              multaAit={multa.ait}
              currentStatus={multa.status}
              onSuccess={handleSuccess}
              motoristaSugerido={multa.motorista_sugerido}
            />
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="font-semibold">Histórico de tratativas</h2>
        <Separator />
        <TratativaHistory data={tratativas} loading={loadingTrat} />
      </div>

      {multa && role === 'admin' && (
        <Card>
          <CardHeader><CardTitle className="text-base">Transferir unidade</CardTitle></CardHeader>
          <CardContent>
            <TransferUnidadeForm
              ait={multa.ait}
              unidadeAtual={multa.unidade}
              onSuccess={handleSuccess}
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
