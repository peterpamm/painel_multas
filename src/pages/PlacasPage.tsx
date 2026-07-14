import { useState } from 'react'
import { Car, ArrowRightLeft } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { useFrotaAtual, useMovimentacoes } from '@/hooks/usePlacas'
import { useUnidades } from '@/hooks/useUnidades'

// Padrão de cores consistente com o dashboard
const THEAD_CLASS = 'bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]'
const TH_CLASS = 'text-left p-3 text-xs font-semibold text-white/80'

function formatCompetencia(comp: string): string {
  const [year, month] = comp.split('-')
  return `${month}/${year}`
}

export function PlacasPage() {
  const { role, unidade: userUnidade } = useAuth()
  const isAdmin = role === 'admin'

  const { unidades } = useUnidades()
  const [filtroUnidade, setFiltroUnidade] = useState<string>('all')
  const [filtroPlaca, setFiltroPlaca] = useState<string>('')

  const unidadeFiltrada = isAdmin
    ? (filtroUnidade === 'all' ? null : filtroUnidade)
    : userUnidade

  const { data: frotaRaw, loading: loadingFrota } = useFrotaAtual(unidadeFiltrada)
  const { data: movsRaw, loading: loadingMovs } = useMovimentacoes(unidadeFiltrada)

  const placaUpper = filtroPlaca.toUpperCase()
  const frota = placaUpper ? frotaRaw.filter(r => r.placa.includes(placaUpper)) : frotaRaw
  const movs  = placaUpper ? movsRaw.filter(m => m.placa.includes(placaUpper))  : movsRaw

  return (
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
            <Tabs defaultValue="frota" className="w-full">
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
            </Tabs>
          </div>
        </div>
      </div>
    </div>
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