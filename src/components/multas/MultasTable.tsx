import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from './StatusBadge'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { PAGE_SIZE } from '@/lib/constants'
import type { Multa } from '@/types'

interface MultasTableProps {
  data: Multa[]
  total: number
  page: number
  loading: boolean
  onPageChange: (p: number) => void
  selectedAit?: string | null
  onSelect: (ait: string) => void
  selectedAits: Set<string>
  onToggleAit: (ait: string) => void
  onToggleAllOnPage: () => void
}

export function MultasTable({
  data, total, page, loading, onPageChange, selectedAit, onSelect,
  selectedAits, onToggleAit, onToggleAllOnPage,
}: MultasTableProps) {
  const totalPages = Math.ceil(total / PAGE_SIZE)
  const allOnPageSelected = data.length > 0 && data.every(m => selectedAits.has(m.ait))

  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={allOnPageSelected}
                  onChange={onToggleAllOnPage}
                  disabled={data.length === 0}
                />
              </TableHead>
              <TableHead>AIT</TableHead>
              <TableHead>Placa</TableHead>
              <TableHead>Unidade</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 10 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
              : data.length === 0
                ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      Nenhuma multa encontrada
                    </TableCell>
                  </TableRow>
                )
                : data.map(multa => (
                  <TableRow
                    key={multa.id}
                    className={cn(
                      'cursor-pointer',
                      selectedAit === multa.ait && 'bg-primary/10 hover:bg-primary/15',
                    )}
                    onClick={() => onSelect(multa.ait)}
                  >
                    <TableCell onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={selectedAits.has(multa.ait)}
                        onChange={() => onToggleAit(multa.ait)}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{multa.ait}</TableCell>
                    <TableCell className="font-mono">{multa.placa}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm">
                      {multa.unidade
                        ? multa.unidade
                        : <span className="text-orange-500 dark:text-orange-400 font-medium text-xs">⚠ Sem unidade</span>
                      }
                    </TableCell>
                    <TableCell>{formatDate(multa.data_infracao)}</TableCell>
                    <TableCell>{formatCurrency(multa.valor)}</TableCell>
                    <TableCell><StatusBadge status={multa.status} /></TableCell>
                  </TableRow>
                ))
            }
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} multa{total !== 1 ? 's' : ''} encontrada{total !== 1 ? 's' : ''}</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 0 || loading}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span>Pág. {page + 1} / {Math.max(1, totalPages)}</span>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages - 1 || loading}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
