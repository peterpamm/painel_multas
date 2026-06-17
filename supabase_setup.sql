-- ============================================================
-- PAINEL MULTAS — SQL COMPLETO PARA O SUPABASE
-- Cole e execute no SQL Editor do Supabase (supabase.com/dashboard)
-- ============================================================

-- TABELAS

CREATE TABLE IF NOT EXISTS unidades (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome   text NOT NULL,
  codigo text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS importacoes (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  arquivo_nome text NOT NULL,
  total_linhas int  NOT NULL DEFAULT 0,
  novas        int  NOT NULL DEFAULT 0,
  ignoradas    int  NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS multas (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ait            text NOT NULL UNIQUE,
  unidade        text,
  placa          text,
  data_infracao  date,
  valor          numeric(10,2),
  descricao      text,
  municipio      text,
  uf             text,
  local_infracao text,
  pago           boolean DEFAULT false,
  url_boleto     text,
  url_np         text,
  status         text NOT NULL DEFAULT 'pendente'
                 CHECK (status IN ('pendente','cobrar_ambev','cobrar_equipe','absorvida','em_analise')),
  importacao_id  uuid REFERENCES importacoes(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tratativas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  multa_ait       text NOT NULL REFERENCES multas(ait) ON DELETE CASCADE,
  status_anterior text NOT NULL,
  status_novo     text NOT NULL,
  observacao      text,
  usuario_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ÍNDICES

CREATE INDEX IF NOT EXISTS idx_multas_unidade ON multas(unidade);
CREATE INDEX IF NOT EXISTS idx_multas_placa   ON multas(placa);
CREATE INDEX IF NOT EXISTS idx_multas_status  ON multas(status);
CREATE INDEX IF NOT EXISTS idx_multas_data    ON multas(data_infracao);
CREATE INDEX IF NOT EXISTS idx_tratativas_ait ON tratativas(multa_ait);

-- TRIGGER updated_at

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS multas_updated_at ON multas;
CREATE TRIGGER multas_updated_at
  BEFORE UPDATE ON multas FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- RLS

ALTER TABLE multas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE tratativas  ENABLE ROW LEVEL SECURITY;
ALTER TABLE importacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE unidades    ENABLE ROW LEVEL SECURITY;

-- Helpers para ler user_metadata do JWT

CREATE OR REPLACE FUNCTION auth_role() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(auth.jwt()->'user_metadata'->>'role', '');
$$;

CREATE OR REPLACE FUNCTION auth_unidade() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(auth.jwt()->'user_metadata'->>'unidade', '');
$$;

-- Políticas: multas

DROP POLICY IF EXISTS "admin_multas"   ON multas;
DROP POLICY IF EXISTS "unidade_multas" ON multas;

CREATE POLICY "admin_multas" ON multas
  FOR ALL TO authenticated
  USING (auth_role() = 'admin');

CREATE POLICY "unidade_multas" ON multas
  FOR SELECT TO authenticated
  USING (auth_role() = 'unidade' AND unidade = auth_unidade());

-- Políticas: tratativas

DROP POLICY IF EXISTS "admin_tratativas"          ON tratativas;
DROP POLICY IF EXISTS "unidade_select_tratativas" ON tratativas;
DROP POLICY IF EXISTS "unidade_insert_tratativas" ON tratativas;

CREATE POLICY "admin_tratativas" ON tratativas
  FOR ALL TO authenticated
  USING (auth_role() = 'admin');

CREATE POLICY "unidade_select_tratativas" ON tratativas
  FOR SELECT TO authenticated
  USING (
    auth_role() = 'unidade' AND
    multa_ait IN (SELECT ait FROM multas WHERE unidade = auth_unidade())
  );

CREATE POLICY "unidade_insert_tratativas" ON tratativas
  FOR INSERT TO authenticated
  WITH CHECK (
    auth_role() = 'unidade' AND
    multa_ait IN (SELECT ait FROM multas WHERE unidade = auth_unidade())
  );

-- Políticas: importacoes (admin only)

DROP POLICY IF EXISTS "admin_importacoes" ON importacoes;
CREATE POLICY "admin_importacoes" ON importacoes
  FOR ALL TO authenticated
  USING (auth_role() = 'admin');

-- Políticas: unidades (leitura para todos autenticados)

DROP POLICY IF EXISTS "read_unidades"  ON unidades;
DROP POLICY IF EXISTS "admin_unidades" ON unidades;

CREATE POLICY "read_unidades" ON unidades
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "admin_unidades" ON unidades
  FOR ALL TO authenticated USING (auth_role() = 'admin');

-- RPC: dashboard_stats (respeitará o RLS de multas automaticamente)

CREATE OR REPLACE FUNCTION dashboard_stats()
RETURNS json LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT json_build_object(
    'total',       COALESCE(SUM(cnt), 0),
    'total_valor', COALESCE(SUM(val), 0),
    'by_status',   COALESCE(json_agg(json_build_object('status', status, 'count', cnt, 'valor', val)), '[]'::json)
  )
  FROM (
    SELECT status, COUNT(*) AS cnt, COALESCE(SUM(valor), 0) AS val
    FROM multas
    GROUP BY status
  ) s;
$$;

-- SEED: unidades detectadas no multas.xlsx

INSERT INTO unidades (nome, codigo) VALUES
  ('CDD Cascavel',                  'CDD CASCAVEL'),
  ('CDD Diadema',                   'CDD DIADEMA'),
  ('CDD Foz do Iguaçu',             'CDD FOZ DO IGUACU'),
  ('CDD Londrina',                  'CDD LONDRINA'),
  ('CDD Praia Grande',              'CDD PRAIA GRANDE'),
  ('CDD São Cristóvão',             'CDD SAO CRISTOVAO'),
  ('CDS Francisco Beltrão',         'CDS FCO BELTRAO'),
  ('Ponta Grossa Empurrada',        'PONTA GROSSA EMPURRADA'),
  ('Ambev - CDD Diadema',           'AMBEV - CDD DIADEMA'),
  ('Ambev - CDD São Cristóvão',     'AMBEV - CDD SAO CRISTOVAO'),
  ('Guarulhos - Decathlon',         'GUARULHOS - DECATHLON'),
  ('Guarulhos - Riachuelo',         'GUARULHOS - RIACHUELO'),
  ('Guarulhos - Carrefour Itapevi', 'GUARULHOS - CARREFOUR ITAPEVI'),
  ('Guarulhos - Carrefour Osasco',  'GUARULHOS - CARREFOUR OSASCO'),
  ('Guarulhos - Renner',            'GUARULHOS -RENNER'),
  ('Duque de Caxias - Renner',      'DUQUE DE CAXIAS - RENNER'),
  ('Duque de Caxias Container',     'DUQUE DE CAXIAS CONTAINER'),
  ('Cajamar - Loggi',               'CAJAMAR - LOGGI'),
  ('Canoas - Loggi',                'CANOAS - LOGGI'),
  ('Itajaí - LOG-IN',               'ITAJAI - LOG-IN'),
  ('Itajaí - Loggi',                'ITAJAI - LOGGI'),
  ('Londrina - Loggi',              'LONDRINA - LOGGI'),
  ('Camaçari',                      'CAMACARI'),
  ('Camaçari - LOG-IN',             'CAMACARI - LOG-IN'),
  ('Diadema',                       'DIADEMA'),
  ('Foz',                           'FOZ'),
  ('Matriz - LOG20',                'MATRIZ - LOG20'),
  ('Santos - Container',            'SANTOS - CONTEINER'),
  ('Operação Frota Concórdia',      'OPERACAO FROTA CONCORDIA')
ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
-- CRIAR PRIMEIRO USUÁRIO ADMIN
-- Execute isso no SQL Editor após criar o usuário no Supabase Auth:
-- 1. Vá em Authentication > Users > Add user
-- 2. Crie o usuário com email/senha
-- 3. Copie o UUID do usuário e cole abaixo:
-- ============================================================
/*
UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data || '{"role":"admin"}'::jsonb
WHERE id = 'SEU-UUID-AQUI';
*/
