import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Car, ArrowRightLeft, LogOut, Archive, ExternalLink, Loader2, RefreshCw } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { useFrotaAtual, useMovimentacoes, usePlacasSaidas } from '@/hooks/usePlacas'
import { useUnidades } from '@/hooks/useUnidades'
import { createTratativasBulk } from '@/hooks/useTratativas'
import { useToast } from '@/components/ui/use-toast'
import { Toaster } from '@/components/ui/toaster'

// Padrão de cores consistente com o dashboard
const THEAD_CLASS = 'bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]'
const TH_CLASS = 'text-left p-3 text-xs font-semibold text-white/80'

function formatCompetencia(comp: string): string {
  const [year, month] = comp.split('-')
  return `${month}/${year}`
}

export function PlacasPage() {
  const { role, unidade: userUnidade, user } = useAuth()
  const isAdmin = role === 'admin'
  const navigate = useNavigate()
  const { toast } = useToast()

  const { unidades } = useUnidades()
  const [filtroUnidade, setFiltroUnidade] = useState<string>('all')
  const [filtroPlaca, setFiltroPlaca] = useState<string>('')
  const [activeTab, setActiveTab] = useState('frota')
  const [arquivandoPlaca, setArquivandoPlaca] = useState<string | null>(null)

  const unidadeFiltrada = isAdmin
    ? (filtroUnidade === 'all' ? null : filtroUnidade)
    : userUnidade

  const { data: frotaRaw, loading: loadingFrota } = useFrotaAtual(unidadeFiltrada)
  const { data: movsRaw, loading: loadingMovs } = useMovimentacoes(unidadeFiltrada)
  const { data: saidas, loading: loadingSaidas, periodoAtual, refetch: refetchSaidas } = usePlacasSaidas(activeTab === 'analise')

  async function handleArquivarPlaca(placa: string, aits: string[]) {
    if (!user || aits.length === 0) return
    setArquivandoPlaca(placa)
    const { error } = await createTratativasBulk(
      aits,
      'arquivada',
      `Placa ${placa} saiu da operação LOG20 — arquivada em lote`,
      user.id,
      user.email ?? '',
    )
    setArquivandoPlaca(null)
    if (error) {
      toast({ title: 'Erro ao arquivar', description: error, variant: 'destructive' })
    } else {
      toast({ title: `${aits.length} multa(s) arquivadas`, description: `Placa ${placa}` })
      refetchSaidas()
    }
  }

  function fmtComp(comp: string) {
    const [y, m] = comp.split('-')
    const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
    return `${meses[parseInt(m) - 1]}/${y}`
  }

  const placaUpper = filtroPlaca.toUpperCase()
  const frota = placaUpper ? frotaRaw.filter(r => r.placa.includes(placaUpper)) : frotaRaw
  const movs  = placaUpper ? movsRaw.filter(m => m.placa.includes(placaUpper))  : movsRaw

  return (
    <>
    <div className="space-y-6 p-4 md:p-6 relative">
      {/* Elementos decorativos sutis */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        {/* Filtro - sem título */}
        {isAdmin && (
          <div className="flex items-center gap-2 mb-6">
            <Input
              placeholder="Buscar placa..."
              value={filtroPlaca}
              onChange={e => setFiltroPlaca(e.target.value)}
              className="w-36 h-9"
            />
            <Select value={filtroUnidade} onValueChange={setFiltroUnidade}>
              <SelectTrigger className="w-56 h-9 bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 transition-all duration-200">
                <SelectValue placeholder="Todas as unidades" />
              </SelectTrigger>
              <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                <SelectItem value="all">Todas as unidades</SelectItem>
                {unidades.map(u => (
                  <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden transition-all duration-300">
          <div className="px-6 pt-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="bg-gray-100/50 dark:bg-gray-700/50 p-1 rounded-xl">
                <TabsTrigger
                  value="frota"
                  className="flex items-center gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-gray-800 data-[state=active]:shadow-md rounded-lg transition-all duration-200"
                >
                  <Car className="h-4 w-4" />
                  Frota Atual
                  {!loadingFrota && (
                    <span className="ml-1 text-xs text-muted-foreground">({frota.length})</span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="movimentacoes"
                  className="flex items-center gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-gray-800 data-[state=active]:shadow-md rounded-lg transition-all duration-200"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  Movimentações
                  {!loadingMovs && (
                    <span className="ml-1 text-xs text-muted-foreground">({movs.length})</span>
                  )}
                </TabsTrigger>
                {isAdmin && (
                  <TabsTrigger
                    value="analise"
                    className="flex items-center gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-gray-800 data-[state=active]:shadow-md rounded-lg transition-all duration-200"
                  >
                    <LogOut className="h-4 w-4" />
                    Saíram da Operação
                    {saidas && saidas.length > 0 && (
                      <span className="ml-1 text-xs bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400 px-1.5 rounded-full font-medium">
                        {saidas.length}
                      </span>
                    )}
                  </TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="frota" className="mt-4">
                <div className="rounded-xl overflow-hidden border border-gray-200/30 dark:border-gray-700/30">
                  <table className="w-full text-sm">
                    <thead className={THEAD_CLASS}>
                      <tr>
                        <th className={TH_CLASS}>Placa</th>
                        {(isAdmin && filtroUnidade === 'all') && (
                          <th className={TH_CLASS}>Unidade</th>
                        )}
                        <th className={TH_CLASS}>Desde</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200/30 dark:divide-gray-700/30">
                      {loadingFrota ? (
                        Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                            <td className="p-3"><Skeleton className="h-4 w-24 bg-gray-200/50 dark:bg-gray-700/50" /></td>
                            {(isAdmin && filtroUnidade === 'all') && (
                              <td className="p-3"><Skeleton className="h-4 w-32 bg-gray-200/50 dark:bg-gray-700/50" /></td>
                            )}
                            <td className="p-3"><Skeleton className="h-4 w-16 bg-gray-200/50 dark:bg-gray-700/50" /></td>
                          </tr>
                        ))
                      ) : frota.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                            Nenhuma placa encontrada
                          </td>
                        </tr>
                      ) : (
                        frota.map(row => (
                          <tr key={`${row.placa}-${row.unidade}`} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                            <td className="p-3 font-mono font-medium text-gray-900 dark:text-white">{row.placa}</td>
                            {(isAdmin && filtroUnidade === 'all') && (
                              <td className="p-3 text-gray-500 dark:text-gray-400">{row.unidade}</td>
                            )}
                            <td className="p-3 text-gray-500 dark:text-gray-400">{formatCompetencia(row.competencia)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              <TabsContent value="movimentacoes" className="mt-4">
                <div className="rounded-xl overflow-hidden border border-gray-200/30 dark:border-gray-700/30">
                  <table className="w-full text-sm">
                    <thead className={THEAD_CLASS}>
                      <tr>
                        <th className={TH_CLASS}>Competência</th>
                        <th className={TH_CLASS}>Placa</th>
                        <th className={TH_CLASS}>Tipo</th>
                        <th className={TH_CLASS}>De</th>
                        <th className={TH_CLASS}>Para</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200/30 dark:divide-gray-700/30">
                      {loadingMovs ? (
                        Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                            {Array.from({ length: 5 }).map((_, j) => (
                              <td key={j} className="p-3"><Skeleton className="h-4 w-20 bg-gray-200/50 dark:bg-gray-700/50" /></td>
                            ))}
                          </tr>
                        ))
                      ) : movs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                            Nenhuma movimentação encontrada
                          </td>
                        </tr>
                      ) : (
                        movs.map((m, i) => (
                          <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                            <td className="p-3 text-gray-500 dark:text-gray-400">{formatCompetencia(m.competencia)}</td>
                            <td className="p-3 font-mono font-medium text-gray-900 dark:text-white">{m.placa}</td>
                            <td className="p-3"><MovBadge tipo={m.tipo} /></td>
                            <td className="p-3 text-gray-500 dark:text-gray-400">{m.unidade_anterior ?? '—'}</td>
                            <td className="p-3 text-gray-700 dark:text-gray-300">{m.unidade_nova}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              {/* ─── Aba: Saíram da Operação ─── */}
              {isAdmin && (
                <TabsContent value="analise" className="mt-4 pb-4">
                  {/* Cabeçalho da análise */}
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Placas que constam no histórico, mas não aparecem mais na base atual
                        {periodoAtual && (
                          <span className="ml-1 font-medium text-gray-700 dark:text-gray-300">
                            (base de referência: {fmtComp(periodoAtual)})
                          </span>
                        )}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-2 text-xs"
                      onClick={refetchSaidas}
                      disabled={loadingSaidas}
                    >
                      {loadingSaidas
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <RefreshCw className="h-3.5 w-3.5" />
                      }
                      Atualizar
                    </Button>
                  </div>

                  {loadingSaidas ? (
                    <div className="space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="flex gap-4 p-3">
                          <Skeleton className="h-4 w-24" />
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-4 w-20" />
                          <Skeleton className="h-4 w-16" />
                        </div>
                      ))}
                    </div>
                  ) : saidas === null ? (
                    <div className="text-center py-12 text-gray-400 dark:text-gray-500 text-sm">
                      Aba ainda não analisada — aguarde o carregamento automático.
                    </div>
                  ) : saidas.length === 0 ? (
                    <div className="text-center py-12">
                      <LogOut className="h-10 w-10 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
                      <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">Nenhuma placa saiu da operação</p>
                      <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">
                        Todas as placas do histórico constam na base atual ({fmtComp(periodoAtual)})
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl overflow-hidden border border-gray-200/30 dark:border-gray-700/30">
                      <table className="w-full text-sm">
                        <thead className={THEAD_CLASS}>
                          <tr>
                            <th className={TH_CLASS}>Placa</th>
                            <th className={TH_CLASS}>Última unidade</th>
                            <th className={TH_CLASS}>Último período</th>
                            <th className={TH_CLASS}>Multas pendentes</th>
                            <th className={TH_CLASS}>Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200/30 dark:divide-gray-700/30">
                          {saidas.map(row => (
                            <tr
                              key={row.placa}
                              className={`transition-colors ${
                                row.multasPendentes > 0
                                  ? 'bg-red-50/50 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30'
                                  : 'hover:bg-gray-50/50 dark:hover:bg-gray-700/30'
                              }`}
                            >
                              <td className="p-3 font-mono font-medium text-gray-900 dark:text-white">
                                {row.placa}
                              </td>
                              <td className="p-3 text-gray-600 dark:text-gray-300">{row.ultimaUnidade}</td>
                              <td className="p-3 text-gray-500 dark:text-gray-400">{fmtComp(row.ultimaCompetencia)}</td>
                              <td className="p-3">
                                {row.multasPendentes > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold text-xs">
                                    <span className="bg-red-100 dark:bg-red-900/40 px-2 py-0.5 rounded-full">
                                      {row.multasPendentes} multa{row.multasPendentes !== 1 ? 's' : ''}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-xs text-gray-400 dark:text-gray-500">Sem pendências</span>
                                )}
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  {row.multasPendentes > 0 && (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 text-xs gap-1 text-blue-600 hover:text-blue-700 dark:text-blue-400"
                                        onClick={() => navigate(`/multas?placa=${row.placa}`)}
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                        Ver multas
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 text-xs gap-1 text-red-600 hover:text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                                        disabled={arquivandoPlaca === row.placa}
                                        onClick={() => handleArquivarPlaca(row.placa, row.aits)}
                                      >
                                        {arquivandoPlaca === row.placa
                                          ? <Loader2 className="h-3 w-3 animate-spin" />
                                          : <Archive className="h-3 w-3" />
                                        }
                                        Arquivar todas
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="px-4 py-3 border-t border-gray-200/30 dark:border-gray-700/30 text-xs text-gray-400 dark:text-gray-500">
                        {saidas.length} placa{saidas.length !== 1 ? 's' : ''} identificada{saidas.length !== 1 ? 's' : ''} •{' '}
                        {saidas.reduce((s, r) => s + r.multasPendentes, 0)} multa{saidas.reduce((s, r) => s + r.multasPendentes, 0) !== 1 ? 's' : ''} pendente{saidas.reduce((s, r) => s + r.multasPendentes, 0) !== 1 ? 's' : ''}
                      </div>
                    </div>
                  )}
                </TabsContent>
              )}
            </Tabs>
          </div>
        </div>
      </div>
    </div>
    <Toaster />
    </>
  )
}

function MovBadge({ tipo }: { tipo: 'entrada' | 'transferencia' }) {
  if (tipo === 'entrada') {
    return (
      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-xs font-medium px-2.5 py-0.5 rounded-full border-0">
        Entrada
      </Badge>
    )
  }
  return (
    <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-xs font-medium px-2.5 py-0.5 rounded-full border-0">
      Transferência
    </Badge>
  )
}