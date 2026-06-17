import { useEffect, useState, useMemo } from 'react'
import { CheckCircle, AlertCircle, Loader2, Info } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {
  parseMultasXlsx, parseNotificacoesXlsx,
  parsePlacasXlsx, extractCompetencia,
  parseCodAmbevXlsx,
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
type Tipo = 'multas' | 'notificacoes' | 'placas' | 'codigos'

interface Summary { arquivo: string; novas?: number; ignoradas?: number; importadas?: number }

const BATCH_SIZE = 200
const DATA_CORTE = '2026-05-01'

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
  const [codRows, setCodRows] = useState<ParsedCodAmbev[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [progress, setProgress] = useState(0)
  const [unidades, setUnidades] = useState<Unidade[]>([])

  useEffect(() => {
    supabase.from('unidades').select('*').order('nome').then(({ data }) => {
      setUnidades((data as Unidade[]) ?? [])
    })
  }, [])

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

      setRows(withUnidade)
      setSkippedParse(result.skipped)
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

  const rowsToImport = useMemo(() => rows
    .filter(r => !r.data_infracao || r.data_infracao >= DATA_CORTE)
    .map(r => {
      if (r.unidade) return r
      const a = assignments[r.placa]
      if (!a || a === 'exclude') return null
      return { ...r, unidade: a }
    })
    .filter(Boolean) as ParsedMulta[], [rows, assignments])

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
        // status NÃO entra no payload: em inserts novos usa o default ('pendente');
        // em updates (AIT já existente) preserva o status/tratativa já registrados.
        const batch = rowsToImport.slice(i, i + BATCH_SIZE).map(r => ({ ...r, importacao_id: imp.id }))
        const { error } = await supabase.from('multas').upsert(batch, { onConflict: 'ait', ignoreDuplicates: false })
        if (error) throw new Error(error.message)
        setProgress(Math.round(((i + batch.length) / rowsToImport.length) * 100))
      }

      const { count: after } = await supabase.from('multas').select('*', { count: 'exact', head: true })
      const novas = (after ?? 0) - (before ?? 0)
      await supabase.from('importacoes').update({ novas, ignoradas: rowsToImport.length - novas }).eq('id', imp.id)

      setSummary({ arquivo: mainFile!.name, novas, ignoradas: rowsToImport.length - novas })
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
      const result = await parsePlacasXlsx(mainFile, comp)
      setPlacasRows(result)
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

  function handleReset() {
    setStage('idle'); setMainFile(null); setRows([]); setAssignments({})
    setPlacasRows([]); setPlacasCompetencia(''); setCodRows([]); setSummary(null); setProgress(0)
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (stage === 'done' && summary) {
    return (
      <div className="max-w-md space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-6 w-6 text-green-600" />
              <CardTitle>Importação concluída</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Arquivo: {summary.arquivo}</p>
            {summary.importadas !== undefined ? (
              <div className="rounded-lg bg-green-50 p-4 text-center">
                <div className="text-3xl font-bold text-green-700">{summary.importadas}</div>
                <div className="text-sm text-green-600">placas atualizadas</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg bg-green-50 p-4 text-center">
                  <div className="text-3xl font-bold text-green-700">{summary.novas}</div>
                  <div className="text-sm text-green-600">novas</div>
                </div>
                <div className="rounded-lg bg-gray-50 p-4 text-center">
                  <div className="text-3xl font-bold text-gray-500">{summary.ignoradas}</div>
                  <div className="text-sm text-gray-400">atualizadas</div>
                </div>
              </div>
            )}
            <Button onClick={handleReset} variant="outline" className="w-full">Nova importação</Button>
          </CardContent>
        </Card>
        <Toaster />
      </div>
    )
  }

  if (stage === 'importing') {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Importando... {progress}%</p>
        <div className="w-64 rounded-full bg-muted h-2">
          <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
    )
  }

  if (stage === 'preview' && tipo === 'codigos') {
    return (
      <div className="space-y-4 max-w-md">
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Arquivo</span>
              <span className="font-medium">{mainFile?.name}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Códigos encontrados</span>
              <span className="font-semibold">{codRows.length}</span>
            </div>
          </CardContent>
        </Card>
        <div className="flex gap-3">
          <Button onClick={handleImportCodigos}>
            Confirmar ({codRows.length} códigos)
          </Button>
          <Button variant="outline" onClick={() => setStage('idle')}>Cancelar</Button>
        </div>
        <Toaster />
      </div>
    )
  }

  if (stage === 'preview' && tipo === 'placas') {
    return (
      <div className="space-y-4 max-w-md">
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Competência detectada</span>
              <span className="font-semibold">{labelCompetencia(placasCompetencia)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Placas encontradas</span>
              <span className="font-semibold">{placasRows.length}</span>
            </div>
          </CardContent>
        </Card>
        <div className="flex gap-3">
          <Button onClick={handleImportPlacas}>
            Confirmar ({placasRows.length} placas)
          </Button>
          <Button variant="outline" onClick={() => setStage('idle')}>Cancelar</Button>
        </div>
        <Toaster />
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
      <div className="space-y-4 max-w-4xl">
        {anteriorCorte > 0 && (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="pt-6 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
              <div className="text-sm text-orange-700">
                <div className="font-medium">{anteriorCorte} infração(ões) anterior(es) a 01/05/2026 será(ão) ignorada(s)</div>
                <div className="text-xs text-orange-600 mt-1">Multas retroativas anteriores ao corte devem ser tratadas na planilha anterior.</div>
              </div>
            </CardContent>
          </Card>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="text-muted-foreground">{rows.length} registros parseados</span>
          <span className="text-green-600 font-medium">{identified} identificados automaticamente</span>
          {unidentified.length > 0 && (
            <span className="text-orange-600 font-medium">
              {unidentified.length} infrações sem unidade ({uniquePlacas.length} placas)
              {resolvedCount > 0 && ` · ${resolvedCount} placas atribuídas`}
              {excludedCount > 0 && ` · ${excludedCount} placas excluídas`}
            </span>
          )}
          {skippedParse > 0 && (
            <span className="text-muted-foreground">{skippedParse} sem AIT ignorados</span>
          )}
        </div>

        {unidentified.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-orange-700">
              <AlertCircle className="h-4 w-4" />
              {unidentified.length} registros sem unidade identificada no histórico de placas
            </div>
            <UnidentifiedReview
              rows={unidentified}
              unidades={unidades}
              assignments={assignments}
              onAssign={handleAssign}
            />
          </div>
        ) : (
          <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            Todas as unidades foram identificadas automaticamente via histórico de placas.
          </div>
        )}

        <div className="flex gap-3">
          <Button onClick={handleImportMultas} disabled={rowsToImport.length === 0}>
            Confirmar importação ({rowsToImport.length} registros válidos)
          </Button>
          <Button variant="outline" onClick={() => setStage('idle')}>Cancelar</Button>
        </div>
        <Toaster />
      </div>
    )
  }

  // Idle
  return (
    <div className="space-y-6 max-w-xl">
      <div className="flex gap-2">
        {(['multas', 'notificacoes', 'placas', 'codigos'] as Tipo[]).map(t => (
          <Button
            key={t}
            variant={tipo === t ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleTipoChange(t)}
          >
            {t === 'multas' ? 'Multas' : t === 'notificacoes' ? 'Notificações' : t === 'placas' ? 'Base de Placas' : 'Pagamento Ambev'}
          </Button>
        ))}
      </div>

      {(tipo === 'multas' || tipo === 'notificacoes') && (
        <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded-md p-3">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          A unidade é determinada pelo histórico de placas (por competência). Importe a base de placas antes de multas/notificações.
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-medium">
          {tipo === 'placas' ? 'placas_MM_AAAA.xlsx' : tipo === 'multas' ? 'multas.xlsx' : tipo === 'notificacoes' ? 'notificacoes.xlsx' : 'pagamento_ambev.xlsx'} (obrigatório)
        </h2>
        <FileDropzone
          label={
            tipo === 'placas'
              ? 'placas_MM_AAAA.xlsx — competência detectada automaticamente do nome'
              : tipo === 'multas'
                ? 'multas.xlsx exportado do Smartech'
                : tipo === 'notificacoes'
                  ? 'notificacoes.xlsx exportado do Smartech'
                  : 'pagamento_ambev.xlsx — tabela de ressarcimentos Ambev'
          }
          file={mainFile}
          onFile={setMainFile}
        />
      </div>

      <Button
        onClick={
          tipo === 'placas' ? handlePreviewPlacas
          : tipo === 'codigos' ? handlePreviewCodigos
          : handlePreviewMultas
        }
        disabled={!mainFile}
      >
        Analisar arquivo
      </Button>
      <Toaster />
    </div>
  )
}
