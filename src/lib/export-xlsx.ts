import * as XLSX from 'xlsx'
import type { Multa } from '@/types'
import { STATUS_OPTIONS } from './constants'
import { formatDate } from './utils'

export function exportMultasToXlsx(rows: Multa[], filename = 'multas.xlsx') {
  const data = rows.map(m => ({
    AIT: m.ait,
    Tipo: m.tipo === 'notificacao' ? 'Notificação' : 'Multa',
    Unidade: m.unidade ?? '',
    Placa: m.placa,
    'Data Infração': formatDate(m.data_infracao),
    Valor: m.valor,
    Status: STATUS_OPTIONS.find(o => o.value === m.status)?.label ?? m.status,
    Município: m.municipio ?? '',
    UF: m.uf ?? '',
    Local: m.local_infracao ?? '',
    Descrição: m.descricao ?? '',
    'Desconto SNE': m.desconto_sne ?? '',
    Originária: m.originaria ?? '',
    Pago: m.pago ? 'Sim' : 'Não',
    'Motorista (Checklist)': m.motorista_sugerido ?? '',
  }))

  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Multas')
  XLSX.writeFile(wb, filename)
}
