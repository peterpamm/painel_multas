import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const url = Deno.env.get('SUPABASE_URL')!
  const adminClient = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // só admin pode usar
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
  const { data: { user } } = await adminClient.auth.getUser(token)
  if (user?.user_metadata?.role !== 'admin') return json({ error: 'Não autorizado' }, 403)

  const { action, email, password, role, unidade } = await req.json()

  if (action === 'create') {
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      user_metadata: { role, unidade },
      email_confirm: true,
    })
    if (error) return json({ error: error.message }, 400)
    return json({ data })
  }

  return json({ error: 'Ação não suportada' }, 400)
})
