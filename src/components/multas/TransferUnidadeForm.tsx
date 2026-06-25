import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { transferirMulta } from '@/hooks/useTratativas'
import { useUnidades } from '@/hooks/useUnidades'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/use-toast'

interface TransferUnidadeFormProps {
  ait: string
  unidadeAtual: string | null
  onSuccess: () => void
}

export function TransferUnidadeForm({ ait, unidadeAtual, onSuccess }: TransferUnidadeFormProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const { unidades } = useUnidades()
  const [novaUnidade, setNovaUnidade] = useState('')
  const [obs, setObs] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  function handleOpenConfirm(e: React.FormEvent) {
    e.preventDefault()
    if (!novaUnidade) {
      toast({ title: 'Selecione a unidade de destino', variant: 'destructive' })
      return
    }
    if (novaUnidade === unidadeAtual) {
      toast({ title: 'Selecione uma unidade diferente da atual', variant: 'destructive' })
      return
    }
    setConfirmOpen(true)
  }

  async function handleConfirm() {
    if (!user) return
    setLoading(true)
    const { error } = await transferirMulta(ait, novaUnidade, obs, user.id, user.email ?? '')
    setLoading(false)
    setConfirmOpen(false)
    if (error) {
      toast({ title: 'Erro ao transferir', description: error, variant: 'destructive' })
    } else {
      toast({ title: 'Multa transferida', description: `Movida para ${novaUnidade}.` })
      setNovaUnidade('')
      setObs('')
      onSuccess()
    }
  }

  return (
    <>
      <form onSubmit={handleOpenConfirm} className="space-y-3">
        <div className="space-y-2">
          <Label>Unidade de destino</Label>
          <Select value={novaUnidade} onValueChange={setNovaUnidade}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione..." />
            </SelectTrigger>
            <SelectContent>
              {unidades.filter(u => u.codigo !== unidadeAtual).map(u => (
                <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Motivo (opcional)</Label>
          <Textarea
            placeholder="Ex: placa foi transferida de unidade no meio do mês, infração é anterior à mudança..."
            value={obs}
            onChange={e => setObs(e.target.value)}
            rows={2}
          />
        </div>

        <Button type="submit" variant="outline" disabled={loading} className="w-full">
          Transferir multa
        </Button>
      </form>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar transferência</DialogTitle>
            <DialogDescription>
              Transferir esta multa de <strong>{unidadeAtual ?? '—'}</strong> para <strong>{novaUnidade}</strong>?
              A base de placas não é alterada — isso afeta apenas esta multa específica. O histórico de
              tratativas já registrado pela unidade atual é mantido.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm} disabled={loading}>
              {loading ? 'Transferindo...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
