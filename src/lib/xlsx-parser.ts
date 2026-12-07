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
  desconto_sne: string | null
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
// Aceita número, "260,32" e "1.467,35" (formato BR)
function toVal(v: unknown) {
  if (typeof v === 'number') return v
  const s = toStr(v)
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  return parseFloat(normalized) || 0
}

// Exports novos do Smartech trazem a data como texto "DD/MM/AAAA" (new Date() leria como MM/DD)
function toISODate(v: unknown): string | null {
  const m = toStr(v).match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : excelSerialToISO(v)
}

function isSim(v: unknown) { return toStr(v).toUpperCase() === 'SIM' }

// Remove acentos e normaliza maiúsculas — torna a comparação de nome de coluna resistente
// a "MUNICÍPIO" vs "MUNICIPIO", "ORIGINÁRIA" vs "ORIGINARIA", etc.
const DIACRITICS_RE = new RegExp('[̀-ͯ]', 'g')
function normalizeHeader(s: unknown): string {
  return toStr(s)
    .normalize('NFD')
    .replace(DIACRITICS_RE, '')
    .toUpperCase()
}

function buildHeaderIndex(headerRow: unknown[]): Record<string, number> {
  const map: Record<string, number> = {}
  const seen: Record<string, number> = {}
  headerRow.forEach((h, i) => {
    const key = normalizeHeader(h)
    if (!key) return
    seen[key] = (seen[key] ?? 0) + 1
    map[`${key}#${seen[key]}`] = i // N-ésima ocorrência (cabeçalhos repetidos)
    map[key] = i                   // sem sufixo: última ocorrência
  })
  return map
}

function resolveColumns<T extends Record<string, string>>(
  headerIndex: Record<string, number>,
  colNames: T,
): Record<keyof T, number> {
  const resolved = {} as Record<keyof T, number>
  const missing: string[] = []
  for (const key in colNames) {
    const idx = headerIndex[normalizeHeader(colNames[key])]
    if (idx === undefined) missing.push(colNames[key])
    else resolved[key] = idx
  }
  if (missing.length > 0) {
    throw new Error(`Coluna(s) não encontrada(s) no arquivo: ${missing.join(', ')}`)
  }
  return resolved
}

// O layout novo separa código e descrição; mantemos "CODIGO - Descrição" (formato usado pelo painel
// para agrupar motivos, filtrar por código e consultar a cobertura Ambev)
function buildDescricao(codigo: unknown, descricao: unknown): string {
  const cod = toStr(codigo)
  const desc = toStr(descricao)
  return cod && desc ? `${cod} - ${desc}` : desc || cod
}

async function parseInfracoesXlsx(
  file: File,
  colNames: typeof MULTAS_COL | typeof NOTIF_COL,
  tipo: 'multa' | 'notificacao',
): Promise<ParseResult> {
  const raw = parseSheet(await readBuffer(file))
  if (raw.length === 0) return { rows: [], skipped: 0, fileName: file.name }

  const headerIndex = buildHeaderIndex(raw[0] as unknown[])
  const C = resolveColumns(headerIndex, colNames)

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
      data_infracao:  toISODate(r[C.DATA]),
      valor:          toVal(r[C.VALOR]),
      descricao:      buildDescricao(r[C.CODIGO], r[C.DESCRICAO]),
      municipio:      toStr(r[C.MUNICIPIO]),
      uf:             toStr(r[C.UF]),
      local_infracao: toStr(r[C.LOCAL]),
      pago:           isSim(r[C.PAGO]) || isSim(r[C.PAGO_CONF]),
      url_boleto:     toStr(r[C.URL_BOLETO]) || null,
      url_np:         toStr(r[C.URL_NP]) || null,
      originaria:     toStr(r[C.ORIGINARIA]) || null,
      desconto_sne:   toStr(r[C.DESCONTO_SNE]) || null,
      tipo,
    })
  }

  return { rows, skipped, fileName: file.name }
}

export async function parseMultasXlsx(file: File): Promise<ParseResult> {
  return parseInfracoesXlsx(file, MULTAS_COL, 'multa')
}

export async function parseNotificacoesXlsx(file: File): Promise<ParseResult> {
  return parseInfracoesXlsx(file, NOTIF_COL, 'notificacao')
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

export interface ParsedChecklist {
  total: number
  driverMap: Map<string, string> // key: `${placa}|${YYYY-MM-DD}` → motorista
}

// Lê checklist de pré-rota — colunas PLACA, DATA, MOTORISTA (por nome)
// Constrói mapa em memória; nenhum dado de checklist vai para o Supabase.
export async function parseChecklistXlsx(file: File): Promise<ParsedChecklist> {
  const raw = parseSheet(await readBuffer(file))
  if (raw.length === 0) return { total: 0, driverMap: new Map() }

  const headerIndex = buildHeaderIndex(raw[0] as unknown[])
  const placaIdx    = headerIndex['PLACA']
  const dataIdx     = headerIndex['DATA']
  const motoristaIdx = headerIndex['MOTORISTA']

  const missing = [placaIdx === undefined && 'PLACA', dataIdx === undefined && 'DATA', motoristaIdx === undefined && 'MOTORISTA'].filter(Boolean)
  if (missing.length) throw new Error(`Coluna(s) não encontrada(s): ${missing.join(', ')}`)

  const driverMap = new Map<string, string>()
  let total = 0

  for (let i = 1; i < raw.length; i++) {
    const r = raw[i] as unknown[]
    const placa     = toStr(r[placaIdx]).toUpperCase()
    const motorista = toStr(r[motoristaIdx])
    if (!placa || !motorista) continue

    total++

    // DATA pode ser serial Excel (number) ou string DD/MM/YYYY
    const rawData = r[dataIdx]
    let dataISO: string | null = null
    if (typeof rawData === 'number') {
      dataISO = excelSerialToISO(rawData)
    } else {
      const s = toStr(rawData)
      const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
      dataISO = m ? `${m[3]}-${m[2]}-${m[1]}` : excelSerialToISO(s)
    }

    if (!dataISO) continue
    const key = `${placa}|${dataISO}`
    if (!driverMap.has(key)) driverMap.set(key, motorista)
  }

  return { total, driverMap }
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
