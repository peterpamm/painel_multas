import { useEffect, useMemo, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useMultas, fetchAllMultas } from '@/hooks/useMultas'
import { MultasFilters } from '@/components/multas/MultasFilters'
import { MultasTable } from '@/components/multas/MultasTable'
import { MultaDetailPanel } from '@/components/multas/MultaDetailPanel'
import { BulkTratativaPanel } from '@/components/multas/BulkTratativaPanel'
import { Button } from '@/components/ui/button'
import { exportMultasToXlsx } from '@/lib/export-xlsx'
import { getCurrentMonthRange } from '@/lib/utils'
import { Toaster } from '@/components/ui/toaster'
import { useToast } from '@/components/ui/use-toast'
import type { MultasFilter } from '@/types'

function filtersFromParams(params: URLSearchParams): MultasFilter {
  const f: MultasFilter = {}
  if (params.get('unidade'))    f.unidade    = params.get('unidade')!
  if (params.get('placa'))      f.placa      = params.get('placa')!
  if (params.get('ait'))        f.ait        = params.get('ait')!
  if (params.get('status'))     f.status     = params.get('status')!
  if (params.get('dateFrom'))   f.dateFrom   = params.get('dateFrom')!
  if (params.get('dateTo'))     f.dateTo     = params.get('dateTo')!
  if (params.get('mes_oc'))     f.mes_oc     = params.get('mes_oc')!
  if (params.get('colaborador'))f.colaborador= params.get('colaborador')!
  if (params.get('descricao'))  f.descricao  = params.get('descricao')!
  const cob = params.get('cobertura_ambev')
  if (cob === 'paga' || cob === 'validacao' || cob === 'nao_paga') f.cobertura_ambev = cob
  return f
}

function filtersToParams(filters: MultasFilter, page: number): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.unidade)         params.set('unidade',         filters.unidade)
  if (filters.placa)           params.set('placa',           filters.placa)
  if (filters.ait)             params.set('ait',             filters.ait)
  if (filters.status)          params.set('status',          filters.status)
  if (filters.dateFrom)        params.set('dateFrom',        filters.dateFrom)
  if (filters.dateTo)          params.set('dateTo',          filters.dateTo)
  if (filters.mes_oc)          params.set('mes_oc',          filters.mes_oc)
  if (filters.colaborador)     params.set('colaborador',     filters.colaborador)
  if (filters.descricao)       params.set('descricao',       filters.descricao)
  if (filters.cobertura_ambev) params.set('cobertura_ambev', filters.cobertura_ambev)
  if (page > 0)                params.set('page',            String(page))
  return params
}

