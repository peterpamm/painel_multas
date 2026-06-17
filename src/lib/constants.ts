export const STATUS_OPTIONS = [
  { value: 'pendente',       label: 'Pendente',        color: 'yellow'  },
  { value: 'cobrar_ambev',   label: 'Cobrar Ambev',    color: 'blue'    },
  { value: 'cobrar_equipe',  label: 'Cobrar Equipe',   color: 'orange'  },
  { value: 'absorvida',      label: 'Absorvida',       color: 'green'   },
  { value: 'em_analise',     label: 'Em Análise',      color: 'purple'  },
] as const

export type StatusValue = (typeof STATUS_OPTIONS)[number]['value']

// Índices 0-based das colunas no multas.xlsx (Smartech)
export const MULTAS_COL = {
  PAGO:          4,   // E
  FROTA:         12,  // M  → unidade
  PLACA:         13,  // N
  AIT:           15,  // P
  ORIGINARIA:    17,  // R
  DATA:          18,  // S  (serial Excel)
  LOCAL:         20,  // U
  MUNICIPIO:     21,  // V
  UF:            22,  // W
  DESCRICAO:     23,  // X
  VALOR:         24,  // Y
  URL_BOLETO:    28,  // AC
  URL_NP:        29,  // AD
} as const

// Índices 0-based das colunas no notificacoes.xlsx (Smartech)
export const NOTIF_COL = {
  PAGO:       2,   // C
  FROTA:      12,  // M  → unidade
  PLACA:      13,  // N
  AIT:        15,  // P
  ORIGINARIA: 16,  // Q
  DATA:       17,  // R  (serial Excel)
  LOCAL:      19,  // T
  MUNICIPIO:  20,  // U
  UF:         21,  // V
  DESCRICAO:  22,  // W
  VALOR:      25,  // Z
  URL_BOLETO: 29,  // AD
  URL_NP:     30,  // AE (URL NA)
} as const

// Índices 0-based para placas_MM_AAAA.xlsx (PLACA, FILIAL)
export const PLACAS_COL = {
  PLACA:  0,
  FILIAL: 1,
} as const

export const PAGE_SIZE = 50
