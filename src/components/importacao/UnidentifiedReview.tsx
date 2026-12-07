import { useMemo } from 'react'
import { LogOut, HelpCircle } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import type { ParsedMulta } from '@/lib/xlsx-parser'
import type { Unidade } from '@/types'

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
function fmtComp(comp: string) {
  const [y, m] = comp.split('-')
  return `${MESES[parseInt(m) - 1]}/${y}`
}

interface LastKnown { unidade: string; competencia: string }

interface Props {
  rows: ParsedMulta[]
  unidades: Unidade[]
  assignments: Record<string, string>
  onAssign: (placa: string, value: string) => void
  lastKnownUnits?: Map<string, LastKnown>
}

interface PlacaGroup {
  placa: string
  count: number
  competencias: string[]
  lastKnown?: LastKnown
}

const THEAD_CLASS = 'bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]'
const TH_CLASS = 'text-left px-3 py-2 text-xs font-semibold text-white/80 whitespace-nowrap'

export function UnidentifiedReview({ rows, unidades, assignments, onAssign, lastKnownUnits }: Props) {
  const groups = useMemo<PlacaGroup[]>(() => {
    const map = new Map<string, PlacaGroup>()
    for (const r of rows) {
      const existing = map.get(r.placa)
      const comp = r.data_infracao?.substring(0, 7) ?? null
      if (existing) {
        existing.count++
        if (comp && !existing.competencias.includes(comp)) existing.competencias.push(comp)
      } else {
        map.set(r.placa, {
          placa: r.placa,
          count: 1,
          competencias: comp ? [comp] : [],
          lastKnown: lastKnownUnits?.get(r.placa),
        })
      }
    }
    // Ordenar: primeiro as que saíram da operação, depois as desconhecidas
    return [...map.values()].sort((a, b) => {
      if (a.lastKnown && !b.lastKnown) return -1
      if (!a.lastKnown && b.lastKnown) return 1
      return b.count - a.count
    })
  }, [rows, lastKnownUnits])

  const saiuCount = groups.filter(g => g.lastKnown).length
  const desconhecidaCount = groups.filter(g => !g.lastKnown).length

  function renderGroup(g: PlacaGroup) {
    const current = assignments[g.placa] ?? ''
    const isExcluded = current === 'exclude'
    const lastNome = g.lastKnown
      ? unidades.find(u => u.codigo === g.lastKnown!.unidade)?.nome ?? g.lastKnown.unidade
      : null

    return (
      <tr key={g.placa} className={isExcluded ? 'opacity-40' : 'hover:bg-muted/20 transition-colors'}>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            {g.lastKnown
              ? <LogOut className="h-3.5 w-3.5 text-orange-500 shrink-0" />
              : <HelpCircle className="h-3.5 w-3.5 text-gray-400 shrink-0" />
            }
            <span className="font-mono font-medium text-sm">{g.placa}</span>
          </div>
          {g.lastKnown && (
            <div className="text-xs text-orange-600 dark:text-orange-400 mt-0.5 ml-5">
              Última vez: <span className="font-medium">{lastNome}</span> em {fmtComp(g.lastKnown.competencia)}
            </div>
          )}
        </td>
        <td className="px-3 py-2 text-center text-muted-foreground text-sm">{g.count}</td>
        <td className="px-3 py-2 text-xs text-muted-foreground">
          {g.competencias.sort().map(fmtComp).join(', ') || '—'}
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <Select value={current} onValueChange={v => onAssign(g.placa, v)}>
              <SelectTrigger className="h-8 text-xs w-44">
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
            {g.lastKnown && !current && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs shrink-0 border-orange-300 text-orange-700 hover:bg-orange-50 dark:border-orange-700 dark:text-orange-400 dark:hover:bg-orange-950/30"
                onClick={() => onAssign(g.placa, g.lastKnown!.unidade)}
              >
                Usar última
              </Button>
            )}
          </div>
        </td>
      </tr>
    )
  }

  return (
    <div className="rounded-xl border overflow-hidden bg-card">
      <div className="max-h-[480px] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className={`${THEAD_CLASS} sticky top-0 z-10`}>
            <tr>
              <th className={TH_CLASS}>Placa</th>
              <th className={`${TH_CLASS} text-center`}>Infrações</th>
              <th className={TH_CLASS}>Competências</th>
              <th className={TH_CLASS}>Atribuir unidade</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {/* Grupo 1: saíram da operação */}
            {saiuCount > 0 && (
              <>
                <tr className="bg-orange-50/60 dark:bg-orange-950/20">
                  <td colSpan={4} className="px-3 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400 flex items-center gap-1.5">
                    <LogOut className="h-3 w-3" />
                    Saíram da operação — estavam no histórico mas não aparecem no período atual ({saiuCount} placa{saiuCount > 1 ? 's' : ''})
                  </td>
                </tr>
                {groups.filter(g => g.lastKnown).map(renderGroup)}
              </>
            )}

            {/* Grupo 2: nunca vistas */}
            {desconhecidaCount > 0 && (
              <>
                <tr className="bg-gray-50/60 dark:bg-gray-800/30">
                  <td colSpan={4} className="px-3 py-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                    <HelpCircle className="h-3 w-3" />
                    Placas desconhecidas — nunca apareceram no histórico ({desconhecidaCount} placa{desconhecidaCount > 1 ? 's' : ''})
                  </td>
                </tr>
                {groups.filter(g => !g.lastKnown).map(renderGroup)}
              </>
            )}
          </tbody>
        </table>
      </div>
      <div className="px-3 py-2 bg-muted/20 text-xs text-muted-foreground border-t flex items-center justify-between">
        <span>{groups.length} placa{groups.length > 1 ? 's' : ''} · {rows.length} infração{rows.length > 1 ? 'ões' : ''}</span>
        <span>A unidade escolhida será aplicada a todas as infrações da placa</span>
      </div>
    </div>
  )
}
