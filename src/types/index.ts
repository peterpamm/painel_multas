export interface Multa {
  id: string
  ait: string
  unidade: string | null
  placa: string
  data_infracao: string | null
  valor: number
  descricao: string | null
  municipio: string | null
  uf: string | null
  local_infracao: string | null
  pago: boolean
  url_boleto: string | null
  url_np: string | null
  originaria: string | null
  desconto_sne: string | null
  tipo: 'multa' | 'notificacao'
  status: string
  importacao_id: string | null
  unidade_origem: string | null
  motorista_sugerido: string | null
  created_at: string
  updated_at: string
}

export interface Tratativa {
  id: string
  multa_ait: string
  status_anterior: string
  status_novo: string
  observacao: string | null
  usuario_id: string | null
  usuario_email: string | null
  mes_oc: string | null
  colaborador: string | null
  unidade_anterior: string | null
  unidade_nova: string | null
  created_at: string
}

export interface Importacao {
  id: string
  usuario_id: string | null
  arquivo_nome: string
  total_linhas: number
  novas: number
  ignoradas: number
  created_at: string
}

export interface Unidade {
  id: string
  nome: string
  codigo: string
}

export interface DashboardStats {
  total: number
  total_valor: number
  by_status: Array<{ status: string; count: number; valor: number }>
  by_unidade?: Array<{ unidade: string | null; total: number; pendentes: number; valor_total: number }>
}

export interface MultasFilter {
  unidade?: string
  placa?: string
  ait?: string
  status?: string
  dateFrom?: string
  dateTo?: string
  mes_oc?: string
  colaborador?: string
  cobertura_ambev?: 'paga' | 'validacao' | 'nao_paga'
  descricao?: string   // código da infração, ex: "71850"
}