export function MultasPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { toast } = useToast()
  const [exporting, setExporting] = useState(false)
  const [selectedAits, setSelectedAits] = useState<Set<string>>(new Set())
  const [selectingAll, setSelectingAll] = useState(false)

  const filters = useMemo(() => filtersFromParams(searchParams), [
    searchParams.get('unidade'),
    searchParams.get('placa'),
    searchParams.get('ait'),
    searchParams.get('status'),
    searchParams.get('dateFrom'),
    searchParams.get('dateTo'),
    searchParams.get('mes_oc'),
    searchParams.get('colaborador'),
    searchParams.get('cobertura_ambev'),
  ])
  const page = parseInt(searchParams.get('page') ?? '0', 10)
  const selectedAit = searchParams.get('selected')

  // Entrada sem nenhum filtro (ex: menu lateral) → abre já no mês atual para reduzir o volume de busca.
  // Links que já trazem filtros (Dashboard, Placas) são respeitados como vieram.
  const [ready, setReady] = useState(() => Object.keys(filtersFromParams(searchParams)).length > 0)
  useEffect(() => {
    if (ready) return
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      const { dateFrom, dateTo } = getCurrentMonthRange()
      next.set('dateFrom', dateFrom)
      next.set('dateTo', dateTo)
      return next
    }, { replace: true })
    setReady(true)
  }, [])

  const { data, total, loading, refetch } = useMultas(filters, page, ready)

  function handleFiltersChange(f: MultasFilter) {
    const params = filtersToParams(f, 0)
    if (selectedAit) params.set('selected', selectedAit)
    setSearchParams(params, { replace: true })
  }

  function handlePageChange(p: number) {
    const params = filtersToParams(filters, p)
    if (selectedAit) params.set('selected', selectedAit)
    setSearchParams(params, { replace: true })
  }

  function handleSelect(ait: string) {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (next.get('selected') === ait) next.delete('selected')
      else next.set('selected', ait)
      return next
    }, { replace: true })
  }

  function handleCloseDetail() {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.delete('selected')
      return next
    }, { replace: true })
  }

  function handleToggleAit(ait: string) {
    setSelectedAits(prev => {
      const next = new Set(prev)
      if (next.has(ait)) next.delete(ait)
      else next.add(ait)
      return next
    })
  }

  function handleToggleAllOnPage() {
    setSelectedAits(prev => {
      const allSelected = data.length > 0 && data.every(m => prev.has(m.ait))
      const next = new Set(prev)
      if (allSelected) {
        for (const m of data) next.delete(m.ait)
      } else {
        for (const m of data) next.add(m.ait)
      }
      return next
    })
  }

  async function handleSelectAllFiltered() {
    setSelectingAll(true)
    try {
      const rows = await fetchAllMultas(filters)
      setSelectedAits(new Set(rows.map(r => r.ait)))
    } catch (err) {
      toast({ title: 'Erro ao selecionar', description: String(err), variant: 'destructive' })
    } finally {
      setSelectingAll(false)
    }
  }

  function handleClearSelection() {
    setSelectedAits(new Set())
  }

  async function handleExport() {
    setExporting(true)
    try {
      const rows = await fetchAllMultas(filters)
      if (rows.length === 0) {
        toast({ title: 'Nada para exportar', description: 'Nenhuma multa encontrada com os filtros atuais.', variant: 'destructive' })
        return
      }
      const dataStr = new Date().toISOString().slice(0, 10)
      exportMultasToXlsx(rows, `multas_${dataStr}.xlsx`)
    } catch (err) {
      toast({ title: 'Erro ao exportar', description: String(err), variant: 'destructive' })
    } finally {
      setExporting(false)
    }
  }

  const showPanel = selectedAits.size > 0 || !!selectedAit

  return (
    // REMOVA o gradiente daqui e use apenas o bg da aplicação
    <div className="p-4 md:p-6 relative">
      {/* Elementos decorativos sutis - SEM gradiente de fundo */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto space-y-6">
        {/* Filtros */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20">
          <MultasFilters value={filters} onChange={handleFiltersChange} />
        </div>

        {/* Barra de seleção e exportar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 p-3 md:p-4 shadow-xl shadow-gray-200/20 dark:shadow-black/20">
          <div className="flex items-center gap-3 flex-wrap">
            {selectedAits.size > 0 ? (
              <>
                <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-700/50 rounded-lg px-3 py-1.5">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {selectedAits.size} selecionada{selectedAits.size !== 1 ? 's' : ''}
                  </span>
                </div>
                <button
                  onClick={handleClearSelection}
                  className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                >
                  Limpar
                </button>
              </>
            ) : (
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {total} multa{total !== 1 ? 's' : ''} encontrada{total !== 1 ? 's' : ''}
              </span>
            )}
            
            {total > data.length && selectedAits.size === 0 && (
              <button
                onClick={handleSelectAllFiltered}
                disabled={selectingAll}
                className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors disabled:opacity-50"
              >
                {selectingAll ? 'Selecionando...' : `Selecionar todas (${total})`}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              <span className="hidden sm:inline">Mostrando {data.length} de {total}</span>
              <span className="inline sm:hidden">{data.length}/{total}</span>
            </span>
            
            <Button 
              onClick={handleExport} 
              size="sm" 
              variant="outline" 
              className="h-9 gap-2 border-gray-200 dark:border-gray-700 bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm hover:bg-white dark:hover:bg-gray-700 transition-all duration-200"
              disabled={exporting}
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Exportar
            </Button>
          </div>
        </div>

        {/* Conteúdo principal */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          <div className={`${showPanel ? 'w-full lg:w-1/2' : 'w-full'} transition-all duration-300`}>
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
              <MultasTable
                data={data}
                total={total}
                page={page}
                loading={loading}
                onPageChange={handlePageChange}
                selectedAit={selectedAit}
                onSelect={handleSelect}
                selectedAits={selectedAits}
                onToggleAit={handleToggleAit}
                onToggleAllOnPage={handleToggleAllOnPage}
              />
            </div>
          </div>

          {showPanel && (
            <div className="w-full lg:w-1/2 lg:sticky lg:top-6 transition-all duration-300">
              <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden lg:max-h-[calc(100vh-200px)] lg:overflow-y-auto">
                {selectedAits.size > 0 ? (
                  <BulkTratativaPanel
                    aits={[...selectedAits]}
                    onClear={handleClearSelection}
                    onSuccess={() => { refetch(); handleClearSelection() }}
                  />
                ) : selectedAit && (
                  <MultaDetailPanel ait={selectedAit} onClose={handleCloseDetail} onUpdated={refetch} />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <Toaster />
    </div>
  )
}