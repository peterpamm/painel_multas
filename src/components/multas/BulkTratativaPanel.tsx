import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { STATUS_OPTIONS } from '@/lib/constants'
import { createTratativasBulk } from '@/hooks/useTratativas'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/use-toast'
import { getCurrentMonth } from '@/lib/utils'

interface BulkTratativaPanelProps {
  aits: string[]
  onClear: () => void
  onSuccess: () => void
}

export function BulkTratativaPanel({ aits, onClear, onSuccess }: BulkTratativaPanelProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [status, setStatus] = useState('')
  const [obs, setObs] = useState('')
  const [mesOc, setMesOc] = useState('')
  const [colaborador, setColaborador] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const statusLabel = STATUS_OPTIONS.find(o => o.value === status)?.label ?? status

  function handleOpenConfirm(e: React.FormEvent) {
    e.preventDefault()
    if (!status) {
      toast({ title: 'Selecione um status', variant: 'destructive' })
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
    setConfirmOpen(true)
  }

  async function handleConfirm() {
    if (!user) return
    setLoading(true)
    const { error } = await createTratativasBulk(
      aits, status, obs,
      user.id, user.email ?? '',
      status === 'cobrar_ambev' ? mesOc : undefined,
      status === 'cobrar_equipe' ? colaborador : undefined,
    )
    setLoading(false)
    setConfirmOpen(false)
    if (error) {
      toast({ title: 'Erro ao salvar', description: error, variant: 'destructive' })
    } else {
      toast({ title: 'Tratativa em massa salva', description: `${aits.length} multas atualizadas com sucesso.` })
      onSuccess()
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{aits.length} multas selecionadas</CardTitle>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClear}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleOpenConfirm} className="space-y-4">
            <div className="space-y-2">
              <Label>Novo status</Label>
              <Select
                value={status}
                onValueChange={v => {
                  setStatus(v)
                  if (v === 'cobrar_ambev' && !mesOc) setMesOc(getCurrentMonth())
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(o => (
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
              </div>
            )}

            <div className="space-y-2">
              <Label>Observação</Label>
              <Textarea
                placeholder="Descreva a tratativa realizada (aplicada a todas as multas selecionadas)..."
                value={obs}
                onChange={e => setObs(e.target.value)}
                rows={3}
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              Aplicar tratativa em massa
            </Button>
          </form>
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar tratativa em massa</DialogTitle>
            <DialogDescription>
              Isso vai alterar o status de <strong>{aits.length} multas</strong> para <strong>{statusLabel}</strong>.
              Essa ação não pode ser desfeita automaticamente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm} disabled={loading}>
              {loading ? 'Aplicando...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
