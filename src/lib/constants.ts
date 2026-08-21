export const STATUS_OPTIONS = [
  { value: 'pendente',       label: 'Pendente',        color: 'yellow'  },
  { value: 'cobrar_ambev',   label: 'Cobrar Ambev',    color: 'blue'    },
  { value: 'cobrar_equipe',  label: 'Cobrar Equipe',   color: 'orange'  },
  { value: 'absorvida',      label: 'Absorvida',       color: 'green'   },
  { value: 'em_analise',     label: 'Em Análise',      color: 'purple'  },
  { value: 'arquivada',      label: 'Arquivada',       color: 'gray', adminOnly: true },
] as const

export type StatusValue = (typeof STATUS_OPTIONS)[number]['value']

// Nomes de coluna (normalizados, sem acento) no multas.xlsx (Smartech)
// Lidos por NOME — resistente a mudança de posição/quantidade de colunas entre exportações
export const MULTAS_COL = {
  PAGO:       'PAGO',
  PLACA:      'PLACA',
  AIT:        'AIT',
  ORIGINARIA: 'ORIGINARIA',
  DATA:       'DATA',
  LOCAL:      'LOCAL',
  MUNICIPIO:  'MUNICIPIO',
  UF:         'UF',
  DESCRICAO:  'DESCRICAO',
  VALOR:      'VALOR',
  URL_BOLETO: 'URL BOLETO',
  URL_NP:     'URL NP',
  DESCONTO_SNE: 'DESCONTO SNE',
} as const

// Nomes de coluna no notificacoes.xlsx (Smartech) — mesma lógica, URL NA em vez de URL NP
export const NOTIF_COL = {
  PAGO:       'PAGO',
  PLACA:      'PLACA',
  AIT:        'AIT',
  ORIGINARIA: 'ORIGINARIA',
  DATA:       'DATA',
  LOCAL:      'LOCAL',
  MUNICIPIO:  'MUNICIPIO',
  UF:         'UF',
  DESCRICAO:  'DESCRICAO',
  VALOR:      'VALOR',
  URL_BOLETO: 'URL BOLETO',
  URL_NP:     'URL NA',
  DESCONTO_SNE: 'DESCONTO SNE',
} as const

// Índices 0-based para placas_MM_AAAA.xlsx (PLACA, FILIAL)
export const PLACAS_COL = {
  PLACA:  0,
  FILIAL: 1,
} as const

export const PAGE_SIZE = 50
