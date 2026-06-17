import { useState } from 'react'
import { Car, ArrowRightLeft } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/context/AuthContext'
import { useFrotaAtual, useMovimentacoes } from '@/hooks/usePlacas'
import { useUnidades } from '@/hooks/useUnidades'

function formatCompetencia(comp: string): string {
  const [year, month] = comp.split('-')
  return `${month}/${year}`
}

export function PlacasPage() {
  const { role, unidade: userUnidade } = useAuth()
  const isAdmin = role === 'admin'

  const { unidades } = useUnidades()
  const [filtroUnidade, setFiltroUnidade] = useState<string>('all')

  const unidadeFiltrada = isAdmin
    ? (filtroUnidade === 'all' ? null : filtroUnidade)
    : userUnidade

  const { data: frota, loading: loadingFrota } = useFrotaAtual(unidadeFiltrada)
  const { data: movs, loading: loadingMovs } = useMovimentacoes(unidadeFiltrada)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Placas</h1>
          <p className="text-sm text-muted-foreground">Frota e movimentações da operação</p>
        </div>

        {isAdmin && (
          <Select value={filtroUnidade} onValueChange={setFiltroUnidade}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Todas as unidades" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as unidades</SelectItem>
              {unidades.map(u => (
                <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <Tabs defaultValue="frota">
        <TabsList>
          <TabsTrigger value="frota" className="flex items-center gap-2">
            <Car className="h-4 w-4" />
            Frota Atual
            {!loadingFrota && (
              <span className="ml-1 text-xs text-muted-foreground">({frota.length})</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="movimentacoes" className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" />
            Movimentações
            {!loadingMovs && (
              <span className="ml-1 text-xs text-muted-foreground">({movs.length})</span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="frota" className="mt-4">
          <div className="rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium text-xs">Placa</th>
                  {(isAdmin && filtroUnidade === 'all') && (
                    <th className="text-left p-3 font-medium text-xs">Unidade</th>
                  )}
                  <th className="text-left p-3 font-medium text-xs">Desde</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingFrota ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td className="p-3"><Skeleton className="h-4 w-24" /></td>
                      {(isAdmin && filtroUnidade === 'all') && (
                        <td className="p-3"><Skeleton className="h-4 w-32" /></td>
                      )}
                      <td className="p-3"><Skeleton className="h-4 w-16" /></td>
                    </tr>
                  ))
                ) : frota.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="p-6 text-center text-muted-foreground text-xs">
                      Nenhuma placa encontrada
                    </td>
                  </tr>
                ) : (
                  frota.map(row => (
                    <tr key={`${row.placa}-${row.unidade}`} className="hover:bg-muted/30">
                      <td className="p-3 font-mono font-medium">{row.placa}</td>
                      {(isAdmin && filtroUnidade === 'all') && (
                        <td className="p-3 text-muted-foreground">{row.unidade}</td>
                      )}
                      <td className="p-3 text-muted-foreground">{formatCompetencia(row.competencia)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="movimentacoes" className="mt-4">
          <div className="rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium text-xs">Competência</th>
                  <th className="text-left p-3 font-medium text-xs">Placa</th>
                  <th className="text-left p-3 font-medium text-xs">Tipo</th>
                  <th className="text-left p-3 font-medium text-xs">De</th>
                  <th className="text-left p-3 font-medium text-xs">Para</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingMovs ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 5 }).map((_, j) => (
                        <td key={j} className="p-3"><Skeleton className="h-4 w-20" /></td>
                      ))}
                    </tr>
                  ))
                ) : movs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-muted-foreground text-xs">
                      Nenhuma movimentação encontrada
                    </td>
                  </tr>
                ) : (
                  movs.map((m, i) => (
                    <tr key={i} className="hover:bg-muted/30">
                      <td className="p-3 text-muted-foreground">{formatCompetencia(m.competencia)}</td>
                      <td className="p-3 font-mono font-medium">{m.placa}</td>
                      <td className="p-3">
                        <MovBadge tipo={m.tipo} />
                      </td>
                      <td className="p-3 text-muted-foreground">{m.unidade_anterior ?? '—'}</td>
                      <td className="p-3">{m.unidade_nova}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function MovBadge({ tipo }: { tipo: 'entrada' | 'transferencia' }) {
  if (tipo === 'entrada') {
    return <Badge className="bg-green-100 text-green-800 hover:bg-green-100 text-xs">Entrada</Badge>
  }
  return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100 text-xs">Transferência</Badge>
}
