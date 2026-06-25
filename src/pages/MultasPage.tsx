import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMultas, fetchAllMultas } from '@/hooks/useMultas'
import { MultasFilters } from '@/components/multas/MultasFilters'
import { MultasTable } from '@/components/multas/MultasTable'
import { MultaDetailPanel } from '@/components/multas/MultaDetailPanel'
import { BulkTratativaPanel } from '@/components/multas/BulkTratativaPanel'
import { exportMultasToXlsx } from '@/lib/export-xlsx'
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

  // Dependências individuais (não o objeto searchParams inteiro) para não recriar `filters`
  // — e disparar refetch da lista — só porque a seleção (`selected`) mudou.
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

  const { data, total, loading, refetch } = useMultas(filters, page)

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
    <div className="space-y-4">
      <MultasFilters value={filters} onChange={handleFiltersChange} onExport={handleExport} exporting={exporting} />

      {(selectedAits.size > 0 || total > data.length) && (
        <div className="flex items-center gap-3 text-sm">
          {selectedAits.size > 0 && (
            <span className="font-medium">{selectedAits.size} selecionada{selectedAits.size !== 1 ? 's' : ''}</span>
          )}
          {total > data.length && (
            <button
              onClick={handleSelectAllFiltered}
              disabled={selectingAll}
              className="text-primary hover:underline text-xs disabled:opacity-50"
            >
              {selectingAll ? 'Selecionando...' : `Selecionar todas as ${total} multas filtradas`}
            </button>
          )}
          {selectedAits.size > 0 && (
            <button onClick={handleClearSelection} className="text-muted-foreground hover:underline text-xs">
              Limpar seleção
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className={showPanel ? 'w-full lg:w-1/2' : 'w-full'}>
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
        {showPanel && (
          <div className="w-full lg:w-1/2 lg:sticky lg:top-4 lg:max-h-[calc(100vh-160px)] overflow-y-auto">
            {selectedAits.size > 0
              ? (
                <BulkTratativaPanel
                  aits={[...selectedAits]}
                  onClear={handleClearSelection}
                  onSuccess={() => { refetch(); handleClearSelection() }}
                />
              )
              : selectedAit && (
                <MultaDetailPanel ait={selectedAit} onClose={handleCloseDetail} onUpdated={refetch} />
              )
            }
          </div>
        )}
      </div>
      <Toaster />
    </div>
  )
}
