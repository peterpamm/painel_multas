import { useEffect, useState } from 'react'
import { Plus, Trash2, Users, Building2, Shield, Settings, Pencil, Check, X } from 'lucide-react'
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

interface RegraAmbev {
  id: string
  codigo: string
  unidade: string
  validacao: string
}

const VALIDACAO_OPTIONS = [
  { value: 'OK', label: 'Ambev paga' },
  { value: 'SOMENTE COM VALIDAÇÃO', label: 'Somente com validação' },
]

export function AdministracaoPage() {
  const { toast } = useToast()
  const [unidades, setUnidades] = useState<Unidade[]>([])
  const [novaUnidadeNome, setNovaUnidadeNome] = useState('')
  const [novaUnidadeCodigo, setNovaUnidadeCodigo] = useState('')
  const [openUnidade, setOpenUnidade] = useState(false)

  const [novoEmail, setNovoEmail] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [novoRole, setNovoRole] = useState<'admin' | 'unidade'>('unidade')
  const [novoUnidade, setNovoUnidade] = useState('')
  const [openUser, setOpenUser] = useState(false)
  const [savingUser, setSavingUser] = useState(false)

  const [editingUnidadeId, setEditingUnidadeId] = useState<string | null>(null)
  const [editingUnidadeNome, setEditingUnidadeNome] = useState('')
  const [savingUnidade, setSavingUnidade] = useState(false)

  const [regras, setRegras] = useState<RegraAmbev[]>([])
  const [regraCodigo, setRegraCodigo] = useState('')
  const [regraUnidade, setRegraUnidade] = useState('')
  const [regraValidacao, setRegraValidacao] = useState('OK')
  const [openRegra, setOpenRegra] = useState(false)
  const [savingRegra, setSavingRegra] = useState(false)

  async function loadUnidades() {
    const { data } = await supabase.from('unidades').select('*').order('nome')
    setUnidades((data as Unidade[]) ?? [])
  }

  async function loadRegras() {
    const { data } = await supabase
      .from('regras_ambev_unidade')
      .select('*')
      .order('unidade')
      .order('codigo')
    setRegras((data as RegraAmbev[]) ?? [])
  }

  useEffect(() => { loadUnidades(); loadRegras() }, [])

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

  function startEditUnidade(u: Unidade) {
    setEditingUnidadeId(u.id)
    setEditingUnidadeNome(u.nome)
  }

  function cancelEditUnidade() {
    setEditingUnidadeId(null)
    setEditingUnidadeNome('')
  }

  async function handleSaveUnidade(id: string) {
    const nome = editingUnidadeNome.trim()
    if (!nome) return
    setSavingUnidade(true)
    const { error } = await supabase.from('unidades').update({ nome }).eq('id', id)
    setSavingUnidade(false)
    if (error) {
      toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' })
    } else {
      cancelEditUnidade()
      loadUnidades()
      toast({ title: 'Nome atualizado com sucesso' })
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

  async function handleAddRegra() {
    if (!regraCodigo.trim() || !regraUnidade || !regraValidacao) return
    setSavingRegra(true)
    const { error } = await supabase.from('regras_ambev_unidade').upsert(
      { codigo: regraCodigo.trim(), unidade: regraUnidade, validacao: regraValidacao },
      { onConflict: 'codigo,unidade' }
    )
    setSavingRegra(false)
    if (error) {
      toast({ title: 'Erro ao salvar regra', description: error.message, variant: 'destructive' })
    } else {
      setRegraCodigo('')
      setRegraUnidade('')
      setRegraValidacao('OK')
      setOpenRegra(false)
      loadRegras()
      toast({ title: 'Regra salva com sucesso' })
    }
  }

  async function handleDeleteRegra(id: string) {
    await supabase.from('regras_ambev_unidade').delete().eq('id', id)
    loadRegras()
  }

  return (
    <div className="space-y-6 p-4 md:p-6 relative">
      {/* Elementos decorativos sutis */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        {/* Container principal com glassmorphism */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200/30 dark:border-gray-700/30 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-white/70" />
              <h3 className="text-base font-semibold text-white">Administração do Sistema</h3>
            </div>
          </div>

          <div className="p-6">
            <Tabs defaultValue="unidades" className="w-full">
              <TabsList className="bg-gray-100/50 dark:bg-gray-700/50 p-1 rounded-xl">
                <TabsTrigger 
                  value="unidades" 
                  className="flex items-center gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-gray-800 data-[state=active]:shadow-md rounded-lg transition-all duration-200"
                >
                  <Building2 className="h-4 w-4" />
                  Unidades
                </TabsTrigger>
                <TabsTrigger 
                  value="usuarios" 
                  className="flex items-center gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-gray-800 data-[state=active]:shadow-md rounded-lg transition-all duration-200"
                >
                  <Users className="h-4 w-4" />
                  Usuários
                </TabsTrigger>
                <TabsTrigger 
                  value="regras" 
                  className="flex items-center gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-gray-800 data-[state=active]:shadow-md rounded-lg transition-all duration-200"
                >
                  <Shield className="h-4 w-4" />
                  Regras Ambev
                </TabsTrigger>
              </TabsList>

              <TabsContent value="unidades" className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {unidades.length} unidade{unidades.length !== 1 ? 's' : ''} cadastrada{unidades.length !== 1 ? 's' : ''}
                  </span>
                  <Dialog open={openUnidade} onOpenChange={setOpenUnidade}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg shadow-blue-500/30 transition-all duration-300">
                        <Plus className="h-4 w-4" />
                        Nova unidade
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl">
                      <DialogHeader>
                        <DialogTitle className="text-gray-900 dark:text-white">Nova unidade</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-2">
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Nome</Label>
                          <Input 
                            value={novaUnidadeNome} 
                            onChange={e => setNovaUnidadeNome(e.target.value)} 
                            placeholder="Ex: CDD Cascavel"
                            className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50 focus:ring-2 focus:ring-blue-500/20"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Código (exato como aparece nas planilhas)</Label>
                          <Input 
                            value={novaUnidadeCodigo} 
                            onChange={e => setNovaUnidadeCodigo(e.target.value.toUpperCase())} 
                            placeholder="CDD CASCAVEL"
                            className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50 focus:ring-2 focus:ring-blue-500/20"
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button 
                          onClick={handleAddUnidade}
                          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                        >
                          Salvar
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="rounded-xl overflow-hidden border border-gray-200/30 dark:border-gray-700/30">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50/50 dark:bg-gray-700/30 hover:bg-transparent border-b border-gray-200/30 dark:border-gray-700/30">
                        <TableHead className="text-xs font-semibold text-gray-600 dark:text-gray-300 py-3">Nome</TableHead>
                        <TableHead className="text-xs font-semibold text-gray-600 dark:text-gray-300 py-3">Código</TableHead>
                        <TableHead className="w-24 text-xs font-semibold text-gray-600 dark:text-gray-300 py-3" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unidades.map(u => {
                        const isEditing = editingUnidadeId === u.id
                        return (
                          <TableRow key={u.id} className="border-b border-gray-200/30 dark:border-gray-700/30 hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                            <TableCell className="py-2">
                              {isEditing ? (
                                <Input
                                  value={editingUnidadeNome}
                                  onChange={e => setEditingUnidadeNome(e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') handleSaveUnidade(u.id)
                                    if (e.key === 'Escape') cancelEditUnidade()
                                  }}
                                  autoFocus
                                  className="h-8 text-sm bg-white/70 dark:bg-gray-800/70 border-blue-300 dark:border-blue-600 focus:ring-2 focus:ring-blue-500/30"
                                />
                              ) : (
                                <span className="text-gray-900 dark:text-white">{u.nome}</span>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-gray-500 dark:text-gray-400 py-2">{u.codigo}</TableCell>
                            <TableCell className="py-2">
                              <div className="flex items-center gap-1 justify-end">
                                {isEditing ? (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors"
                                      onClick={() => handleSaveUnidade(u.id)}
                                      disabled={savingUnidade}
                                    >
                                      <Check className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-gray-400 hover:text-gray-600 hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors"
                                      onClick={cancelEditUnidade}
                                      disabled={savingUnidade}
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </>
                                ) : (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-gray-400 hover:text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
                                      onClick={() => startEditUnidade(u)}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50/50 dark:hover:bg-red-950/30 transition-colors"
                                      onClick={() => handleDeleteUnidade(u.id)}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent value="usuarios" className="mt-6 space-y-4">
                <div className="flex justify-end">
                  <Dialog open={openUser} onOpenChange={setOpenUser}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg shadow-blue-500/30 transition-all duration-300">
                        <Plus className="h-4 w-4" />
                        Novo usuário
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl">
                      <DialogHeader>
                        <DialogTitle className="text-gray-900 dark:text-white">Novo usuário</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-2">
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">E-mail</Label>
                          <Input 
                            type="email" 
                            value={novoEmail} 
                            onChange={e => setNovoEmail(e.target.value)}
                            className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50 focus:ring-2 focus:ring-blue-500/20"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Senha inicial</Label>
                          <Input 
                            type="password" 
                            value={novaSenha} 
                            onChange={e => setNovaSenha(e.target.value)}
                            className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50 focus:ring-2 focus:ring-blue-500/20"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Perfil</Label>
                          <Select value={novoRole} onValueChange={v => setNovoRole(v as 'admin' | 'unidade')}>
                            <SelectTrigger className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                              <SelectItem value="admin">Administrador</SelectItem>
                              <SelectItem value="unidade">Unidade</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {novoRole === 'unidade' && (
                          <div className="space-y-2">
                            <Label className="text-gray-700 dark:text-gray-300">Unidade</Label>
                            <Select value={novoUnidade} onValueChange={setNovoUnidade}>
                              <SelectTrigger className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50">
                                <SelectValue placeholder="Selecione..." />
                              </SelectTrigger>
                              <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                                {unidades.map(u => <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                      <DialogFooter>
                        <Button 
                          onClick={handleAddUser} 
                          disabled={savingUser}
                          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                        >
                          {savingUser ? 'Criando...' : 'Criar usuário'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="rounded-xl overflow-hidden border border-gray-200/30 dark:border-gray-700/30">
                  <div className="px-6 py-8 text-center">
                    <Users className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      A listagem de usuários requer a Edge Function <code className="font-mono text-xs bg-gray-100 dark:bg-gray-700/50 px-2 py-0.5 rounded">manage-users</code>.
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      Consulte o SQL e instruções de deploy no README do projeto.
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="regras" className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {regras.length} regra{regras.length !== 1 ? 's' : ''} cadastrada{regras.length !== 1 ? 's' : ''}
                    </span>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Regras por unidade têm prioridade sobre a tabela global de pagamento Ambev.</p>
                  </div>
                  <Dialog open={openRegra} onOpenChange={setOpenRegra}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg shadow-blue-500/30 transition-all duration-300">
                        <Plus className="h-4 w-4" />
                        Nova regra
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl">
                      <DialogHeader>
                        <DialogTitle className="text-gray-900 dark:text-white">Nova regra Ambev por unidade</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-2">
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Código da infração</Label>
                          <Input
                            value={regraCodigo}
                            onChange={e => setRegraCodigo(e.target.value)}
                            placeholder="Ex: 5746"
                            className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50 focus:ring-2 focus:ring-blue-500/20"
                          />
                          <p className="text-xs text-gray-400 dark:text-gray-500">Prefixo numérico que aparece no início da descrição da multa.</p>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Unidade</Label>
                          <Select value={regraUnidade} onValueChange={setRegraUnidade}>
                            <SelectTrigger className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50">
                              <SelectValue placeholder="Selecione..." />
                            </SelectTrigger>
                            <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                              {unidades.map(u => <SelectItem key={u.id} value={u.codigo}>{u.nome}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-gray-700 dark:text-gray-300">Cobertura Ambev</Label>
                          <Select value={regraValidacao} onValueChange={setRegraValidacao}>
                            <SelectTrigger className="bg-white/50 dark:bg-gray-800/50 border-gray-200/50 dark:border-gray-700/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-gray-200/30 dark:border-gray-700/30">
                              {VALIDACAO_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button 
                          onClick={handleAddRegra} 
                          disabled={savingRegra}
                          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                        >
                          {savingRegra ? 'Salvando...' : 'Salvar'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="rounded-xl overflow-hidden border border-gray-200/30 dark:border-gray-700/30">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50/50 dark:bg-gray-700/30 hover:bg-transparent border-b border-gray-200/30 dark:border-gray-700/30">
                        <TableHead className="text-xs font-semibold text-gray-600 dark:text-gray-300 py-3">Código</TableHead>
                        <TableHead className="text-xs font-semibold text-gray-600 dark:text-gray-300 py-3">Unidade</TableHead>
                        <TableHead className="text-xs font-semibold text-gray-600 dark:text-gray-300 py-3">Cobertura</TableHead>
                        <TableHead className="w-10 text-xs font-semibold text-gray-600 dark:text-gray-300 py-3" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {regras.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-gray-400 dark:text-gray-500 py-6">
                            Nenhuma regra cadastrada
                          </TableCell>
                        </TableRow>
                      )}
                      {regras.map(r => (
                        <TableRow key={r.id} className="border-b border-gray-200/30 dark:border-gray-700/30 hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                          <TableCell className="font-mono font-medium text-gray-900 dark:text-white py-3">{r.codigo}</TableCell>
                          <TableCell className="text-gray-700 dark:text-gray-300 py-3">{r.unidade}</TableCell>
                          <TableCell className="py-3">
                            {r.validacao === 'OK'
                              ? <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-medium border-0">Ambev paga</span>
                              : <span className="text-xs px-2.5 py-1 rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 font-medium border-0">C/ validação</span>
                            }
                          </TableCell>
                          <TableCell className="py-3">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50/50 dark:hover:bg-red-950/30 transition-colors" 
                              onClick={() => handleDeleteRegra(r.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      <Toaster />
    </div>
  )
}