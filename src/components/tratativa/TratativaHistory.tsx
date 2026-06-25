import { ArrowRight, ArrowRightLeft, User } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/multas/StatusBadge'
import { formatDate } from '@/lib/utils'
import type { Tratativa } from '@/types'

interface TratativaHistoryProps {
  data: Tratativa[]
  loading: boolean
}

function formatDateTime(ts: string) {
  const d = new Date(ts)
  return `${formatDate(d.toISOString().split('T')[0])} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

function formatMesOc(mes: string) {
  const [year, month] = mes.split('-')
  const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
  return `${meses[parseInt(month) - 1]}/${year}`
}

export function TratativaHistory({ data, loading }: TratativaHistoryProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
      </div>
    )
  }

  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma tratativa registrada.</p>
  }

  return (
    <div className="space-y-3">
      {data.map(t => (
        <div key={t.id} className="rounded-md border p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <StatusBadge status={t.status_anterior} />
            <ArrowRight className="h-3 w-3 text-muted-foreground" />
            <StatusBadge status={t.status_novo} />
            <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(t.created_at)}</span>
          </div>

          {t.unidade_anterior && t.unidade_nova && (
            <p className="text-xs text-purple-700 font-medium flex items-center gap-1">
              <ArrowRightLeft className="h-3 w-3" />
              Transferida de {t.unidade_anterior} para {t.unidade_nova}
            </p>
          )}
          {t.mes_oc && (
            <p className="text-xs text-blue-600 font-medium">OC: {formatMesOc(t.mes_oc)}</p>
          )}
          {t.colaborador && (
            <p className="text-xs text-orange-600 font-medium">Colaborador: {t.colaborador}</p>
          )}
          {t.observacao && (
            <p className="text-sm text-muted-foreground">{t.observacao}</p>
          )}

          {t.usuario_email && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <User className="h-3 w-3" />
              {t.usuario_email}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
