import { useEffect, useState, useMemo } from 'react'
import { CheckCircle, AlertCircle, Loader2, Info, Upload, FileSpreadsheet } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {
  parseMultasXlsx, parseNotificacoesXlsx,
  parsePlacasXlsx, extractCompetencia,
  parseCodAmbevXlsx, parseChecklistXlsx,
  type ParsedMulta, type ParsedPlacaRow, type ParsedCodAmbev,
} from '@/lib/xlsx-parser'
import { useAuth } from '@/context/AuthContext'
import { FileDropzone } from '@/components/importacao/FileDropzone'
import { UnidentifiedReview } from '@/components/importacao/UnidentifiedReview'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Toaster } from '@/components/ui/toaster'
import { useToast } from '@/components/ui/use-toast'
import type { Unidade } from '@/types'

type Stage = 'idle' | 'preview' | 'review' | 'importing' | 'done'
type Tipo = 'multas' | 'notificacoes' | 'placas' | 'codigos' | 'checklist'

interface Summary { arquivo: string; novas?: number; ignoradas?: number; importadas?: number; matched?: number; unmatched?: number }

const BATCH_SIZE = 200
const DATA_CORTE = '2026-05-01'

const normUnidade = (s: string) => s.trim().toUpperCase()

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
function labelCompetencia(comp: string) {
  const [y, m] = comp.split('-')
  return `${MESES[parseInt(m) - 1]}/${y}`
}

