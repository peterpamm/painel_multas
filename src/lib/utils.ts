import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value: number | null | undefined): string {
  if (value == null) return '—'
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const [year, month, day] = dateStr.split('-')
  return `${day}/${month}/${year}`
}

export function getCurrentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// Primeiro e último dia do mês atual (YYYY-MM-DD, data local)
export function getCurrentMonthRange(): { dateFrom: string; dateTo: string } {
  const d = new Date()
  const y = d.getFullYear()
  const m = d.getMonth()
  const pad = (n: number) => String(n).padStart(2, '0')
  const lastDay = new Date(y, m + 1, 0).getDate()
  return { dateFrom: `${y}-${pad(m + 1)}-01`, dateTo: `${y}-${pad(m + 1)}-${pad(lastDay)}` }
}

const MESES_EXTENSO = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

export function formatCompetenciaExtenso(competencia: string): string {
  const [year, month] = competencia.split('-')
  return `${MESES_EXTENSO[parseInt(month, 10) - 1]}/${year}`
}

export function excelSerialToISO(serial: unknown): string | null {
  if (!serial) return null

  // Se já for Date (openpyxl parseou)
  if (serial instanceof Date) {
    return serial.toISOString().split('T')[0]
  }

  // Se for string de data
  if (typeof serial === 'string') {
    const parsed = new Date(serial)
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0]
    }
  }

  // Se for número serial do Excel
  if (typeof serial === 'number' && serial >= 1) {
    const epoch = new Date(Date.UTC(1899, 11, 30))
    const date = new Date(epoch.getTime() + serial * 86400000)
    return date.toISOString().split('T')[0]
  }

  return null
}
