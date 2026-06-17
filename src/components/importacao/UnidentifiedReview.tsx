import { useMemo } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ParsedMulta } from '@/lib/xlsx-parser'
import type { Unidade } from '@/types'

interface Props {
  rows: ParsedMulta[]          // todos os não-identificados
  unidades: Unidade[]
  assignments: Record<string, string> // placa → unidade codigo | 'exclude'
  onAssign: (placa: string, value: string) => void
}

interface PlacaGroup {
  placa: string
  count: number
  competencias: string[]
}

export function UnidentifiedReview({ rows, unidades, assignments, onAssign }: Props) {
  const groups = useMemo<PlacaGroup[]>(() => {
    const map = new Map<string, PlacaGroup>()
    for (const r of rows) {
      const existing = map.get(r.placa)
      const comp = r.data_infracao?.substring(0, 7) ?? null
      if (existing) {
        existing.count++
        if (comp && !existing.competencias.includes(comp)) existing.competencias.push(comp)
      } else {
        map.set(r.placa, { placa: r.placa, count: 1, competencias: comp ? [comp] : [] })
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count)
  }, [rows])

  return (
    <div className="rounded-md border overflow-hidden">
      <div className="max-h-96 overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 sticky top-0 z-10">
            <tr>
              <th className="text-left p-2 font-medium text-xs">Placa</th>
              <th className="text-left p-2 font-medium text-xs text-center">Infrações</th>
              <th className="text-left p-2 font-medium text-xs">Competências</th>
              <th className="text-left p-2 font-medium text-xs w-60">Atribuir unidade</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {groups.map(g => {
              const current = assignments[g.placa] ?? ''
              const isExcluded = current === 'exclude'
              return (
                <tr key={g.placa} className={isExcluded ? 'opacity-40' : 'hover:bg-muted/30'}>
                  <td className="p-2 font-mono font-medium">{g.placa}</td>
                  <td className="p-2 text-center text-muted-foreground">{g.count}</td>
                  <td className="p-2 text-xs text-muted-foreground">
                    {g.competencias.sort().join(', ') || '—'}
                  </td>
                  <td className="p-2">
                    <Select value={current} onValueChange={v => onAssign(g.placa, v)}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {unidades.map(u => (
                          <SelectItem key={u.id} value={u.codigo} className="text-xs">
                            {u.nome}
                          </SelectItem>
                        ))}
                        <SelectItem value="exclude" className="text-xs text-muted-foreground border-t mt-1">
                          Não pertence à operação
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="px-3 py-2 bg-muted/30 text-xs text-muted-foreground border-t">
        {groups.length} placas · {rows.length} infrações · a unidade escolhida será aplicada a todas as infrações da placa
      </div>
    </div>
  )
}
