import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '@/lib/utils'
import { STATUS_OPTIONS } from '@/lib/constants'

const CHART_COLORS: Record<string, string> = {
  pendente:      '#EAB308',
  cobrar_ambev:  '#3B82F6',
  cobrar_equipe: '#F97316',
  absorvida:     '#22C55E',
  em_analise:    '#A855F7',
}

interface StatusChartProps {
  data: Array<{ status: string; count: number; valor: number }>
}

export function StatusChart({ data }: StatusChartProps) {
  const chartData = data.map(d => ({
    name: STATUS_OPTIONS.find(o => o.value === d.status)?.label ?? d.status,
    value: d.count,
    valor: d.valor,
    fill: CHART_COLORS[d.status] ?? '#6B7280',
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={3}
        >
          {chartData.map((entry, i) => (
            <Cell key={i} fill={entry.fill} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value: number, name: string, props: { payload: { valor: number } }) => [
            `${value} multas — ${formatCurrency(props.payload.valor)}`,
            name,
          ]}
        />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  )
}
