import { useEffect, useState } from 'react'
import { ExternalLink, X, AlertTriangle, Check, Archive } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useTratativas, createTratativa } from '@/hooks/useTratativas'
import { useAuth } from '@/context/AuthContext'
import { useUnidades } from '@/hooks/useUnidades'
import { TratativaForm } from '@/components/tratativa/TratativaForm'
import { TratativaHistory } from '@/components/tratativa/TratativaHistory'
import { TransferUnidadeForm } from '@/components/multas/TransferUnidadeForm'
import { StatusBadge } from '@/components/multas/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
  const { role, user } = useAuth()
  const { unidades } = useUnidades()
  const [multa, setMulta] = useState<Multa | null>(null)
  const [loadingMulta, setLoadingMulta] = useState(true)
  const [coberturaAmbev, setCoberturaAmbev] = useState<string | null | 'nao_cobre'>('nao_cobre')
  const [novaUnidade, setNovaUnidade] = useState('')
  const [salvandoUnidade, setSalvandoUnidade] = useState(false)
  const [placaSaiuOperacao, setPlacaSaiuOperacao] = useState<boolean | null>(null)
  const [arquivando, setArquivando] = useState(false)

  const { data: tratativas, loading: loadingTrat, refetch } = useTratativas(ait)

  async function fetchMulta() {
    setLoadingMulta(true)
    const { data } = await supabase.from('multas').select('*').eq('ait', ait).single()
    const m = data as Multa
    setMulta(m)
    setLoadingMulta(false)

    // Detecção: placa sem unidade que teve histórico → pode ter saído da operação
    if (m?.unidade === null && m?.status !== 'arquivada') {
      const { data: hist } = await supabase
        .from('historico_placas')
        .select('id')
        .eq('placa', m.placa)
        .limit(1)
      setPlacaSaiuOperacao((hist ?? []).length > 0)
    } else {
      setPlacaSaiuOperacao(null)
    }

    const codigo = m?.descricao?.match(/^(\d+)/)?.[1]
    if (codigo) {
      // Regra específica da unidade tem prioridade sobre a global
      if (m.unidade) {
        const regraUnidade = await buscarValidacao('regras_ambev_unidade', codigo, m.unidade)
        if (regraUnidade) {
          setCoberturaAmbev(regraUnidade)
          return
        }
      }
      setCoberturaAmbev((await buscarValidacao('codigos_ambev', codigo)) ?? 'nao_cobre')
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

  async function handleAtribuirUnidade() {
    if (!novaUnidade) return
    setSalvandoUnidade(true)
    await supabase.from('multas').update({ unidade: novaUnidade }).eq('ait', ait)
    setSalvandoUnidade(false)
    setNovaUnidade('')
    fetchMulta()
    onUpdated?.()
  }

  async function handleArquivar() {
    if (!multa || !user) return
    setArquivando(true)
    const { error } = await createTratativa(
      multa.ait, multa.status, 'arquivada',
      'Placa saiu da operação LOG20 — multa arquivada automaticamente',
      user.id, user.email ?? ''
    )
    setArquivando(false)
    if (!error) {
      fetchMulta()
      refetch()
      onUpdated?.()
    }
  }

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
                <div className={multa.unidade ? '' : 'col-span-2'}>
                  <dt className="text-muted-foreground">Unidade</dt>
                  {multa.unidade ? (
                    <dd className="flex items-center gap-2 flex-wrap">
                      <span>{multa.unidade}</span>
                      {multa.unidade_origem && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-purple-100 text-purple-700">
                          Transferida de {multa.unidade_origem}
                        </span>
                      )}
                    </dd>
                  ) : (
                    <dd className="mt-1 space-y-3">
                      {/* Banner: placa saiu da operação (admin only) */}
                      {placaSaiuOperacao && role === 'admin' && (
                        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3">
                          <div className="flex items-start gap-2">
                            <Archive className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                                Placa pode ter saído da operação LOG20
                              </p>
                              <p className="text-xs text-red-600/80 dark:text-red-500 mt-0.5">
                                Esta placa consta no histórico, mas não está mais vinculada a nenhuma unidade. Considere arquivar esta multa.
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-7 text-xs gap-1 shrink-0"
                              disabled={arquivando}
                              onClick={handleArquivar}
                            >
                              <Archive className="h-3 w-3" />
                              {arquivando ? 'Arquivando...' : 'Arquivar'}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Atribuição manual de unidade */}
                      <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400 text-sm font-medium">
                        <AlertTriangle className="h-4 w-4" />
                        Sem unidade — atribuir agora:
                      </div>
                      <div className="flex items-center gap-2">
                        <Select value={novaUnidade} onValueChange={setNovaUnidade}>
                          <SelectTrigger className="h-8 text-sm w-56">
                            <SelectValue placeholder="Selecionar unidade..." />
                          </SelectTrigger>
                          <SelectContent>
                            {unidades.map(u => (
                              <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          className="h-8 gap-1"
                          disabled={!novaUnidade || salvandoUnidade}
                          onClick={handleAtribuirUnidade}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {salvandoUnidade ? 'Salvando...' : 'Atribuir'}
                        </Button>
                      </div>
                    </dd>
                  )}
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

// Busca a validação pelo código exato. O Smartech passou a exportar o código com 4 dígitos
// (antes 5, com desdobramento): se não houver exato, tenta o prefixo, mas só vale
// quando todas as regras que começam com ele têm a mesma validação.
async function buscarValidacao(
  tabela: 'regras_ambev_unidade' | 'codigos_ambev',
  codigo: string,
  unidade?: string,
): Promise<string | null> {
  const base = () => {
    const q = supabase.from(tabela).select('validacao')
    return unidade ? q.eq('unidade', unidade) : q
  }
  const { data: exato } = await base().eq('codigo', codigo).limit(1)
  if (exato && exato.length > 0) return exato[0].validacao
  if (codigo.length !== 4) return null

  const { data: prefixo } = await base().like('codigo', `${codigo}%`)
  const valores = new Set((prefixo ?? []).map(r => r.validacao))
  return valores.size === 1 ? [...valores][0] : null
}
