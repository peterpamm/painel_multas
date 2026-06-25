import { useMemo } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCompetenciaExtenso } from '@/lib/utils'
import type { FarolMensalRow } from '@/hooks/useFarolMensal'

interface FarolMensalProps {
  data: FarolMensalRow[]
  loading: boolean
}

export function FarolMensal({ data, loading }: FarolMensalProps) {
  const { unidades, competencias, lookup, totalPorUnidade, totalPorCompetencia, totalGeral } = useMemo(() => {
    const competenciasSet = new Set<string>()
    const unidadesSet = new Set<string>()
    const lookupMap = new Map<string, number>()

    for (const r of data) {
      competenciasSet.add(r.competencia)
      unidadesSet.add(r.unidade ?? '—')
      lookupMap.set(`${r.unidade ?? '—'}|${r.competencia}`, r.qtd)
    }

    const competenciasArr = [...competenciasSet].sort()
    const unidadesArr = [...unidadesSet].sort()

    const totalUnidade = new Map<string, number>()
    const totalCompetencia = new Map<string, number>()
    let geral = 0

    for (const u of unidadesArr) {
      let soma = 0
      for (const c of competenciasArr) {
        const qtd = lookupMap.get(`${u}|${c}`) ?? 0
        soma += qtd
        totalCompetencia.set(c, (totalCompetencia.get(c) ?? 0) + qtd)
      }
      totalUnidade.set(u, soma)
      geral += soma
    }

    return {
      unidades: unidadesArr,
      competencias: competenciasArr,
      lookup: lookupMap,
      totalPorUnidade: totalUnidade,
      totalPorCompetencia: totalCompetencia,
      totalGeral: geral,
    }
  }, [data])

  if (loading) {
    return <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
  }

  if (unidades.length === 0) {
    return <p className="text-sm text-muted-foreground p-4">Nenhuma multa pendente encontrada.</p>
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Unidade</TableHead>
            {competencias.map(c => (
              <TableHead key={c} className="text-right whitespace-nowrap">{formatCompetenciaExtenso(c)}</TableHead>
            ))}
            <TableHead className="text-right font-semibold">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {unidades.map(u => (
            <TableRow key={u}>
              <TableCell className="font-medium">{u}</TableCell>
              {competencias.map(c => {
                const qtd = lookup.get(`${u}|${c}`) ?? 0
                return (
                  <TableCell key={c} className="text-right">
                    <span className={qtd > 0 ? 'text-yellow-600 font-medium' : 'text-muted-foreground'}>
                      {qtd || '—'}
                    </span>
                  </TableCell>
                )
              })}
              <TableCell className="text-right font-semibold">{totalPorUnidade.get(u)}</TableCell>
            </TableRow>
          ))}
          <TableRow className="bg-muted/30">
            <TableCell className="font-semibold">Total</TableCell>
            {competencias.map(c => (
              <TableCell key={c} className="text-right font-semibold">{totalPorCompetencia.get(c)}</TableCell>
            ))}
            <TableCell className="text-right font-semibold">{totalGeral}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  )
}
