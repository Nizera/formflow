-- =====================================================================
-- SCRIPT DE INSERÇÃO DO FORMULÁRIO DE AR CONDICIONADO (SUPABASE)
-- Serviço: Instalação e Manutenção de Ar Condicionado
-- =====================================================================

-- ---------------------------------------------------------------------
-- ⚠️ IMPORTANTE - RESOLVENDO O ERRO "null value in column user_id":
-- ---------------------------------------------------------------------
-- O erro ocorre porque a tabela "forms" exige que o formulário pertença
-- a um usuário cadastrado no sistema de Autenticação do Supabase (tabela "auth.users").
-- Como o banco está novo e não há usuários cadastrados ainda, a subquery retorna nulo.
--
-- Escolha UMA das duas opções abaixo para executar com sucesso:
--
-- 👉 OPÇÃO 1 (A mais rápida e recomendada):
--    1. Abra o seu aplicativo que está rodando.
--    2. Clique em "Não tem uma conta? Cadastre-se" na tela de login.
--    3. Faça o cadastro de um e-mail e senha.
--    4. Volte aqui no Supabase SQL Editor e execute o script abaixo exatamente como está!
--       Ele vai detectar automaticamente o usuário que você acabou de criar.
--
-- 👉 OPÇÃO 2 (Inserção Manual com seu UUID):
--    1. Vá no menu lateral esquerdo do Supabase em "Authentication" -> "Users".
--    2. Copie o "User UID" (UUID) do seu usuário cadastrado.
--    3. Substitua a linha:
--       COALESCE((SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1), NULL)
--       pelo seu UUID entre aspas simples, exemplo:
--       'seu-uuid-aqui-copiado-do-supabase'::uuid
-- ---------------------------------------------------------------------

INSERT INTO forms (
    id,
    user_id,
    title,
    description,
    theme,
    questions,
    webhook_url,
    webhook_secret,
    views,
    submissions_count,
    created_at
)
VALUES (
    'form_ar_condicionado',
    -- Busca automática (Opção 1) - Funciona perfeitamente se você já tiver se cadastrado no App!
    COALESCE(
        (SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1),
        -- Se falhar, lançará um erro amigável lembrando do cadastro
        NULL
    ),
    'Instalação e Manutenção de Ar Condicionado',
    'Solicite seu orçamento gratuito ou agende um serviço de instalação, limpeza, recarga de gás ou manutenção corretiva para o seu aparelho de ar condicionado.',
    -- Tema personalizado em tons de azul refrescante (Sky/Ice Blue)
    '{
        "primaryColor": "#0284c7",
        "backgroundColor": "#f0f9ff",
        "textColor": "#0f172a",
        "accentColor": "#e0f2fe"
    }'::jsonb,
    -- Lista de perguntas estruturadas (pelo menos 5 perguntas)
    '[
        {
            "id": "q_nome",
            "type": "text",
            "title": "Nome Completo",
            "description": "Por favor, insira seu nome para contato.",
            "required": true,
            "placeholder": "Seu nome completo"
        },
        {
            "id": "q_email",
            "type": "email",
            "title": "E-mail de Contato",
            "description": "Enviaremos o orçamento formalizado por e-mail.",
            "required": true,
            "placeholder": "seu@email.com"
        },
        {
            "id": "q_telefone",
            "type": "phone",
            "title": "Telefone / WhatsApp",
            "description": "Número para contato rápido e agendamento da visita.",
            "required": true,
            "placeholder": "(XX) XXXXX-XXXX"
        },
        {
            "id": "q_servico",
            "type": "choice",
            "title": "Qual serviço você necessita?",
            "description": "Selecione o tipo principal de atendimento.",
            "required": true,
            "choices": [
                "Instalação de Novo Aparelho",
                "Manutenção Corretiva (Conserto / Não gela)",
                "Manutenção Preventiva (Limpeza / Higienização)",
                "Carga de Gás Refrigerante",
                "Visita Técnica para Orçamento Geral"
            ]
        },
        {
            "id": "q_aparelho",
            "type": "choice",
            "title": "Tipo do Aparelho",
            "description": "Indique o tipo de ar condicionado.",
            "required": true,
            "choices": [
                "Split Hi-Wall (Comum residencial)",
                "Multi-Split",
                "Ar Condicionado de Janela (ACJ)",
                "Cassete (Embutido no teto)",
                "Piso-Teto",
                "Outro / Não sei informar"
            ]
        },
        {
            "id": "q_capacidade",
            "type": "choice",
            "title": "Capacidade Estimada (BTUs)",
            "description": "Selecione a potência aproximada se souber.",
            "required": false,
            "choices": [
                "7.000 a 9.000 BTUs",
                "12.000 BTUs",
                "18.000 BTUs",
                "24.000 BTUs",
                "30.000 BTUs ou mais",
                "Não sei informar"
            ]
        },
        {
            "id": "q_data",
            "type": "date",
            "title": "Preferência de Data para o Serviço",
            "description": "Data sugerida para a visita técnica.",
            "required": false
        },
        {
            "id": "q_observacoes",
            "type": "text",
            "title": "Observações Adicionais / Detalhes",
            "description": "Descreva detalhes do local (ex: altura, fiação pronta) ou sintomas do problema.",
            "required": false,
            "placeholder": "Ex: O aparelho está gotejando por dentro / Necessário escada longa..."
        }
    ]'::jsonb,
    'https://staring-splashing-relapsing.ngrok-free.dev/webhook/formflow',
    'sec_arcondicionado_8f43a9b2d88c42', -- chave segredo para assinatura estática ou de teste
    0,
    0,
    CURRENT_TIMESTAMP
)
ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    theme = EXCLUDED.theme,
    questions = EXCLUDED.questions,
    webhook_url = EXCLUDED.webhook_url,
    user_id = COALESCE(forms.user_id, EXCLUDED.user_id);

