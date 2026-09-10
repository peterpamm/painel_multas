import { useNavigate } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCurrency } from '@/lib/utils'
import type { MotivoRow } from '@/hooks/useMotivosMultas'

interface MotivosMultasProps {
  data: MotivoRow[]
  loading: boolean
  unidadeFilter?: string
}

// Paleta de cores para as barras (vai ciclando)
const BAR_COLORS = [
  'bg-blue-500',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-purple-500',
  'bg-fuchsia-500',
  'bg-pink-500',
  'bg-rose-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-yellow-500',
  'bg-lime-500',
  'bg-emerald-500',
  'bg-teal-500',
  'bg-cyan-500',
  'bg-sky-500',
]

function shortDesc(descricao: string): string {
  // Remove o código do início (ex: "71850 - ") e trunca
  const withoutCode = descricao.replace(/^\d+\s*[-–]\s*/, '')
  // Capitaliza primeira letra e trunca
  const capitalized = withoutCode.charAt(0).toUpperCase() + withoutCode.slice(1).toLowerCase()
  return capitalized.length > 52 ? capitalized.slice(0, 52) + '…' : capitalized
}

export function MotivosMultas({ data, loading, unidadeFilter }: MotivosMultasProps) {
  const navigate = useNavigate()
  const maxCount = data[0]?.count ?? 1

  if (loading) {
    return (
      <div className="p-6 space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-4 w-40 shrink-0" />
            <Skeleton className="h-3 flex-1 rounded-full" />
            <Skeleton className="h-4 w-10 shrink-0" />
          </div>
        ))}
      </div>
    )
  }

  if (data.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-gray-400 dark:text-gray-500">
        Nenhum dado disponível
      </div>
    )
  }

  return (
    <div className="p-5 space-y-2.5">
      {data.map((row, i) => {
        const barWidth = Math.round((row.count / maxCount) * 100)
        const color = BAR_COLORS[i % BAR_COLORS.length]

        return (
          <button
            key={row.codigo}
            className="w-full text-left group"
            onClick={() => {
              // Navega para multas filtrado pela placa (usa a descricao como busca no AIT não tem, mas podemos filtrar via a própria listagem)
              const params = new URLSearchParams()
              if (unidadeFilter) params.set('unidade', unidadeFilter)
              // Não há filtro direto por descricao na MultasPage, então vamos apenas navegar com info
              navigate(`/multas?${params.toString()}`)
            }}
            title={`${row.descricao} — ${row.count} multas — ${formatCurrency(row.valor)}`}
          >
            <div className="flex items-center gap-2 mb-1">
              {/* Código da infração */}
              <span className="text-xs font-mono font-semibold text-gray-400 dark:text-gray-500 w-12 shrink-0">
                {row.codigo}
              </span>
              {/* Descrição curta */}
              <span className="text-xs text-gray-700 dark:text-gray-300 truncate flex-1 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                {shortDesc(row.descricao)}
              </span>
              {/* Quantidade e % */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  {row.count}
                </span>
                <span className="text-xs text-gray-400 dark:text-gray-500 w-8 text-right">
                  {row.pct}%
                </span>
              </div>
            </div>
            {/* Barra de progresso */}
            <div className="flex items-center gap-2">
              <div className="w-12 shrink-0" /> {/* espaçador alinhado com código */}
              <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-700/60 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${color} opacity-75 group-hover:opacity-100 transition-all duration-500`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>
              <span className="text-xs text-gray-400 dark:text-gray-500 w-20 text-right shrink-0 hidden sm:block">
                {formatCurrency(row.valor)}
              </span>
            </div>
          </button>
        )
      })}

      <p className="text-xs text-gray-400 dark:text-gray-500 pt-2 border-t border-gray-100 dark:border-gray-700/50">
        Top {data.length} motivos · {data.reduce((s, r) => s + r.count, 0)} de {Math.round(data.reduce((s, r) => s + r.count, 0) / (data[0]?.pct / 100 || 1))} multas no total
      </p>
    </div>
  )
}
