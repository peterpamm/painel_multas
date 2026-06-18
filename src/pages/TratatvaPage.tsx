import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { MultaDetailPanel } from '@/components/multas/MultaDetailPanel'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/toaster'

export function TratatvaPage() {
  const { ait } = useParams<{ ait: string }>()
  const navigate = useNavigate()
  const decodedAit = ait ? decodeURIComponent(ait) : undefined

  if (!decodedAit) return null

  return (
    <>
      <div className="space-y-6 max-w-3xl">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <MultaDetailPanel ait={decodedAit} onClose={() => navigate(-1)} />
      </div>
      <Toaster />
    </>
  )
}
