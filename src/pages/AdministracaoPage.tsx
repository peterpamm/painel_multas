import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Toaster } from '@/components/ui/toaster'
import { useToast } from '@/components/ui/use-toast'
import type { Unidade } from '@/types'

export function AdministracaoPage() {
  const { toast } = useToast()
  const [unidades, setUnidades] = useState<Unidade[]>([])
  const [novaUnidadeNome, setNovaUnidadeNome] = useState('')
  const [novaUnidadeCodigo, setNovaUnidadeCodigo] = useState('')
  const [openUnidade, setOpenUnidade] = useState(false)

  // Novo usuário
  const [novoEmail, setNovoEmail] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [novoRole, setNovoRole] = useState<'admin' | 'unidade'>('unidade')
  const [novoUnidade, setNovoUnidade] = useState('')
  const [openUser, setOpenUser] = useState(false)
  const [savingUser, setSavingUser] = useState(false)

  async function loadUnidades() {
    const { data } = await supabase.from('unidades').select('*').order('nome')
    setUnidades((data as Unidade[]) ?? [])
  }

  useEffect(() => { loadUnidades() }, [])

  async function handleAddUnidade() {
    if (!novaUnidadeNome || !novaUnidadeCodigo) return
    const { error } = await supabase.from('unidades').insert({ nome: novaUnidadeNome, codigo: novaUnidadeCodigo })
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' })
    } else {
      setNovaUnidadeNome('')
      setNovaUnidadeCodigo('')
      setOpenUnidade(false)
      loadUnidades()
      toast({ title: 'Unidade criada com sucesso' })
    }
  }

  async function handleDeleteUnidade(id: string) {
    await supabase.from('unidades').delete().eq('id', id)
    loadUnidades()
  }

  async function handleAddUser() {
    setSavingUser(true)
    const { error } = await supabase.functions.invoke('manage-users', {
      body: {
        action: 'create',
        email: novoEmail,
        password: novaSenha,
        role: novoRole,
        unidade: novoRole === 'unidade' ? novoUnidade : undefined,
      },
    })
    setSavingUser(false)
    if (error) {
      toast({ title: 'Erro ao criar usuário', description: 'Verifique se a Edge Function está implantada.', variant: 'destructive' })
    } else {
      setNovoEmail('')
      setNovaSenha('')
      setNovoUnidade('')
      setOpenUser(false)
      toast({ title: 'Usuário criado com sucesso' })
    }
  }

  return (
    <>
      <Tabs defaultValue="unidades">
        <TabsList>
          <TabsTrigger value="unidades">Unidades</TabsTrigger>
          <TabsTrigger value="usuarios">Usuários</TabsTrigger>
        </TabsList>

        <TabsContent value="unidades" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">{unidades.length} unidades cadastradas</p>
            <Dialog open={openUnidade} onOpenChange={setOpenUnidade}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-2"><Plus className="h-4 w-4" />Nova unidade</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Nova unidade</DialogTitle></DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input value={novaUnidadeNome} onChange={e => setNovaUnidadeNome(e.target.value)} placeholder="Ex: CDD Cascavel" />
                  </div>
                  <div className="space-y-2">
                    <Label>Código (exato como aparece nas planilhas)</Label>
                    <Input value={novaUnidadeCodigo} onChange={e => setNovaUnidadeCodigo(e.target.value.toUpperCase())} placeholder="CDD CASCAVEL" />
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={handleAddUnidade}>Salvar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unidades.map(u => (
                    <TableRow key={u.id}>
                      <TableCell>{u.nome}</TableCell>
                      <TableCell className="font-mono text-xs">{u.codigo}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeleteUnidade(u.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="usuarios" className="space-y-4 mt-4">
          <div className="flex justify-end">
            <Dialog open={openUser} onOpenChange={setOpenUser}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-2"><Plus className="h-4 w-4" />Novo usuário</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Novo usuário</DialogTitle></DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label>E-mail</Label>
                    <Input type="email" value={novoEmail} onChange={e => setNovoEmail(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Senha inicial</Label>
                    <Input type="password" value={novaSenha} onChange={e => setNovaSenha(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Perfil</Label>
                    <Select value={novoRole} onValueChange={v => setNovoRole(v as 'admin' | 'unidade')}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Administrador</SelectItem>
                        <SelectItem value="unidade">Unidade</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {novoRole === 'unidade' && (
                    <div className="space-y-2">
                      <Label>Unidade</Label>
                      <Select value={novoUnidade} onValueChange={setNovoUnidade}>
                        <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                        <SelectContent>
                          {unidades.map(u => <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button onClick={handleAddUser} disabled={savingUser}>
                    {savingUser ? 'Criando...' : 'Criar usuário'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">Usuários</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                A listagem de usuários requer a Edge Function <code className="font-mono">manage-users</code>.
                Consulte o SQL e instruções de deploy no README do projeto.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <Toaster />
    </>
  )
}
