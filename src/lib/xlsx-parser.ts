import * as XLSX from 'xlsx'
import { MULTAS_COL, NOTIF_COL } from './constants'
import { excelSerialToISO } from './utils'

export interface ParsedMulta {
  ait: string
  unidade: string | null
  placa: string
  data_infracao: string | null
  valor: number
  descricao: string
  municipio: string
  uf: string
  local_infracao: string
  pago: boolean
  url_boleto: string | null
  url_np: string | null
  originaria: string | null
  tipo: 'multa' | 'notificacao'
}

export interface ParseResult {
  rows: ParsedMulta[]
  skipped: number
  fileName: string
}

export interface ParsedPlacaRow {
  placa: string
  unidade: string
  competencia: string // YYYY-MM
}

function readBuffer(file: File): Promise<ArrayBuffer> {
  return file.arrayBuffer()
}

function parseSheet(buffer: ArrayBuffer): unknown[][] {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false })
  const ws = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true })
}

function toStr(v: unknown) { return String(v ?? '').trim() }
function toVal(v: unknown) {
  return typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')) || 0
}

export async function parseMultasXlsx(file: File): Promise<ParseResult> {
  const raw = parseSheet(await readBuffer(file))
  const C = MULTAS_COL
  const rows: ParsedMulta[] = []
  let skipped = 0

  for (let i = 1; i < raw.length; i++) {
    const r = raw[i]
    const ait = toStr(r[C.AIT])
    if (!ait || ait === 'undefined') { skipped++; continue }

    rows.push({
      ait,
      unidade:        null, // determinado via historico_placas
      placa:          toStr(r[C.PLACA]).toUpperCase(),
      data_infracao:  excelSerialToISO(r[C.DATA]),
      valor:          toVal(r[C.VALOR]),
      descricao:      toStr(r[C.DESCRICAO]),
      municipio:      toStr(r[C.MUNICIPIO]),
      uf:             toStr(r[C.UF]),
      local_infracao: toStr(r[C.LOCAL]),
      pago:           toStr(r[C.PAGO]).toUpperCase() === 'SIM',
      url_boleto:     toStr(r[C.URL_BOLETO]) || null,
      url_np:         toStr(r[C.URL_NP]) || null,
      originaria:     toStr(r[C.ORIGINARIA]) || null,
      tipo:           'multa',
    })
  }

  return { rows, skipped, fileName: file.name }
}

export async function parseNotificacoesXlsx(file: File): Promise<ParseResult> {
  const raw = parseSheet(await readBuffer(file))
  const C = NOTIF_COL
  const rows: ParsedMulta[] = []
  let skipped = 0

  for (let i = 1; i < raw.length; i++) {
    const r = raw[i]
    const ait = toStr(r[C.AIT])
    if (!ait || ait === 'undefined') { skipped++; continue }

    rows.push({
      ait,
      unidade:        null, // determinado via historico_placas
      placa:          toStr(r[C.PLACA]).toUpperCase(),
      data_infracao:  excelSerialToISO(r[C.DATA]),
      valor:          toVal(r[C.VALOR]),
      descricao:      toStr(r[C.DESCRICAO]),
      municipio:      toStr(r[C.MUNICIPIO]),
      uf:             toStr(r[C.UF]),
      local_infracao: toStr(r[C.LOCAL]),
      pago:           toStr(r[C.PAGO]).toUpperCase() === 'SIM',
      url_boleto:     toStr(r[C.URL_BOLETO]) || null,
      url_np:         toStr(r[C.URL_NP]) || null,
      originaria:     toStr(r[C.ORIGINARIA]) || null,
      tipo:           'notificacao',
    })
  }

  return { rows, skipped, fileName: file.name }
}

// Extrai competencia YYYY-MM do nome do arquivo (ex: placas_03_2026.xlsx → 2026-03)
export function extractCompetencia(filename: string): string | null {
  const match = filename.match(/placas_(\d{2})_(\d{4})/i)
  if (!match) return null
  return `${match[2]}-${match[1]}`
}

export interface ParsedCodAmbev {
  codigo: string
  validacao: string
}

// Lê pagamento_ambev.xlsx — colunas "Cod multa" e "Validação" (por nome)
export async function parseCodAmbevXlsx(file: File): Promise<ParsedCodAmbev[]> {
  const raw = parseSheet(await readBuffer(file))
  if (raw.length === 0) return []

  const headers = (raw[0] as unknown[]).map(h => toStr(h).toUpperCase())
  const codIdx = headers.findIndex(h => h.includes('COD') || h.includes('CÓD'))
  const valIdx = headers.findIndex(h => h.includes('VALID'))

  if (codIdx === -1 || valIdx === -1) {
    throw new Error('Colunas "Cod multa" e "Validação" não encontradas no arquivo.')
  }

  const result: ParsedCodAmbev[] = []
  for (const row of raw.slice(1)) {
    const rawCod = toStr((row as unknown[])[codIdx])
    const validacao = toStr((row as unknown[])[valIdx])
    if (!rawCod || !validacao) continue
    const match = rawCod.match(/^(\d+)/)
    if (!match) continue
    result.push({ codigo: match[1], validacao })
  }
  return result
}

// Lê por NOME de coluna (PLACA e FILIAL) — resistente a mudança de posição
export async function parsePlacasXlsx(file: File, competencia: string): Promise<ParsedPlacaRow[]> {
  const raw = parseSheet(await readBuffer(file))
  if (raw.length === 0) return []

  const headers = (raw[0] as unknown[]).map(h => toStr(h).toUpperCase())
  const placaIdx = headers.indexOf('PLACA')
  const filialIdx = headers.indexOf('FILIAL')

  if (placaIdx === -1 || filialIdx === -1) {
    throw new Error('Colunas PLACA e FILIAL não encontradas no arquivo.')
  }

  const result: ParsedPlacaRow[] = []
  for (const row of raw.slice(1)) {
    const placa   = toStr((row as unknown[])[placaIdx]).toUpperCase()
    const unidade = toStr((row as unknown[])[filialIdx])
    if (placa && unidade) result.push({ placa, unidade, competencia })
  }
  return result
}
