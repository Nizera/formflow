-- =====================================================================
-- SCHEMA DE BANCO DE DADOS COMPLETO E SEGURO (SUPABASE)
-- Sistema Multi-Tenant para Hermes Form Builder / Form Flow
-- =====================================================================

-- Habilita a extensão UUID caso seja necessária
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ---------------------------------------------------------------------
-- 1. Tabela de Formulários (FORMS)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS forms (
    id VARCHAR(255) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    theme JSONB NOT NULL DEFAULT '{"primaryColor": "#4F46E5", "backgroundColor": "#F9FAFB", "textColor": "#111827", "accentColor": "#EEF2F6"}'::jsonb,
    questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    webhook_url TEXT,
    webhook_secret TEXT,
    views INTEGER NOT NULL DEFAULT 0,
    submissions_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexar o user_id para garantir buscas ultra rápidas de formulários por usuário
CREATE INDEX IF NOT EXISTS idx_forms_user_id ON forms(user_id);

-- ---------------------------------------------------------------------
-- 2. Tabela de Envios/Respostas (SUBMISSIONS)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS submissions (
    id VARCHAR(255) PRIMARY KEY,
    form_id VARCHAR(255) NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    webhook_status VARCHAR(50) NOT NULL DEFAULT 'none', -- 'none' | 'success' | 'failed'
    webhook_status_code INTEGER,
    webhook_response TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_submissions_form_id ON submissions(form_id);

-- ---------------------------------------------------------------------
-- 3. Tabela de Logs de Webhook (WEBHOOK_LOGS)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhook_logs (
    id VARCHAR(255) PRIMARY KEY,
    form_id VARCHAR(255) REFERENCES forms(id) ON DELETE CASCADE,
    submission_id VARCHAR(255) REFERENCES submissions(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status_code INTEGER,
    response_body TEXT,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_form_id ON webhook_logs(form_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_submission_id ON webhook_logs(submission_id);

-- =====================================================================
-- SEGURANÇA E POLÍTICAS DE CONTROLE DE ACESSO (RLS)
-- =====================================================================

-- Habilitar Row Level Security (RLS) em todas as tabelas
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- POLÍTICAS PARA A TABELA 'FORMS'
-- ---------------------------------------------------------------------

-- 1. Leitura de Formulários:
-- Qualquer pessoa (incluindo usuários anônimos na web) pode visualizar a estrutura de um formulário para respondê-lo.
CREATE POLICY "Permitir leitura pública de formulários para exibição" 
ON forms FOR SELECT 
USING (true);

-- 2. Criação de Formulários:
-- Apenas usuários autenticados no Supabase podem criar formulários, vinculando ao seu próprio user_id.
CREATE POLICY "Permitir criação apenas para usuários autenticados" 
ON forms FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

-- 3. Atualização de Formulários:
-- Apenas o criador/dono do formulário pode editá-lo.
CREATE POLICY "Permitir atualização apenas para o criador" 
ON forms FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 4. Exclusão de Formulários:
-- Apenas o criador/dono do formulário pode excluí-lo.
CREATE POLICY "Permitir exclusão apenas para o criador" 
ON forms FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);


-- ---------------------------------------------------------------------
-- PROTEÇÃO DE COLUNAS SENSÍVEIS (Evitar vazamento de Webhook URL e Secret)
-- ---------------------------------------------------------------------
-- No Supabase (via PostgREST), por padrão, qualquer um com acesso SELECT pode ver todas as colunas.
-- Para blindar o webhook_url e o webhook_secret de usuários anônimos (anon):
REVOKE SELECT ON forms FROM anon;
GRANT SELECT (id, user_id, title, description, theme, questions, views, submissions_count, created_at) ON forms TO anon;

-- Usuários autenticados (os donos) mantêm acesso completo para visualizar seus próprios webhooks na dashboard:
GRANT SELECT ON forms TO authenticated;


-- ---------------------------------------------------------------------
-- POLÍTICAS PARA A TABELA 'SUBMISSIONS'
-- ---------------------------------------------------------------------

-- 1. Envio de Respostas:
-- Qualquer pessoa na web (anônimo) precisa conseguir enviar respostas a um formulário público.
CREATE POLICY "Permitir envio público de respostas" 
ON submissions FOR INSERT 
WITH CHECK (true);

-- 2. Visualização de Respostas:
-- Apenas o dono do formulário correspondente (forms.user_id) pode ver as respostas enviadas.
CREATE POLICY "Permitir leitura de respostas apenas para o dono do formulário" 
ON submissions FOR SELECT 
TO authenticated 
USING (
    auth.uid() = (
        SELECT f.user_id 
        FROM forms f 
        WHERE f.id = submissions.form_id
    )
);

-- 3. Edição/Exclusão de Respostas:
-- Apenas o dono do formulário correspondente pode alterar ou apagar respostas.
CREATE POLICY "Permitir modificação de respostas apenas para o dono do formulário" 
ON submissions FOR ALL 
TO authenticated 
USING (
    auth.uid() = (
        SELECT f.user_id 
        FROM forms f 
        WHERE f.id = submissions.form_id
    )
);


-- ---------------------------------------------------------------------
-- POLÍTICAS PARA A TABELA 'WEBHOOK_LOGS'
-- ---------------------------------------------------------------------

-- Apenas o dono do formulário correspondente pode ver ou gerenciar os logs de webhook.
CREATE POLICY "Acesso completo aos logs de webhook apenas para o dono do formulário" 
ON webhook_logs FOR ALL 
TO authenticated 
USING (
    auth.uid() = (
        SELECT f.user_id 
        FROM forms f 
        WHERE f.id = webhook_logs.form_id
    )
);
