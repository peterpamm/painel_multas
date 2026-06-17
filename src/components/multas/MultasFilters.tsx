import { useState } from 'react'
import { Search, X, Download, Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { STATUS_OPTIONS } from '@/lib/constants'
import type { MultasFilter } from '@/types'

interface MultasFiltersProps {
  value: MultasFilter
  onChange: (f: MultasFilter) => void
  onExport: () => void
  exporting?: boolean
}

export function MultasFilters({ value, onChange, onExport, exporting }: MultasFiltersProps) {
  const [local, setLocal] = useState<MultasFilter>(value)

  function handleStatusChange(v: string) {
    setLocal(p => ({ ...p, status: v || undefined, mes_oc: undefined, colaborador: undefined }))
  }

  function handleCoberturaChange(v: string) {
    setLocal(p => ({ ...p, cobertura_ambev: (v || undefined) as MultasFilter['cobertura_ambev'] }))
  }

  function apply() { onChange(local) }

  function clear() {
    const empty: MultasFilter = {}
    setLocal(empty)
    onChange(empty)
  }

  const hasFilters = Object.values(local).some(v => !!v)

  return (
    <div className="flex flex-wrap gap-3 items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">AIT</label>
        <Input
          placeholder="Buscar AIT..."
          value={local.ait ?? ''}
          onChange={e => setLocal(p => ({ ...p, ait: e.target.value }))}
          className="h-9 w-44"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Placa</label>
        <Input
          placeholder="AAA0000"
          value={local.placa ?? ''}
          onChange={e => setLocal(p => ({ ...p, placa: e.target.value.toUpperCase() }))}
          className="h-9 w-32"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Unidade</label>
        <Input
          placeholder="Filtrar unidade..."
          value={local.unidade ?? ''}
          onChange={e => setLocal(p => ({ ...p, unidade: e.target.value }))}
          className="h-9 w-44"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Status</label>
        <Select value={local.status ?? ''} onValueChange={handleStatusChange}>
          <SelectTrigger className="h-9 w-40">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos</SelectItem>
            {STATUS_OPTIONS.map(o => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {local.status === 'cobrar_ambev' && (
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Mês OC</label>
          <Input
            type="month"
            value={local.mes_oc ?? ''}
            onChange={e => setLocal(p => ({ ...p, mes_oc: e.target.value || undefined }))}
            className="h-9 w-40"
          />
        </div>
      )}

      {local.status === 'cobrar_equipe' && (
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Colaborador</label>
          <Input
            placeholder="Nome do colaborador..."
            value={local.colaborador ?? ''}
            onChange={e => setLocal(p => ({ ...p, colaborador: e.target.value }))}
            className="h-9 w-48"
          />
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Cobertura Ambev</label>
        <Select value={local.cobertura_ambev ?? ''} onValueChange={handleCoberturaChange}>
          <SelectTrigger className="h-9 w-44">
            <SelectValue placeholder="Todas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todas</SelectItem>
            <SelectItem value="paga">Ambev paga</SelectItem>
            <SelectItem value="validacao">Somente c/ validação</SelectItem>
            <SelectItem value="nao_paga">Ambev não paga</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">De</label>
        <Input
          type="date"
          value={local.dateFrom ?? ''}
          onChange={e => setLocal(p => ({ ...p, dateFrom: e.target.value || undefined }))}
          className="h-9 w-38"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Até</label>
        <Input
          type="date"
          value={local.dateTo ?? ''}
          onChange={e => setLocal(p => ({ ...p, dateTo: e.target.value || undefined }))}
          className="h-9 w-38"
        />
      </div>

      <Button onClick={apply} size="sm" className="h-9 gap-2">
        <Search className="h-4 w-4" />
        Buscar
      </Button>

      {hasFilters && (
        <Button onClick={clear} size="sm" variant="ghost" className="h-9 gap-2">
          <X className="h-4 w-4" />
          Limpar
        </Button>
      )}

      <Button onClick={onExport} size="sm" variant="outline" className="h-9 gap-2 ml-auto" disabled={exporting}>
        {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        Exportar Excel
      </Button>
    </div>
  )
}
