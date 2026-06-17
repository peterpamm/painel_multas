# Setup: Painel de Multas

## Pré-requisitos

- [Node.js 20+](https://nodejs.org/) — instale a versão LTS
- Conta no [Supabase](https://supabase.com) (gratuita)

---

## 1. Instalar Node.js

Baixe em https://nodejs.org/ e instale normalmente. Depois abra um novo terminal e confirme:

```
node --version   # deve mostrar v20.x.x ou superior
npm --version
```

---

## 2. Configurar o banco no Supabase

1. Crie um novo projeto em supabase.com
2. Vá em **SQL Editor** e cole o conteúdo de `supabase_setup.sql`
3. Clique em **Run** — as tabelas, índices, RLS e seed de unidades serão criados

---

## 3. Criar o primeiro usuário admin

1. No Supabase: **Authentication > Users > Add user**
2. Preencha e-mail e senha
3. Após criar, copie o UUID do usuário
4. No **SQL Editor**, execute:

```sql
UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data || '{"role":"admin"}'::jsonb
WHERE id = 'SEU-UUID-AQUI';
```

---

## 4. Configurar variáveis de ambiente

1. Copie `.env.example` para `.env.local`
2. No Supabase: **Settings > API**
3. Preencha:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key

---

## 5. Instalar dependências e rodar

```bash
npm install
npm run dev
```

Acesse: http://localhost:5173

---

## 6. Importar as multas

1. Login com o usuário admin
2. Menu **Importação**
3. Arraste o `multas.xlsx` exportado do Smartech
4. (Opcional) Arraste também o `placas_MM_AAAA.xlsx` para preencher unidade das ~180 multas sem FROTA
5. Clique em **Analisar arquivo** → **Confirmar importação**

---

## 7. Deploy no Netlify

1. Crie repositório no GitHub com esses arquivos
2. Conecte ao Netlify
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Em **Site settings > Environment variables** adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`
6. Deploy

O arquivo `netlify.toml` já configura o redirect para o React Router funcionar.

---

## 8. Gestão de usuários (Edge Function — opcional)

Para criar usuários pelo painel Admin, implante a Edge Function `manage-users`:

```bash
# Instale o CLI do Supabase
npm install -g supabase

# Login
supabase login

# Na pasta do projeto, crie a função
supabase functions new manage-users
```

Conteúdo do arquivo `supabase/functions/manage-users/index.ts`:

```typescript
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )
  const { action, email, password, role, unidade } = await req.json()

  if (action === 'create') {
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      user_metadata: { role, unidade },
      email_confirm: true,
    })
    return Response.json({ data, error })
  }

  return Response.json({ error: 'Ação não suportada' }, { status: 400 })
})
```

Deploy:

```bash
supabase functions deploy manage-users --project-ref SEU-PROJECT-REF
```

Sem a Edge Function, o painel Admin ainda funciona para gerenciar unidades; só a criação de novos usuários ficará indisponível.
