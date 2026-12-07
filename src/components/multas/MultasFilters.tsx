import { useState, useEffect } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { STATUS_OPTIONS } from '@/lib/constants'
import { useUnidades } from '@/hooks/useUnidades'
import { useAuth } from '@/context/AuthContext'
import { getCurrentMonthRange } from '@/lib/utils'
import type { MultasFilter } from '@/types'

interface MultasFiltersProps {
  value: MultasFilter
  onChange: (f: MultasFilter) => void
}

export function MultasFilters({ value, onChange }: MultasFiltersProps) {
  const [local, setLocal] = useState<MultasFilter>(value)
  const { unidades } = useUnidades()
  const { role } = useAuth()

  // Sincroniza quando filtro externo muda (ex: navegação do Dashboard)
  useEffect(() => { setLocal(value) }, [JSON.stringify(value)])

  function handleStatusChange(v: string) {
    setLocal(p => ({ ...p, status: v || undefined, mes_oc: undefined, colaborador: undefined }))
  }

  function handleCoberturaChange(v: string) {
    setLocal(p => ({ ...p, cobertura_ambev: (v || undefined) as MultasFilter['cobertura_ambev'] }))
  }

  function apply() { onChange(local) }

  // "Limpar" volta ao padrão (mês atual). Para ver outros períodos, ajuste/esvazie as datas e clique em Filtrar.
  function clear() {
    const reset: MultasFilter = getCurrentMonthRange()
    setLocal(reset)
    onChange(reset)
  }

  const hasFilters = Object.entries(local).some(([k, v]) => !!v && k !== 'dateFrom' && k !== 'dateTo') ||
    local.dateFrom !== getCurrentMonthRange().dateFrom || local.dateTo !== getCurrentMonthRange().dateTo

  return (
    <div className="rounded-xl border border-[hsl(222,45%,14%)] bg-gradient-to-br from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)] dark:border-sidebar-border p-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-white/60 font-medium">AIT</label>
          <Input
            placeholder="Buscar AIT..."
            value={local.ait ?? ''}
            onChange={e => setLocal(p => ({ ...p, ait: e.target.value }))}
            className="h-9 w-28"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-white/60 font-medium">Placa</label>
          <Input
            placeholder="AAA0000"
            value={local.placa ?? ''}
            onChange={e => setLocal(p => ({ ...p, placa: e.target.value.toUpperCase() }))}
            className="h-9 w-28"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-white/60 font-medium">Unidade</label>
          <Select value={local.unidade ?? ''} onValueChange={v => setLocal(p => ({ ...p, unidade: v || undefined }))}>
            <SelectTrigger className="h-9 w-44">
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todas</SelectItem>
              <SelectItem value="__sem_unidade__">⚠️ Sem unidade</SelectItem>
              {unidades.map(u => (
                <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-white/60 font-medium">Status</label>
          <Select value={local.status ?? ''} onValueChange={handleStatusChange}>
            <SelectTrigger className="h-9 w-40">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {STATUS_OPTIONS.filter(o => !(o as { adminOnly?: boolean }).adminOnly || role === 'admin').map(o => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {local.status === 'cobrar_ambev' && (
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/60 font-medium">Mês OC</label>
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
            <label className="text-xs text-white/60 font-medium">Colaborador</label>
            <Input
              placeholder="Nome do colaborador..."
              value={local.colaborador ?? ''}
              onChange={e => setLocal(p => ({ ...p, colaborador: e.target.value }))}
              className="h-9 w-44"
            />
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label className="text-xs text-white/60 font-medium">Cobertura Ambev</label>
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
          <label className="text-xs text-white/60 font-medium">De</label>
          <Input
            type="date"
            value={local.dateFrom ?? ''}
            onChange={e => setLocal(p => ({ ...p, dateFrom: e.target.value || undefined }))}
            className="h-9 w-36"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-white/60 font-medium">Até</label>
          <Input
            type="date"
            value={local.dateTo ?? ''}
            onChange={e => setLocal(p => ({ ...p, dateTo: e.target.value || undefined }))}
            className="h-9 w-36"
          />
        </div>

        {/* Chip de motivo — só aparece quando vem do Dashboard */}
        {local.descricao && (
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/60 font-medium">Motivo</label>
            <div className="flex items-center gap-1.5 h-9 px-3 rounded-md bg-white/15 border border-white/20 text-white text-sm">
              <span className="font-mono font-semibold">{local.descricao}</span>
              <button
                onClick={() => setLocal(p => ({ ...p, descricao: undefined }))}
                className="ml-1 text-white/60 hover:text-white transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex items-end gap-2">
          <Button onClick={apply} size="sm" className="h-9 gap-2">
            <Search className="h-4 w-4" />
            Buscar
          </Button>
          {hasFilters && (
            <Button onClick={clear} size="sm" variant="ghost" className="h-9 gap-2 text-white/70 hover:text-white hover:bg-white/10">
              <X className="h-4 w-4" />
              Limpar
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
