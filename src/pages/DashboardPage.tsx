import { useState } from 'react'
import { X, Clock, DollarSign, FileText, Users, Building2, Eye } from 'lucide-react'
import { useDashboard } from '@/hooks/useDashboard'
import { useFarolMensal } from '@/hooks/useFarolMensal'
import { useMotivosMultas } from '@/hooks/useMotivosMultas'
import { useAuth } from '@/context/AuthContext'
import { useUnidades } from '@/hooks/useUnidades'
import { FarolMensal } from '@/components/dashboard/FarolMensal'
import { MotivosMultas } from '@/components/dashboard/MotivosMultas'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency } from '@/lib/utils'

export function DashboardPage() {
  const { role, unidade: userUnidade } = useAuth()
  const { unidades } = useUnidades()
  const [unidadeFilter, setUnidadeFilter] = useState(
    () => (role === 'admin' ? (localStorage.getItem('dashboard_unidade') ?? '') : '')
  )

  function handleUnidadeChange(v: string) {
    setUnidadeFilter(v)
    try { localStorage.setItem('dashboard_unidade', v) } catch { /* noop */ }
  }
  const [farolCobertura, setFarolCobertura] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [motivosStatus, setMotivosStatus] = useState('')

  const motivosUnidade = role === 'admin' ? (unidadeFilter || undefined) : (userUnidade || undefined)
  const { data, loading } = useDashboard(unidadeFilter || undefined, dateFrom || undefined, dateTo || undefined)
  const { data: farolData, loading: farolLoading } = useFarolMensal(farolCobertura || undefined, unidadeFilter || undefined)
  const { data: motivosData, loading: motivosLoading } = useMotivosMultas(motivosUnidade, motivosStatus || undefined, dateFrom || undefined, dateTo || undefined)

  function getCount(status: string) {
    return data?.by_status?.find(b => b.status === status)?.count ?? 0
  }

  function getValor(status: string) {
    return data?.by_status?.find(b => b.status === status)?.valor ?? 0
  }

  const totalMultas = data?.total ?? 0
  const valorTotal = data?.total_valor ?? 0

  // Verificação segura para by_unidade
  const byUnidade = data?.by_unidade ?? []
  const hasUnidadeData = byUnidade.length > 0

  return (
    <div className="space-y-6 p-4 md:p-6 relative">
      {/* Elementos decorativos sutis */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        {/* Filtro */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {role === 'admin' && (
            <Select value={unidadeFilter} onValueChange={handleUnidadeChange}>
              <SelectTrigger className="w-56 h-9">
                <SelectValue placeholder="Todas as unidades" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Todas as unidades</SelectItem>
                {unidades.map(u => (
                  <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">De</label>
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              className="h-9 px-3 text-sm rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 w-36"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Até</label>
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              className="h-9 px-3 text-sm rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 w-36"
            />
          </div>
          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo('') }}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
            >
              × Limpar datas
            </button>
          )}
        </div>

        {/* Cards - 4 em cima, 3 embaixo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          {/* Total Multas */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Multas</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                  {loading ? '...' : totalMultas}
                </p>
              </div>
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <FileText className="h-5 w-5 text-blue-500" />
              </div>
            </div>
          </div>

          {/* Valor Total */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Valor Total</p>
                <p className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white mt-1 truncate">
                  {loading ? '...' : formatCurrency(valorTotal)}
                </p>
              </div>
              <div className="p-2 bg-emerald-500/10 rounded-lg shrink-0 ml-2">
                <DollarSign className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
          </div>

          {/* Pendentes */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Pendentes</p>
                <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400 mt-1">
                  {loading ? '...' : getCount('pendente')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
                  {loading ? '...' : formatCurrency(getValor('pendente'))}
                </p>
              </div>
              <div className="p-2 bg-yellow-500/10 rounded-lg shrink-0 ml-2">
                <Clock className="h-5 w-5 text-yellow-500" />
              </div>
            </div>
          </div>

          {/* Cobrar Ambev (antigo Em Andamento) */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Cobrar Ambev</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {loading ? '...' : getCount('cobrar_ambev')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
                  {loading ? '...' : formatCurrency(getValor('cobrar_ambev'))}
                </p>
              </div>
              <div className="p-2 bg-emerald-500/10 rounded-lg shrink-0 ml-2">
                <Building2 className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Segunda linha - 3 cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {/* Cobrar Equipe (antigo Concluídas) */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Cobrar Equipe</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {loading ? '...' : getCount('cobrar_equipe')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
                  {loading ? '...' : formatCurrency(getValor('cobrar_equipe'))}
                </p>
              </div>
              <div className="p-2 bg-emerald-500/10 rounded-lg shrink-0 ml-2">
                <Users className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
          </div>

          {/* Absorvida (antigo Canceladas) */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Absorvida</p>
                <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
                  {loading ? '...' : getCount('absorvida')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
                  {loading ? '...' : formatCurrency(getValor('absorvida'))}
                </p>
              </div>
              <div className="p-2 bg-red-500/10 rounded-lg shrink-0 ml-2">
                <X className="h-5 w-5 text-red-500" />
              </div>
            </div>
          </div>

          {/* Em Análise (antigo Em Validação) */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-4 transition-all duration-300 hover:shadow-gray-300/30 dark:hover:shadow-black/30">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Em Análise</p>
                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                  {loading ? '...' : getCount('em_analise')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
                  {loading ? '...' : formatCurrency(getValor('em_analise'))}
                </p>
              </div>
              <div className="p-2 bg-purple-500/10 rounded-lg shrink-0 ml-2">
                <Eye className="h-5 w-5 text-purple-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Tabela por Unidade - AGORA COM O MESMO ESTILO DA SEGUNDA */}
        {role === 'admin' && !loading && hasUnidadeData && (
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden mb-6 transition-all duration-300">
            <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Multas por Unidade
                  </h3>
                  <p className="text-xs text-white/70 mt-0.5">
                    Distribuição de multas por unidade
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-white/60">
                    {byUnidade.length} unidades
                  </span>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Unidade</TableHead>
                    <TableHead className="text-center">Total</TableHead>
                    <TableHead className="text-center">Pendentes</TableHead>
                    <TableHead className="text-center">Valor Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byUnidade.map((u, i) => (
                    <TableRow 
                      key={u.unidade ?? i} 
                      className="border-b border-gray-200/30 dark:border-gray-700/30 hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors"
                    >
                      <TableCell className="font-medium text-gray-900 dark:text-white py-3">
                        {u.unidade ?? '—'}
                      </TableCell>
                      <TableCell className="text-center text-gray-700 dark:text-gray-300 py-3">
                        {u.total}
                      </TableCell>
                      <TableCell className="text-center py-3">
                        <span className={u.pendentes > 0 ? 'text-yellow-600 dark:text-yellow-400 font-medium' : 'text-gray-400 dark:text-gray-500'}>
                          {u.pendentes}
                        </span>
                      </TableCell>
                      <TableCell className="text-center text-gray-700 dark:text-gray-300 py-3">
                        {formatCurrency(u.valor_total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Grade: Motivos + Farol lado a lado em telas grandes */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Multas por Motivo */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden transition-all duration-300">
          <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">Multas por Motivo</h3>
                <p className="text-xs text-white/60 mt-0.5">Top 15 infrações por quantidade</p>
              </div>
              <Select value={motivosStatus} onValueChange={setMotivosStatus}>
                <SelectTrigger className="h-9 w-44 bg-white/10 border-white/20 text-white hover:bg-white/20 focus:ring-white/30">
                  <SelectValue placeholder="Status: Todos" />
                </SelectTrigger>
                <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                  <SelectItem value="">Todos</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="cobrar_ambev">Cobrar Ambev</SelectItem>
                  <SelectItem value="cobrar_equipe">Cobrar Equipe</SelectItem>
                  <SelectItem value="absorvida">Absorvida</SelectItem>
                  <SelectItem value="em_analise">Em Análise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <MotivosMultas data={motivosData} loading={motivosLoading} unidadeFilter={motivosUnidade} />
        </div>

        {/* Farol Mensal */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden transition-all duration-300">
          <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Farol Mensal
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Multas pendentes por unidade e mês da infração
                </p>
              </div>
              <Select value={farolCobertura} onValueChange={setFarolCobertura}>
                <SelectTrigger className="h-9 w-48 bg-white/10 border-white/20 text-white hover:bg-white/20 focus:ring-white/30">
                  <SelectValue placeholder="Cobertura: Todas" />
                </SelectTrigger>
                <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                  <SelectItem value="">Todas</SelectItem>
                  <SelectItem value="paga">Ambev paga</SelectItem>
                  <SelectItem value="validacao">Com validação</SelectItem>
                  <SelectItem value="nao_paga">Ambev não paga</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="p-0">
            <FarolMensal data={farolData} loading={farolLoading} />
          </div>
        </div>

        </div>{/* fim grid motivos + farol */}
      </div>
    </div>
  )
}