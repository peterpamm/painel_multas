import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { ParsedMulta } from '@/lib/xlsx-parser'

interface ImportPreviewTableProps {
  rows: ParsedMulta[]
  maxRows?: number
}

export function ImportPreviewTable({ rows, maxRows = 20 }: ImportPreviewTableProps) {
  const preview = rows.slice(0, maxRows)

  return (
    <div className="rounded-md border overflow-auto max-h-72">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>AIT</TableHead>
            <TableHead>Placa</TableHead>
            <TableHead>Unidade</TableHead>
            <TableHead>Data</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Município</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {preview.map((row, i) => (
            <TableRow key={i}>
              <TableCell className="font-mono text-xs">{row.ait}</TableCell>
              <TableCell className="font-mono">{row.placa}</TableCell>
              <TableCell className="text-xs">{row.unidade ?? <span className="text-muted-foreground italic">N/A</span>}</TableCell>
              <TableCell>{formatDate(row.data_infracao)}</TableCell>
              <TableCell>{formatCurrency(row.valor)}</TableCell>
              <TableCell className="text-xs">{row.municipio}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length > maxRows && (
        <p className="text-center text-xs text-muted-foreground py-2">
          Mostrando {maxRows} de {rows.length} linhas
        </p>
      )}
    </div>
  )
}
