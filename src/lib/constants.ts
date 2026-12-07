export const STATUS_OPTIONS = [
  { value: 'pendente',       label: 'Pendente',        color: 'yellow'  },
  { value: 'cobrar_ambev',   label: 'Cobrar Ambev',    color: 'blue'    },
  { value: 'cobrar_equipe',  label: 'Cobrar Equipe',   color: 'orange'  },
  { value: 'absorvida',      label: 'Absorvida',       color: 'red'     },
  { value: 'em_analise',     label: 'Em Análise',      color: 'purple'  },
  { value: 'cobrar_frete',   label: 'Cobrar Frete',    color: 'teal'   },
  { value: 'arquivada',      label: 'Arquivada',       color: 'gray', adminOnly: true },
] as const

export type StatusValue = (typeof STATUS_OPTIONS)[number]['value']

// Nomes de coluna (normalizados, sem acento) nos exports do Smartech.
// Lidos por NOME — resistente a mudança de posição/quantidade de colunas entre exportações.
// Layout novo (a partir de 12/2026): os arquivos têm cabeçalhos repetidos (PAGO, PAPEL, MOTORISTA,
// STATUS BOLETO...). Sufixo "#N" escolhe a N-ésima ocorrência (ex: 'PAGO#1' = primeira coluna PAGO).

// multas-transito.xlsx
export const MULTAS_COL = {
  PAGO:       'PAGO#1',
  PAGO_CONF:  'CONFIRMADO COMO PAGO',
  PLACA:      'PLACA',
  AIT:        'AIT',
  ORIGINARIA: 'ORIGINARIA',
  DATA:       'DATA',
  LOCAL:      'ENDERECO',
  MUNICIPIO:  'MUNICIPIO',
  UF:         'UF',
  CODIGO:     'CODIGO DA INFRACAO',
  DESCRICAO:  'DESCRICAO',
  VALOR:      'VALOR',
  URL_BOLETO: 'BOLETO URL',
  URL_NP:     'DOCUMENTO URL',
  DESCONTO_SNE: 'STATUS BOLETO#2', // ex: "Baixar Boleto 40", "Solicitar", "Indisponível SNE"
} as const

// notificacao.xlsx
export const NOTIF_COL = {
  PAGO:       'PAGO#1',
  PAGO_CONF:  'ANOTADO COMO PAGO',
  PLACA:      'PLACA',
  AIT:        'AIT',
  ORIGINARIA: 'ORIGINARIA',
  DATA:       'DATA',
  LOCAL:      'ENDERECO',
  MUNICIPIO:  'MUNICIPIO',
  UF:         'UF',
  CODIGO:     'CODIGO DA INFRACAO',
  DESCRICAO:  'DESCRICAO',
  VALOR:      'VALOR',
  URL_BOLETO: 'URL BOLETO',
  URL_NP:     'DOCUMENTO URL',
  DESCONTO_SNE: 'DESCONTO SNE', // ex: "40%"
} as const

// Índices 0-based para placas_MM_AAAA.xlsx (PLACA, FILIAL)
export const PLACAS_COL = {
  PLACA:  0,
  FILIAL: 1,
} as const

export const PAGE_SIZE = 50
