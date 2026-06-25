import { useState } from 'react'
import { X } from 'lucide-react'
import { useDashboard } from '@/hooks/useDashboard'
import { useFarolMensal } from '@/hooks/useFarolMensal'
import { useAuth } from '@/context/AuthContext'
import { StatCard } from '@/components/dashboard/StatCard'
import { StatusChart } from '@/components/dashboard/StatusChart'
import { FarolMensal } from '@/components/dashboard/FarolMensal'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency } from '@/lib/utils'
import { STATUS_OPTIONS } from '@/lib/constants'

export function DashboardPage() {
  const { role } = useAuth()
  const [unidadeFilter, setUnidadeFilter] = useState('')
  const [farolCobertura, setFarolCobertura] = useState('')
  const { data, loading } = useDashboard(unidadeFilter || undefined)
  const { data: farolData, loading: farolLoading } = useFarolMensal(farolCobertura || undefined, unidadeFilter || undefined)

  function getCount(status: string) {
    return data?.by_status?.find(b => b.status === status)?.count ?? 0
  }

  function getValor(status: string) {
    return data?.by_status?.find(b => b.status === status)?.valor ?? 0
  }

  return (
    <div className="space-y-6">
      {role === 'admin' && (
        <div className="flex items-center gap-2">
          <Input
            placeholder="Filtrar por unidade..."
            value={unidadeFilter}
            onChange={e => setUnidadeFilter(e.target.value)}
            className="w-64 h-9"
          />
          {unidadeFilter && (
            <Button variant="ghost" size="sm" className="h-9 px-2" onClick={() => setUnidadeFilter('')}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Total de multas"
          value={loading ? '...' : String(data?.total ?? 0)}
          loading={loading}
        />
        <StatCard
          title="Valor total"
          value={loading ? '...' : formatCurrency(data?.total_valor ?? 0)}
          loading={loading}
        />
        {STATUS_OPTIONS.map(opt => (
          <StatCard
            key={opt.value}
            title={opt.label}
            value={loading ? '...' : String(getCount(opt.value))}
            subtitle={loading ? undefined : formatCurrency(getValor(opt.value))}
            loading={loading}
          />
        ))}
      </div>

      {!loading && data && data.by_status?.length > 0 && (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="text-base">Distribuição por Status</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusChart data={data.by_status} />
          </CardContent>
        </Card>
      )}

      {role === 'admin' && !loading && data?.by_unidade && data.by_unidade.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Multas por Unidade</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Unidade</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Pendentes</TableHead>
                  <TableHead className="text-right">Valor Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.by_unidade.map((u, i) => (
                  <TableRow key={u.unidade ?? i}>
                    <TableCell className="font-medium">{u.unidade ?? '—'}</TableCell>
                    <TableCell className="text-right">{u.total}</TableCell>
                    <TableCell className="text-right">
                      <span className={u.pendentes > 0 ? 'text-yellow-600 font-medium' : 'text-muted-foreground'}>
                        {u.pendentes}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">{formatCurrency(u.valor_total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="text-base">Farol Mensal de Pendências</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Multas pendentes por unidade e mês da infração — ajuda a identificar retroativas
              </p>
            </div>
            <Select value={farolCobertura} onValueChange={setFarolCobertura}>
              <SelectTrigger className="h-9 w-48">
                <SelectValue placeholder="Cobertura Ambev: Todas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Cobertura Ambev: Todas</SelectItem>
                <SelectItem value="paga">Ambev paga</SelectItem>
                <SelectItem value="validacao">Somente c/ validação</SelectItem>
                <SelectItem value="nao_paga">Ambev não paga</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <FarolMensal data={farolData} loading={farolLoading} />
        </CardContent>
      </Card>
    </div>
  )
}
