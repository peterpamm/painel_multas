import { useState } from 'react'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { STATUS_OPTIONS } from '@/lib/constants'
import { createTratativa } from '@/hooks/useTratativas'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/use-toast'
import { getCurrentMonth } from '@/lib/utils'

interface TratativaFormProps {
  multaAit: string
  currentStatus: string
  onSuccess: () => void
  motoristaSugerido?: string | null
}

export function TratativaForm({ multaAit, currentStatus, onSuccess, motoristaSugerido }: TratativaFormProps) {
  const { user, role } = useAuth()
  const { toast } = useToast()
  const [status, setStatus] = useState(currentStatus)
  const [obs, setObs] = useState('')
  const [mesOc, setMesOc] = useState('')
  const [colaborador, setColaborador] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (status === currentStatus && !obs.trim()) {
      toast({ title: 'Nenhuma alteração', description: 'Mude o status ou adicione uma observação.', variant: 'destructive' })
      return
    }
    if (status === 'cobrar_ambev' && !mesOc) {
      toast({ title: 'Campo obrigatório', description: 'Informe o mês de cobrança da OC.', variant: 'destructive' })
      return
    }
    if (status === 'cobrar_equipe' && !colaborador.trim()) {
      toast({ title: 'Campo obrigatório', description: 'Informe o nome do colaborador.', variant: 'destructive' })
      return
    }
    if (!user) return
    setLoading(true)
    const { error } = await createTratativa(
      multaAit, currentStatus, status, obs,
      user.id, user.email ?? '',
      status === 'cobrar_ambev' ? mesOc : undefined,
      status === 'cobrar_equipe' ? colaborador : undefined,
    )
    setLoading(false)
    if (error) {
      toast({ title: 'Erro ao salvar', description: error, variant: 'destructive' })
    } else {
      toast({ title: 'Tratativa salva', description: 'Status atualizado com sucesso.' })
      setObs('')
      setMesOc('')
      setColaborador('')
      onSuccess()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Novo status</Label>
        <Select
          value={status}
          onValueChange={v => {
            setStatus(v)
            if (v === 'cobrar_ambev' && !mesOc) setMesOc(getCurrentMonth())
            if (v === 'cobrar_equipe' && !colaborador && motoristaSugerido) setColaborador(motoristaSugerido)
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.filter(o => !(o as { adminOnly?: boolean }).adminOnly || role === 'admin').map(o => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {status === 'cobrar_ambev' && (
        <div className="space-y-2">
          <Label>
            Mês de cobrança na OC <span className="text-destructive">*</span>
          </Label>
          <Input
            type="month"
            value={mesOc}
            onChange={e => setMesOc(e.target.value)}
            className="w-48"
          />
          <p className="text-xs text-muted-foreground">Em qual mês essa multa foi incluída na cobrança de outros custos?</p>
        </div>
      )}

      {status === 'cobrar_equipe' && (
        <div className="space-y-2">
          <Label>
            Colaborador a descontar <span className="text-destructive">*</span>
          </Label>
          <Input
            placeholder="Nome completo do colaborador"
            value={colaborador}
            onChange={e => setColaborador(e.target.value)}
          />
          {motoristaSugerido && (
            <p className="text-xs text-blue-600 flex items-center gap-1">
              <Info className="h-3 w-3 shrink-0" />
              Sugestão pelo checklist de pré-rota: <strong>{motoristaSugerido}</strong> — confirme antes de salvar.
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label>Observação</Label>
        <Textarea
          placeholder="Descreva a tratativa realizada..."
          value={obs}
          onChange={e => setObs(e.target.value)}
          rows={3}
        />
      </div>

      <Button type="submit" disabled={loading} className="w-full">
        {loading ? 'Salvando...' : 'Salvar tratativa'}
      </Button>
    </form>
  )
}