export function ImportacaoPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [tipo, setTipo] = useState<Tipo>('multas')
  const [stage, setStage] = useState<Stage>('idle')
  const [mainFile, setMainFile] = useState<File | null>(null)
  const [rows, setRows] = useState<ParsedMulta[]>([])
  const [assignments, setAssignments] = useState<Record<string, string>>({})
  const [skippedParse, setSkippedParse] = useState(0)
  const [placasRows, setPlacasRows] = useState<ParsedPlacaRow[]>([])
  const [placasCompetencia, setPlacasCompetencia] = useState('')
  const [placasIgnoradas, setPlacasIgnoradas] = useState<{ total: number; unidades: string[] }>({ total: 0, unidades: [] })
  const [codRows, setCodRows] = useState<ParsedCodAmbev[]>([])
  const [checklistMap, setChecklistMap] = useState<Map<string, string>>(new Map())
  const [checklistTotal, setChecklistTotal] = useState(0)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [progress, setProgress] = useState(0)
  const [unidades, setUnidades] = useState<Unidade[]>([])
  const [lastKnownUnits, setLastKnownUnits] = useState<Map<string, { unidade: string; competencia: string }>>(new Map())

  useEffect(() => {
    supabase.from('unidades').select('*').order('nome').then(({ data }) => {
      setUnidades((data as Unidade[]) ?? [])
    })
  }, [])

  // Só unidades cadastradas em Administração > Unidades entram no painel (normalizado → código canônico)
  const codigoPorNorm = useMemo(
    () => new Map(unidades.map(u => [normUnidade(u.codigo), u.codigo])),
    [unidades]
  )

  function handleTipoChange(t: Tipo) {
    setTipo(t)
    setMainFile(null)
    setRows([])
    setAssignments({})
    setPlacasRows([])
    setPlacasCompetencia('')
    setStage('idle')
  }

  // ── Multas / Notificações ─────────────────────────────────────────────────

  async function handlePreviewMultas() {
    if (!mainFile) return
    try {
      const result = tipo === 'multas'
        ? await parseMultasXlsx(mainFile)
        : await parseNotificacoesXlsx(mainFile)

      const parsed = result.rows
      const placaSet = [...new Set(parsed.map(r => r.placa).filter(Boolean))]
      const compSet  = [...new Set(parsed
        .map(r => r.data_infracao ? r.data_infracao.substring(0, 7) : null)
        .filter(Boolean) as string[]
      )]

      const lookup = new Map<string, string>()
      if (placaSet.length > 0 && compSet.length > 0) {
        const BATCH = 1000
        let from = 0
        let totalFetched = 0
        while (true) {
          const { data: batch, error: batchErr } = await supabase
            .from('historico_placas')
            .select('placa, unidade, competencia')
            .in('placa', placaSet)
            .in('competencia', compSet)
            .range(from, from + BATCH - 1)
          if (batchErr || !batch || batch.length === 0) break
          for (const h of batch) {
            lookup.set(`${h.placa}|${h.competencia}`, h.unidade)
          }
          totalFetched += batch.length
          if (batch.length < BATCH) break
          from += BATCH
        }
        console.log(`Histórico: ${totalFetched} registros retornados`)
        const mapEntries = [...lookup.entries()].filter(([k]) => k.startsWith('UDM7E58'))
        console.log('UDM7E58 no map:', mapEntries.length > 0 ? mapEntries : 'NÃO ENCONTRADO')
      }

      const withUnidade = parsed.map(r => {
        const comp = r.data_infracao?.substring(0, 7) ?? null
        return { ...r, unidade: comp ? (lookup.get(`${r.placa}|${comp}`) ?? null) : null }
      })

      // Buscar última unidade conhecida para placas sem unidade no período atual
      const semUnidade = [...new Set(withUnidade.filter(r => !r.unidade).map(r => r.placa))]
      const lastKnownMap = new Map<string, { unidade: string; competencia: string }>()
      if (semUnidade.length > 0) {
        const { data: hist } = await supabase
          .from('historico_placas')
          .select('placa, unidade, competencia')
          .in('placa', semUnidade)
          .order('competencia', { ascending: false })
        for (const h of (hist ?? [])) {
          if (!lastKnownMap.has(h.placa)) {
            lastKnownMap.set(h.placa, { unidade: h.unidade, competencia: h.competencia })
          }
        }
      }

      setRows(withUnidade)
      setSkippedParse(result.skipped)
      setLastKnownUnits(lastKnownMap)
      setAssignments({})
      setStage('review')
    } catch (err) {
      toast({ title: 'Erro ao ler arquivo', description: String(err), variant: 'destructive' })
    }
  }

  function handleAssign(placa: string, value: string) {
    setAssignments(prev => value ? { ...prev, [placa]: value } : (({ [placa]: _, ...rest }) => rest)(prev))
  }

  const unidentified = useMemo(() =>
    rows.filter(r => !r.unidade && (!r.data_infracao || r.data_infracao >= DATA_CORTE)),
    [rows]
  )

  // Detecta AITs que aparecem mais de uma vez no arquivo
  const duplicateAits = useMemo(() => {
    const count = new Map<string, number>()
    for (const r of rows) count.set(r.ait, (count.get(r.ait) ?? 0) + 1)
    return [...count.entries()].filter(([, n]) => n > 1).map(([ait, n]) => ({ ait, ocorrencias: n }))
  }, [rows])

  const rowsToImportInfo = useMemo(() => {
    const mapped = rows
      .filter(r => !r.data_infracao || r.data_infracao >= DATA_CORTE)
      .map(r => {
        // Se o usuário marcou explicitamente como "não pertence" → excluir
        if (assignments[r.placa] === 'exclude') return null
        // Se o usuário atribuiu uma unidade manualmente → usar ela
        if (assignments[r.placa]) return { ...r, unidade: assignments[r.placa] }
        // Caso contrário, importa com a unidade que veio do histórico (pode ser null)
        return r
      })
      .filter(Boolean) as ParsedMulta[]

    // Descarta unidades não cadastradas (mantém as sem unidade, que seguem para revisão) e padroniza o código
    const cadastradas: ParsedMulta[] = []
    let naoCadastradas = 0
    for (const r of mapped) {
      if (!r.unidade) { cadastradas.push(r); continue }
      const codigo = codigoPorNorm.get(normUnidade(r.unidade))
      if (codigo) cadastradas.push({ ...r, unidade: codigo })
      else naoCadastradas++
    }

    // Deduplicar por AIT para não causar erro no upsert (ON CONFLICT cannot affect a row twice)
    const seen = new Map<string, ParsedMulta>()
    for (const r of cadastradas) seen.set(r.ait, r)
    return { list: [...seen.values()], naoCadastradas }
  }, [rows, assignments, codigoPorNorm])

  const rowsToImport = rowsToImportInfo.list

  async function handleImportMultas() {
    if (!user || rowsToImport.length === 0) return
    setStage('importing')
    setProgress(0)
    try {
      const { count: before } = await supabase.from('multas').select('*', { count: 'exact', head: true })

      const { data: imp, error: impErr } = await supabase
        .from('importacoes')
        .insert({ usuario_id: user.id, arquivo_nome: mainFile!.name, total_linhas: rowsToImport.length })
        .select('id').single()
      if (impErr) throw new Error(impErr.message)

      for (let i = 0; i < rowsToImport.length; i += BATCH_SIZE) {
        const batch = rowsToImport.slice(i, i + BATCH_SIZE).map(r => ({ ...r, importacao_id: imp.id }))
        const { error } = await supabase.from('multas').upsert(batch, { onConflict: 'ait', ignoreDuplicates: false })
        if (error) throw new Error(error.message)
        setProgress(Math.round(((i + batch.length) / rowsToImport.length) * 100))
      }

      const { count: after } = await supabase.from('multas').select('*', { count: 'exact', head: true })
      const novas = (after ?? 0) - (before ?? 0)
      await supabase.from('importacoes').update({ novas, ignoradas: rowsToImport.length - novas }).eq('id', imp.id)

      const semUnidade = rowsToImport.filter(r => !r.unidade).length
      setSummary({ arquivo: mainFile!.name, novas, ignoradas: rowsToImport.length - novas, unmatched: semUnidade })
      setStage('done')
    } catch (err) {
      toast({ title: 'Erro na importação', description: String(err), variant: 'destructive' })
      setStage('review')
    }
  }

  // ── Placas ────────────────────────────────────────────────────────────────

  async function handlePreviewPlacas() {
    if (!mainFile) return
    try {
      const comp = extractCompetencia(mainFile.name)
      if (!comp) {
        toast({ title: 'Nome inválido', description: 'Use o padrão placas_MM_AAAA.xlsx', variant: 'destructive' })
        return
      }
      if (codigoPorNorm.size === 0) {
        toast({ title: 'Nenhuma unidade cadastrada', description: 'Cadastre as unidades em Administração > Unidades antes de importar placas.', variant: 'destructive' })
        return
      }
      const result = await parsePlacasXlsx(mainFile, comp)
      const cadastradas: ParsedPlacaRow[] = []
      const naoCadastradas = new Set<string>()
      let ignoradas = 0
      for (const r of result) {
        const codigo = codigoPorNorm.get(normUnidade(r.unidade))
        if (codigo) cadastradas.push({ ...r, unidade: codigo })
        else { ignoradas++; naoCadastradas.add(r.unidade) }
      }
      setPlacasRows(cadastradas)
      setPlacasIgnoradas({ total: ignoradas, unidades: [...naoCadastradas].sort() })
      setPlacasCompetencia(comp)
      setStage('preview')
    } catch (err) {
      toast({ title: 'Erro ao ler arquivo', description: String(err), variant: 'destructive' })
    }
  }

  async function handleImportPlacas() {
    setStage('importing')
    setProgress(0)
    try {
      for (let i = 0; i < placasRows.length; i += BATCH_SIZE) {
        const batch = placasRows.slice(i, i + BATCH_SIZE)
        const { error } = await supabase.from('historico_placas').upsert(batch, { onConflict: 'placa,competencia' })
        if (error) throw new Error(error.message)
        setProgress(Math.round(((i + batch.length) / placasRows.length) * 100))
      }
      setSummary({ arquivo: mainFile!.name, importadas: placasRows.length })
      setStage('done')
    } catch (err) {
      toast({ title: 'Erro ao importar placas', description: String(err), variant: 'destructive' })
      setStage('preview')
    }
  }

  // ── Codigos Ambev ─────────────────────────────────────────────────────────

  async function handlePreviewCodigos() {
    if (!mainFile) return
    try {
      const result = await parseCodAmbevXlsx(mainFile)
      if (result.length === 0) {
        toast({ title: 'Nenhum código encontrado', description: 'Verifique se o arquivo tem as colunas "Cod multa" e "Validação".', variant: 'destructive' })
        return
      }
      setCodRows(result)
      setStage('preview')
    } catch (err) {
      toast({ title: 'Erro ao ler arquivo', description: String(err), variant: 'destructive' })
    }
  }

  async function handleImportCodigos() {
    setStage('importing')
    setProgress(0)
    try {
      for (let i = 0; i < codRows.length; i += BATCH_SIZE) {
        const batch = codRows.slice(i, i + BATCH_SIZE)
        const { error } = await supabase.from('codigos_ambev').upsert(batch, { onConflict: 'codigo' })
        if (error) throw new Error(error.message)
        setProgress(Math.round(((i + batch.length) / codRows.length) * 100))
      }
      setSummary({ arquivo: mainFile!.name, importadas: codRows.length })
      setStage('done')
    } catch (err) {
      toast({ title: 'Erro ao importar códigos', description: String(err), variant: 'destructive' })
      setStage('preview')
    }
  }

  // ── Checklist ─────────────────────────────────────────────────────────────

  async function handlePreviewChecklist() {
    if (!mainFile) return
    try {
      const { total, driverMap } = await parseChecklistXlsx(mainFile)
      if (driverMap.size === 0) {
        toast({ title: 'Nenhum registro válido', description: 'Verifique as colunas PLACA, DATA e MOTORISTA.', variant: 'destructive' })
        return
      }
      setChecklistMap(driverMap)
      setChecklistTotal(total)
      setStage('preview')
    } catch (err) {
      toast({ title: 'Erro ao ler arquivo', description: String(err), variant: 'destructive' })
    }
  }

  async function handleImportChecklist() {
    setStage('importing')
    setProgress(0)
    try {
      const uniquePlacas = [...new Set([...checklistMap.keys()].map(k => k.split('|')[0]))]

      const multasList: Array<{ ait: string; placa: string; data_infracao: string | null }> = []
      for (let i = 0; i < uniquePlacas.length; i += 200) {
        const chunk = uniquePlacas.slice(i, i + 200)
        let from = 0
        while (true) {
          const { data: batch } = await supabase
            .from('multas')
            .select('ait, placa, data_infracao')
            .in('placa', chunk)
            .range(from, from + 999)
          if (!batch || batch.length === 0) break
          multasList.push(...batch)
          if (batch.length < 1000) break
          from += 1000
        }
      }

      const byMotorista = new Map<string, string[]>()
      let matched = 0
      for (const m of multasList) {
        if (!m.data_infracao) continue
        const motorista = checklistMap.get(`${m.placa}|${m.data_infracao}`)
        if (!motorista) continue
        if (!byMotorista.has(motorista)) byMotorista.set(motorista, [])
        byMotorista.get(motorista)!.push(m.ait)
        matched++
      }

      let done = 0
      for (const [motorista, aits] of byMotorista) {
        for (let i = 0; i < aits.length; i += BATCH_SIZE) {
          const chunk = aits.slice(i, i + BATCH_SIZE)
          const { error } = await supabase
            .from('multas')
            .update({ motorista_sugerido: motorista })
            .in('ait', chunk)
          if (error) throw new Error(error.message)
          done += chunk.length
          setProgress(Math.round((done / matched) * 100))
        }
      }

      setSummary({ arquivo: mainFile!.name, matched, unmatched: multasList.length - matched })
      setStage('done')
    } catch (err) {
      toast({ title: 'Erro ao importar checklist', description: String(err), variant: 'destructive' })
      setStage('preview')
    }
  }

  function handleReset() {
    setStage('idle'); setMainFile(null); setRows([]); setAssignments({})
    setPlacasRows([]); setPlacasCompetencia(''); setCodRows([])
    setChecklistMap(new Map()); setChecklistTotal(0)
    setSummary(null); setProgress(0)
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (stage === 'done' && summary) {
    return (
      <div className="space-y-6 p-4 md:p-6 relative">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 max-w-md mx-auto">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200/30 dark:border-gray-700/30 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-emerald-400" />
                <h3 className="text-base font-semibold text-white">Importação concluída</h3>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-500 dark:text-gray-400">Arquivo: {summary.arquivo}</p>
              {summary.matched !== undefined ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 text-center border border-emerald-200/30 dark:border-emerald-800/30">
                    <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{summary.matched}</div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-500">multas com motorista</div>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 p-4 text-center border border-gray-200/30 dark:border-gray-700/30">
                    <div className="text-2xl font-bold text-gray-500 dark:text-gray-400">{summary.unmatched}</div>
                    <div className="text-xs text-gray-400 dark:text-gray-500">sem correspondência</div>
                  </div>
                </div>
              ) : summary.importadas !== undefined ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 text-center border border-emerald-200/30 dark:border-emerald-800/30">
                  <div className="text-3xl font-bold text-emerald-700 dark:text-emerald-400">{summary.importadas}</div>
                  <div className="text-sm text-emerald-600 dark:text-emerald-500">placas atualizadas</div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 text-center border border-emerald-200/30 dark:border-emerald-800/30">
                    <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{summary.novas}</div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-500">novas</div>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 p-4 text-center border border-gray-200/30 dark:border-gray-700/30">
                    <div className="text-2xl font-bold text-gray-500 dark:text-gray-400">{summary.ignoradas}</div>
                    <div className="text-xs text-gray-400 dark:text-gray-500">atualizadas</div>
                  </div>
                </div>
              )}
              <Button onClick={handleReset} variant="outline" className="w-full border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-all duration-200">
                Nova importação
              </Button>
            </div>
          </div>
          <Toaster />
        </div>
      </div>
    )
  }

  if (stage === 'importing') {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-20 p-4 md:p-6 relative min-h-[400px]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 p-8 max-w-sm w-full text-center">
          <Loader2 className="h-10 w-10 animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Importando...</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{progress}%</p>
          <div className="w-full rounded-full bg-gray-200/50 dark:bg-gray-700/50 h-2 mt-3 overflow-hidden">
            <div className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    )
  }

  if (stage === 'preview' && tipo === 'checklist') {
    const uniquePlacas = new Set([...checklistMap.keys()].map(k => k.split('|')[0]))
    return (
      <div className="space-y-4 p-4 md:p-6 relative max-w-md">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200/30 dark:border-gray-700/30 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
              <h3 className="text-base font-semibold text-white">Prévia do Checklist</h3>
            </div>
            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between text-sm py-2 border-b border-gray-200/30 dark:border-gray-700/30">
                <span className="text-gray-500 dark:text-gray-400">Arquivo</span>
                <span className="font-medium text-gray-700 dark:text-gray-300">{mainFile?.name}</span>
              </div>
              <div className="flex items-center justify-between text-sm py-2 border-b border-gray-200/30 dark:border-gray-700/30">
                <span className="text-gray-500 dark:text-gray-400">Registros no checklist</span>
                <span className="font-semibold text-gray-900 dark:text-white">{checklistTotal}</span>
              </div>
              <div className="flex items-center justify-between text-sm py-2 border-b border-gray-200/30 dark:border-gray-700/30">
                <span className="text-gray-500 dark:text-gray-400">Combinações placa + data únicas</span>
                <span className="font-semibold text-gray-900 dark:text-white">{checklistMap.size}</span>
              </div>
              <div className="flex items-center justify-between text-sm py-2">
                <span className="text-gray-500 dark:text-gray-400">Placas distintas</span>
                <span className="font-semibold text-gray-900 dark:text-white">{uniquePlacas.size}</span>
              </div>
              <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-gray-700/30 rounded-lg p-3 mt-2 border border-gray-200/30 dark:border-gray-700/30">
                <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-blue-500" />
                Nenhum dado do checklist é salvo no banco — apenas o nome do motorista vinculado a cada multa.
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <Button onClick={handleImportChecklist} className="flex-1">
              Confirmar — vincular motoristas
            </Button>
            <Button variant="outline" onClick={() => setStage('idle')} className="border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700/50">
              Cancelar
            </Button>
          </div>
          <Toaster />
        </div>
      </div>
    )
  }

  if (stage === 'preview' && tipo === 'codigos') {
    return (
      <div className="space-y-4 p-4 md:p-6 relative max-w-md">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200/30 dark:border-gray-700/30 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
              <h3 className="text-base font-semibold text-white">Prévia dos Códigos Ambev</h3>
            </div>
            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between text-sm py-2 border-b border-gray-200/30 dark:border-gray-700/30">
                <span className="text-gray-500 dark:text-gray-400">Arquivo</span>
                <span className="font-medium text-gray-700 dark:text-gray-300">{mainFile?.name}</span>
              </div>
              <div className="flex items-center justify-between text-sm py-2">
                <span className="text-gray-500 dark:text-gray-400">Códigos encontrados</span>
                <span className="font-semibold text-gray-900 dark:text-white">{codRows.length}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <Button onClick={handleImportCodigos} className="flex-1">
              Confirmar ({codRows.length} códigos)
            </Button>
            <Button variant="outline" onClick={() => setStage('idle')} className="border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700/50">
              Cancelar
            </Button>
          </div>
          <Toaster />
        </div>
      </div>
    )
  }

  if (stage === 'preview' && tipo === 'placas') {
    return (
      <div className="space-y-4 p-4 md:p-6 relative max-w-md">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200/30 dark:border-gray-700/30 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
              <h3 className="text-base font-semibold text-white">Prévia da Base de Placas</h3>
            </div>
            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between text-sm py-2 border-b border-gray-200/30 dark:border-gray-700/30">
                <span className="text-gray-500 dark:text-gray-400">Competência detectada</span>
                <span className="font-semibold text-gray-900 dark:text-white">{labelCompetencia(placasCompetencia)}</span>
              </div>
              <div className="flex items-center justify-between text-sm py-2">
                <span className="text-gray-500 dark:text-gray-400">Placas encontradas</span>
                <span className="font-semibold text-gray-900 dark:text-white">{placasRows.length}</span>
              </div>
              {placasIgnoradas.total > 0 && (
                <div className="text-xs text-orange-600 dark:text-orange-400 bg-orange-50/50 dark:bg-orange-950/20 rounded-lg p-3 border border-orange-200/30 dark:border-orange-800/30">
                  {placasIgnoradas.total} placa(s) de unidade(s) não cadastrada(s) serão ignoradas: {placasIgnoradas.unidades.join(', ')}
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <Button onClick={handleImportPlacas} className="flex-1">
              Confirmar ({placasRows.length} placas)
            </Button>
            <Button variant="outline" onClick={() => setStage('idle')} className="border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700/50">
              Cancelar
            </Button>
          </div>
          <Toaster />
        </div>
      </div>
    )
  }

  if (stage === 'review') {
    const identified = rows.length - unidentified.length
    const uniquePlacas = [...new Set(unidentified.map(r => r.placa))]
    const resolvedCount = uniquePlacas.filter(p => assignments[p] && assignments[p] !== 'exclude').length
    const excludedCount = uniquePlacas.filter(p => assignments[p] === 'exclude').length
    const anteriorCorte = rows.filter(r => r.data_infracao && r.data_infracao < DATA_CORTE).length

    return (
      <div className="space-y-4 p-4 md:p-6 relative max-w-4xl">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10">
          {anteriorCorte > 0 && (
            <div className="bg-orange-50/80 dark:bg-orange-950/30 backdrop-blur-sm rounded-2xl border border-orange-200/50 dark:border-orange-800/30 p-4 flex items-start gap-3 shadow-lg shadow-orange-200/20 dark:shadow-orange-900/20 mb-4">
              <AlertCircle className="h-5 w-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
              <div className="text-sm text-orange-700 dark:text-orange-300">
                <div className="font-medium">{anteriorCorte} infração(ões) anterior(es) a 01/05/2026 será(ão) ignorada(s)</div>
                <div className="text-xs text-orange-600 dark:text-orange-400 mt-1">Multas retroativas anteriores ao corte devem ser tratadas na planilha anterior.</div>
              </div>
            </div>
          )}
          
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 dark:text-gray-300 mb-4">
            <span>{rows.length} registros parseados</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">{identified} identificados automaticamente</span>
            {unidentified.length > 0 && (
              <span className="text-orange-600 dark:text-orange-400 font-medium">
                {unidentified.length} infrações sem unidade ({uniquePlacas.length} placas)
                {resolvedCount > 0 && ` · ${resolvedCount} placas atribuídas`}
                {excludedCount > 0 && ` · ${excludedCount} placas excluídas`}
              </span>
            )}
            {skippedParse > 0 && (
              <span className="text-gray-400 dark:text-gray-500">{skippedParse} sem AIT ignorados</span>
            )}
            {rowsToImportInfo.naoCadastradas > 0 && (
              <span className="text-gray-400 dark:text-gray-500">
                {rowsToImportInfo.naoCadastradas} de unidades não cadastradas serão ignoradas
              </span>
            )}
          </div>

          {duplicateAits.length > 0 && (
            <div className="bg-yellow-50/80 dark:bg-yellow-950/30 backdrop-blur-sm rounded-2xl border border-yellow-200/50 dark:border-yellow-800/30 p-4 shadow-lg shadow-yellow-200/20 dark:shadow-yellow-900/20 mb-4">
              <div className="flex items-start gap-3 mb-3">
                <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">
                    {duplicateAits.length} AIT(s) duplicado(s) no arquivo
                  </div>
                  <div className="text-xs text-yellow-600 dark:text-yellow-400 mt-0.5">
                    Apenas a última ocorrência de cada AIT será importada. Verifique se as linhas abaixo estão corretas na planilha.
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto rounded-xl border border-yellow-200/40 dark:border-yellow-800/30">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-yellow-100/60 dark:bg-yellow-900/30">
                      <th className="text-left px-3 py-2 font-semibold text-yellow-800 dark:text-yellow-300">AIT</th>
                      <th className="text-center px-3 py-2 font-semibold text-yellow-800 dark:text-yellow-300">Ocorrências no arquivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {duplicateAits.map(({ ait, ocorrencias }) => (
                      <tr key={ait} className="border-t border-yellow-200/40 dark:border-yellow-800/30">
                        <td className="px-3 py-1.5 font-mono text-yellow-900 dark:text-yellow-200">{ait}</td>
                        <td className="px-3 py-1.5 text-center text-yellow-700 dark:text-yellow-400">{ocorrencias}×</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {unidentified.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-orange-700 dark:text-orange-400 bg-orange-50/50 dark:bg-orange-950/20 rounded-xl px-4 py-2 border border-orange-200/30 dark:border-orange-800/30">
                <AlertCircle className="h-4 w-4" />
                {unidentified.length} registros sem unidade identificada no histórico de placas
              </div>
              <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
                <UnidentifiedReview
                  rows={unidentified}
                  unidades={unidades}
                  assignments={assignments}
                  onAssign={handleAssign}
                  lastKnownUnits={lastKnownUnits}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200/50 dark:border-emerald-800/30 bg-emerald-50/50 dark:bg-emerald-950/20 backdrop-blur-sm p-4 text-sm text-emerald-700 dark:text-emerald-300 shadow-lg shadow-emerald-200/20 dark:shadow-emerald-900/20">
              Todas as unidades foram identificadas automaticamente via histórico de placas.
            </div>
          )}

          <div className="flex gap-3 mt-6 flex-wrap">
            <Button onClick={handleImportMultas} disabled={rowsToImport.length === 0}>
              Confirmar importação ({rowsToImport.length} registros)
              {rowsToImport.filter(r => !r.unidade).length > 0 && (
                <span className="ml-1.5 opacity-75 text-xs">
                  · {rowsToImport.filter(r => !r.unidade).length} sem unidade
                </span>
              )}
            </Button>
            <Button variant="outline" onClick={() => setStage('idle')} className="border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700/50">
              Cancelar
            </Button>
          </div>
          <Toaster />
        </div>
      </div>
    )
  }

  // Idle
  return (
    <div className="space-y-6 p-4 md:p-6 relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gray-200/20 dark:bg-white/5 rounded-full blur-3xl" />
      </div>
      <div className="relative z-10 max-w-xl">
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 dark:border-gray-700/30 shadow-xl shadow-gray-200/20 dark:shadow-black/20 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200/30 dark:border-gray-700/30 bg-gradient-to-r from-[hsl(222,45%,20%)] to-[hsl(222,35%,30%)] dark:from-[hsl(224,28%,14%)] dark:to-[hsl(224,22%,20%)]">
            <div className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-white/70" />
              <h3 className="text-base font-semibold text-white">Importar Dados</h3>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['multas', 'notificacoes', 'placas', 'codigos', 'checklist'] as Tipo[]).map(t => (
                <Button
                  key={t}
                  variant={tipo === t ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handleTipoChange(t)}
                  className={tipo === t ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700/50'}
                >
                  {t === 'multas' ? 'Multas' : t === 'notificacoes' ? 'Notificações' : t === 'placas' ? 'Base de Placas' : t === 'codigos' ? 'Pagamento Ambev' : 'Checklist'}
                </Button>
              ))}
            </div>

            {(tipo === 'multas' || tipo === 'notificacoes') && (
              <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-gray-700/30 rounded-lg p-3 border border-gray-200/30 dark:border-gray-700/30">
                <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-blue-500" />
                A unidade é determinada pelo histórico de placas (por competência). Importe a base de placas antes de multas/notificações.
              </div>
            )}
            {tipo === 'checklist' && (
              <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-gray-700/30 rounded-lg p-3 border border-gray-200/30 dark:border-gray-700/30">
                <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-blue-500" />
                O checklist identifica o motorista por placa + data. Apenas o nome é salvo na multa — nenhum outro dado fica no banco.
              </div>
            )}

            <div className="space-y-2">
              <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {tipo === 'placas' ? 'placas_MM_AAAA.xlsx' : tipo === 'multas' ? 'multas.xlsx' : tipo === 'notificacoes' ? 'notificacoes.xlsx' : tipo === 'codigos' ? 'pagamento_ambev.xlsx' : 'checklist_pré_rota.xlsx'} (obrigatório)
              </h2>
              <FileDropzone
                label={
                  tipo === 'placas'
                    ? 'placas_MM_AAAA.xlsx — competência detectada automaticamente do nome'
                    : tipo === 'multas'
                      ? 'multas.xlsx exportado do Smartech'
                      : tipo === 'notificacoes'
                        ? 'notificacoes.xlsx exportado do Smartech'
                        : tipo === 'codigos'
                          ? 'pagamento_ambev.xlsx — tabela de ressarcimentos Ambev'
                          : 'checklist de pré-rota — colunas PLACA, DATA, MOTORISTA'
                }
                file={mainFile}
                onFile={setMainFile}
              />
            </div>

            <Button
              onClick={
                tipo === 'placas' ? handlePreviewPlacas
                : tipo === 'codigos' ? handlePreviewCodigos
                : tipo === 'checklist' ? handlePreviewChecklist
                : handlePreviewMultas
              }
              disabled={!mainFile}
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg shadow-blue-500/30 transition-all duration-300"
            >
              Analisar arquivo
            </Button>
          </div>
        </div>
        <Toaster />
      </div>
    </div>
  )
}