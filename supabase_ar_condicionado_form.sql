-- =====================================================================
-- SCRIPT DE INSERÇÃO DO FORMULÁRIO DE AR CONDICIONADO (SUPABASE)
-- Serviço: Instalação e Manutenção de Ar Condicionado
-- =====================================================================

-- ---------------------------------------------------------------------
-- ✅ CONFIGURAÇÃO CONCLUÍDA:
-- Este script foi atualizado para usar o UUID do seu usuário cadastrado:
-- '375c7b49-2f2c-49e4-9833-b4f0d614acc4'::uuid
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
    '375c7b49-2f2c-49e4-9833-b4f0d614acc4'::uuid,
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

