import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

function getSupabaseClient(req: express.Request) {
  const url = req.headers["x-supabase-url"] as string || SUPABASE_URL;
  const key = req.headers["x-supabase-anon-key"] as string || SUPABASE_ANON_KEY;
  
  const isConfigured = !!(url && key && !url.includes("your-project") && url !== "https://placeholder-project.supabase.co");
  if (!isConfigured) return null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    return createClient(url, key, {
      auth: {
        persistSession: false
      },
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });
  }
  return createClient(url, key, {
    auth: {
      persistSession: false
    }
  });
}

function getSupabaseAdmin(req: express.Request) {
  const url = req.headers["x-supabase-url"] as string || SUPABASE_URL;
  const key = req.headers["x-supabase-anon-key"] as string || SUPABASE_ANON_KEY;
  const serviceKey = SUPABASE_SERVICE_ROLE_KEY || key;

  const isConfigured = !!(url && key && !url.includes("your-project") && url !== "https://placeholder-project.supabase.co");
  if (!isConfigured) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false
    }
  });
}

async function getSupabaseUser(req: express.Request) {
  const client = getSupabaseClient(req);
  if (!client) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  try {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) {
      return null;
    }
    return user;
  } catch (err) {
    console.error("Error fetching user from Supabase:", err);
    return null;
  }
}

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Database File Path
const DB_PATH = path.join(process.cwd(), "data", "db.json");

// Ensure data directory and database exist
function initDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!fs.existsSync(DB_PATH)) {
    const defaultData = {
      forms: [
        {
          id: "hermes-demo",
          title: "Qualificação de Leads - Hermes Agent",
          description: "Preencha o formulário para qualificar o seu lead e agendar uma ligação imediata com o Hermes Agent.",
          theme: {
            primaryColor: "#4F46E5", // Indigo
            backgroundColor: "#FAF5FF", // Pale purple
            textColor: "#1F2937",
            accentColor: "#F3E8FF"
          },
          questions: [
            {
              id: "q-name",
              type: "text",
              title: "Olá! Qual é o seu nome completo?",
              description: "Para podermos te chamar pelo nome correto na ligação.",
              required: true,
              placeholder: "Digite seu nome..."
            },
            {
              id: "q-company",
              type: "text",
              title: "E qual é o nome da sua empresa?",
              required: true,
              placeholder: "Nome da empresa..."
            },
            {
              id: "q-email",
              type: "email",
              title: "Qual é o seu melhor e-mail?",
              required: true,
              placeholder: "nome@empresa.com"
            },
            {
              id: "q-phone",
              type: "phone",
              title: "Qual é o seu número de WhatsApp/Telefone?",
              description: "O Hermes Agent ligará para você neste número logo após o envio!",
              required: true,
              placeholder: "+55 (11) 99999-9999"
            },
            {
              id: "q-leads",
              type: "choice",
              title: "Quantos leads novos você recebe por mês?",
              required: true,
              choices: [
                "Menos de 50 leads",
                "Entre 50 e 200 leads",
                "Mais de 200 leads"
              ]
            },
            {
              id: "q-rating",
              type: "rating",
              title: "De 1 a 5, quão urgente é sua necessidade de automatizar o contato com leads?",
              description: "Onde 1 é pouco urgente e 5 é extremamente urgente.",
              required: true
            }
          ],
          webhookUrl: "https://webhook.site/placeholder-hermes",
          webhookSecret: "hermes-secret-key-xyz",
          createdAt: new Date().toISOString(),
          views: 42,
          submissionsCount: 15
        }
      ],
      submissions: [
        {
          id: "sub-1",
          formId: "hermes-demo",
          answers: {
            "q-name": "Daniel Neto",
            "q-company": "Daniel Tech LLC",
            "q-email": "dnlmarianoneto@gmail.com",
            "q-phone": "+5511999999999",
            "q-leads": "Entre 50 e 200 leads",
            "q-rating": 5
          },
          createdAt: new Date(Date.now() - 3600000 * 2).toISOString(), // 2 hours ago
          webhookStatus: "success",
          webhookStatusCode: 200,
          webhookResponse: "{\"status\": \"call_queued\", \"agent\": \"Hermes Agent\", \"lead\": \"Daniel Neto\"}"
        }
      ],
      webhookLogs: [
        {
          id: "log-1",
          formId: "hermes-demo",
          submissionId: "sub-1",
          url: "https://webhook.site/placeholder-hermes",
          payload: {
            event: "form_submitted",
            formId: "hermes-demo",
            formTitle: "Qualificação de Leads - Hermes Agent",
            submissionId: "sub-1",
            submittedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
            answers: [
              { questionId: "q-name", questionTitle: "Olá! Qual é o seu nome completo?", questionType: "text", answer: "Daniel Neto" },
              { questionId: "q-company", questionTitle: "E qual é o nome da sua empresa?", questionType: "text", answer: "Daniel Tech LLC" },
              { questionId: "q-email", questionTitle: "Qual é o seu melhor e-mail?", questionType: "email", answer: "dnlmarianoneto@gmail.com" },
              { questionId: "q-phone", questionTitle: "Qual é o seu número de WhatsApp/Telefone?", questionType: "phone", answer: "+5511999999999" },
              { questionId: "q-leads", questionTitle: "Quantos leads novos você recebe por mês?", questionType: "choice", answer: "Entre 50 e 200 leads" },
              { questionId: "q-rating", questionTitle: "De 1 a 5, quão urgente é sua necessidade de automatizar o contato com leads?", questionType: "rating", answer: 5 }
            ]
          },
          statusCode: 200,
          responseBody: "{\"status\": \"call_queued\", \"agent\": \"Hermes Agent\", \"lead\": \"Daniel Neto\"}",
          timestamp: new Date(Date.now() - 3600000 * 2).toISOString()
        }
      ]
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2), "utf-8");
  }
}

// Read database helper
function getDb() {
  initDb();
  try {
    const data = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading database:", error);
    return { forms: [], submissions: [], webhookLogs: [] };
  }
}

// Write database helper
function saveDb(data: any) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (error) {
    console.error("Error writing database:", error);
  }
}

// --- API ENDPOINTS ---

// GET /api/forms - Get all forms
app.get("/api/forms", async (req, res) => {
  const supabase = getSupabaseClient(req);
  if (supabase) {
    const { data, error } = await supabase
      .from("forms")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching forms from Supabase:", error);
      return res.status(500).json({ error: error.message });
    }

    const camelCaseForms = data.map((form: any) => ({
      id: form.id,
      title: form.title,
      description: form.description,
      theme: form.theme,
      questions: form.questions,
      webhookUrl: form.webhook_url,
      webhookSecret: form.webhook_secret,
      views: form.views,
      submissionsCount: form.submissions_count,
      createdAt: form.created_at
    }));

    return res.json(camelCaseForms);
  } else {
    const db = getDb();
    res.json(db.forms);
  }
});

// GET /api/forms/:id - Get a single form
app.get("/api/forms/:id", async (req, res) => {
  const supabase = getSupabaseClient(req);
  if (supabase) {
    const { data, error } = await supabase
      .from("forms")
      .select("*")
      .eq("id", req.params.id)
      .single();

    if (error) {
      console.error(`Error fetching form ${req.params.id} from Supabase:`, error);
      return res.status(404).json({ error: "Formulário não encontrado ou você não tem acesso." });
    }

    return res.json({
      id: data.id,
      title: data.title,
      description: data.description,
      theme: data.theme,
      questions: data.questions,
      webhookUrl: data.webhook_url,
      webhookSecret: data.webhook_secret,
      views: data.views,
      submissionsCount: data.submissions_count,
      createdAt: data.created_at
    });
  } else {
    const db = getDb();
    const form = db.forms.find((f: any) => f.id === req.params.id);
    if (!form) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }
    res.json(form);
  }
});

// GET /api/public/forms/:id - Get form info safely (excluding webhook URL and secrets)
app.get("/api/public/forms/:id", async (req, res) => {
  const supabase = getSupabaseClient(req);
  if (supabase) {
    const { data, error } = await supabase
      .from("forms")
      .select("id, title, description, theme, questions, views, submissions_count, created_at")
      .eq("id", req.params.id)
      .single();

    if (error) {
      console.error(`Error fetching public form ${req.params.id} from Supabase:`, error);
      return res.status(404).json({ error: "Formulário não encontrado" });
    }

    return res.json({
      id: data.id,
      title: data.title,
      description: data.description,
      theme: data.theme,
      questions: data.questions,
      views: data.views,
      submissionsCount: data.submissions_count,
      createdAt: data.created_at
    });
  } else {
    const db = getDb();
    const form = db.forms.find((f: any) => f.id === req.params.id);
    if (!form) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }
    const { webhookUrl, webhookSecret, ...publicForm } = form;
    res.json(publicForm);
  }
});

// POST /api/forms/:id/view - Record a view
app.post("/api/forms/:id/view", async (req, res) => {
  const supabaseAdmin = getSupabaseAdmin(req);
  if (supabaseAdmin) {
    const { data, error: fetchError } = await supabaseAdmin
      .from("forms")
      .select("views")
      .eq("id", req.params.id)
      .single();

    if (fetchError || !data) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }

    const nextViews = (data.views || 0) + 1;

    const { error: updateError } = await supabaseAdmin
      .from("forms")
      .update({ views: nextViews })
      .eq("id", req.params.id);

    if (updateError) {
      console.error("Error updating views in Supabase:", updateError);
      return res.status(500).json({ error: updateError.message });
    }

    return res.json({ success: true, views: nextViews });
  } else {
    const db = getDb();
    const form = db.forms.find((f: any) => f.id === req.params.id);
    if (form) {
      form.views = (form.views || 0) + 1;
      saveDb(db);
      return res.json({ success: true, views: form.views });
    }
    res.status(404).json({ error: "Formulário não encontrado" });
  }
});

// POST /api/forms - Create a form
app.post("/api/forms", async (req, res) => {
  const { title, description, questions, theme, webhookUrl, webhookSecret } = req.body;

  if (!title) {
    return res.status(400).json({ error: "O título do formulário é obrigatório" });
  }

  const formId = "form_" + Math.random().toString(36).substr(2, 9);
  const defaultTheme = theme || {
    primaryColor: "#4F46E5",
    backgroundColor: "#F9FAFB",
    textColor: "#111827",
    accentColor: "#F3F4F6"
  };

  const supabase = getSupabaseClient(req);
  if (supabase) {
    const user = await getSupabaseUser(req);
    if (!user) {
      return res.status(401).json({ error: "Não autorizado. Por favor faça login novamente." });
    }

    const { data, error } = await supabase
      .from("forms")
      .insert({
        id: formId,
        user_id: user.id,
        title,
        description: description || "",
        questions: questions || [],
        theme: defaultTheme,
        webhook_url: webhookUrl || "",
        webhook_secret: webhookSecret || ""
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating form in Supabase:", error);
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json({
      id: data.id,
      title: data.title,
      description: data.description,
      theme: data.theme,
      questions: data.questions,
      webhookUrl: data.webhook_url,
      webhookSecret: data.webhook_secret,
      views: data.views,
      submissionsCount: data.submissions_count,
      createdAt: data.created_at
    });
  } else {
    const db = getDb();
    const newForm = {
      id: formId,
      title,
      description: description || "",
      questions: questions || [],
      theme: defaultTheme,
      webhookUrl: webhookUrl || "",
      webhookSecret: webhookSecret || "",
      createdAt: new Date().toISOString(),
      views: 0,
      submissionsCount: 0
    };

    db.forms.push(newForm);
    saveDb(db);
    res.status(201).json(newForm);
  }
});

// PUT /api/forms/:id - Update a form
app.put("/api/forms/:id", async (req, res) => {
  const { title, description, questions, theme, webhookUrl, webhookSecret } = req.body;

  const supabase = getSupabaseClient(req);
  if (supabase) {
    const updateData: Record<string, any> = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (questions !== undefined) updateData.questions = questions;
    if (theme !== undefined) updateData.theme = theme;
    if (webhookUrl !== undefined) updateData.webhook_url = webhookUrl;
    if (webhookSecret !== undefined) updateData.webhook_secret = webhookSecret;

    const { data, error } = await supabase
      .from("forms")
      .update(updateData)
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating form in Supabase:", error);
      return res.status(500).json({ error: "Não foi possível atualizar o formulário ou você não tem permissão." });
    }

    return res.json({
      id: data.id,
      title: data.title,
      description: data.description,
      theme: data.theme,
      questions: data.questions,
      webhookUrl: data.webhook_url,
      webhookSecret: data.webhook_secret,
      views: data.views,
      submissionsCount: data.submissions_count,
      createdAt: data.created_at
    });
  } else {
    const db = getDb();
    const index = db.forms.findIndex((f: any) => f.id === req.params.id);

    if (index === -1) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }

    const currentForm = db.forms[index];

    db.forms[index] = {
      ...currentForm,
      title: title !== undefined ? title : currentForm.title,
      description: description !== undefined ? description : currentForm.description,
      questions: questions !== undefined ? questions : currentForm.questions,
      theme: theme !== undefined ? theme : currentForm.theme,
      webhookUrl: webhookUrl !== undefined ? webhookUrl : currentForm.webhookUrl,
      webhookSecret: webhookSecret !== undefined ? webhookSecret : currentForm.webhookSecret,
    };

    saveDb(db);
    res.json(db.forms[index]);
  }
});

// DELETE /api/forms/:id - Delete a form
app.delete("/api/forms/:id", async (req, res) => {
  const supabase = getSupabaseClient(req);
  if (supabase) {
    const { error } = await supabase
      .from("forms")
      .delete()
      .eq("id", req.params.id);

    if (error) {
      console.error("Error deleting form from Supabase:", error);
      return res.status(500).json({ error: "Não foi possível remover o formulário ou você não tem permissão." });
    }

    return res.json({ success: true, message: "Formulário removido com sucesso" });
  } else {
    const db = getDb();
    const initialCount = db.forms.length;
    db.forms = db.forms.filter((f: any) => f.id !== req.params.id);

    if (db.forms.length === initialCount) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }

    db.submissions = db.submissions.filter((s: any) => s.formId !== req.params.id);
    db.webhookLogs = db.webhookLogs.filter((l: any) => l.formId !== req.params.id);

    saveDb(db);
    res.json({ success: true, message: "Formulário removido com sucesso" });
  }
});

// GET /api/forms/:id/submissions - Get submissions for a form
app.get("/api/forms/:id/submissions", async (req, res) => {
  const supabase = getSupabaseClient(req);
  if (supabase) {
    const { data, error } = await supabase
      .from("submissions")
      .select("*")
      .eq("form_id", req.params.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching submissions from Supabase:", error);
      return res.status(500).json({ error: error.message });
    }

    const camelCaseSubs = data.map((s: any) => ({
      id: s.id,
      formId: s.form_id,
      answers: s.answers,
      createdAt: s.created_at,
      webhookStatus: s.webhook_status,
      webhookStatusCode: s.webhook_status_code,
      webhookResponse: s.webhook_response
    }));

    return res.json(camelCaseSubs);
  } else {
    const db = getDb();
    const subs = db.submissions.filter((s: any) => s.formId === req.params.id);
    subs.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(subs);
  }
});

// GET /api/forms/:id/webhook-logs - Get webhook logs for a form
app.get("/api/forms/:id/webhook-logs", async (req, res) => {
  const supabase = getSupabaseClient(req);
  if (supabase) {
    const { data, error } = await supabase
      .from("webhook_logs")
      .select("*")
      .eq("form_id", req.params.id)
      .order("timestamp", { ascending: false });

    if (error) {
      console.error("Error fetching webhook logs from Supabase:", error);
      return res.status(500).json({ error: error.message });
    }

    const camelCaseLogs = data.map((l: any) => ({
      id: l.id,
      formId: l.form_id,
      submissionId: l.submission_id,
      url: l.url,
      payload: l.payload,
      statusCode: l.status_code,
      responseBody: l.response_body,
      timestamp: l.timestamp
    }));

    return res.json(camelCaseLogs);
  } else {
    const db = getDb();
    const logs = db.webhookLogs.filter((l: any) => l.formId === req.params.id);
    logs.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    res.json(logs);
  }
});

// POST /api/test-webhook - Directly trigger a test webhook
app.post("/api/test-webhook", async (req, res) => {
  const { webhookUrl, webhookSecret, payload } = req.body;
  if (!webhookUrl) {
    return res.status(400).json({ error: "URL do webhook é necessária" });
  }

  const start = Date.now();
  const testPayload = payload || {
    event: "test_webhook",
    test: true,
    message: "Esta é uma simulação de payload enviada a partir do construtor de formulários.",
    timestamp: new Date().toISOString()
  };

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "FormFlow-Webhook-Client/1.0"
    };

    if (webhookSecret) {
      headers["Authorization"] = `Bearer ${webhookSecret}`;
      headers["X-FormFlow-Signature"] = webhookSecret;
    }

    const webhookResponse = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(testPayload),
      signal: AbortSignal.timeout(8000) // 8 seconds timeout
    });

    const responseBodyText = await webhookResponse.text();
    const duration = Date.now() - start;

    res.json({
      success: webhookResponse.ok,
      statusCode: webhookResponse.status,
      responseBody: responseBodyText.substring(0, 1000), // Cap at 1000 characters
      durationMs: duration
    });
  } catch (error: any) {
    res.json({
      success: false,
      error: error.message || "Erro de conexão",
      durationMs: Date.now() - start
    });
  }
});

// In-memory rate limiter for public form submissions to prevent spam/abuse
const submissionLimits = new Map<string, { count: number; resetTime: number }>();
// Map to track recent phone number submissions to prevent automated call spamming
const recentPhoneSubmissions = new Map<string, number>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const limitWindow = 15 * 60 * 1000; // 15 minutes
  const maxSubmissions = 2; // Strict limit: Max 2 submissions per 15 mins per IP (allows one retry for typos)

  const record = submissionLimits.get(ip);
  if (!record || now > record.resetTime) {
    submissionLimits.set(ip, { count: 1, resetTime: now + limitWindow });
    return true;
  }

  if (record.count >= maxSubmissions) {
    return false;
  }

  record.count += 1;
  return true;
}

// POST /api/forms/:id/submit - Submit answers & trigger webhook
app.post("/api/forms/:id/submit", async (req, res) => {
  let form: any;

  const supabaseAdmin = getSupabaseAdmin(req);
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from("forms")
      .select("*")
      .eq("id", req.params.id)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }

    form = {
      id: data.id,
      title: data.title,
      description: data.description,
      questions: data.questions,
      webhookUrl: data.webhook_url,
      webhookSecret: data.webhook_secret,
      submissionsCount: data.submissions_count
    };
  } else {
    const db = getDb();
    const localForm = db.forms.find((f: any) => f.id === req.params.id);
    if (!localForm) {
      return res.status(404).json({ error: "Formulário não encontrado" });
    }
    form = localForm;
  }

  const { answers, honeypot } = req.body;

  // 1. Honeypot check (Bot protection)
  if (honeypot) {
    console.warn(`[Security Alert] Honeypot triggered by IP: ${req.socket.remoteAddress} on form ${form.id}`);
    return res.json({
      success: true,
      submissionId: "sub_fake" + Math.random().toString(36).substr(2, 9),
      webhookTriggered: false,
      webhookStatus: "none"
    });
  }

  // 2. Rate limiting check (Spam protection)
  const ip = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "unknown";
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ 
      error: "Muitas tentativas de envio a partir deste endereço IP. Por favor, aguarde alguns minutos antes de tentar novamente para evitar spam." 
    });
  }

  if (!answers || typeof answers !== "object") {
    return res.status(400).json({ error: "As respostas são obrigatórias" });
  }

  // 3. Phone number deduplication / cooldown (Twilio budget protection)
  const phoneQuestion = form.questions?.find((q: any) => q.type === 'phone');
  if (phoneQuestion) {
    const phoneNumber = answers[phoneQuestion.id];
    if (phoneNumber) {
      const cleanPhone = String(phoneNumber).replace(/\D/g, "");
      if (cleanPhone) {
        const lastSubmitted = recentPhoneSubmissions.get(cleanPhone);
        const cooldownPeriod = 10 * 60 * 1000; // 10 minutes cooldown per phone number
        if (lastSubmitted && (Date.now() - lastSubmitted < cooldownPeriod)) {
          console.warn(`[Security Alert] Dual-submission blocked for phone: ${cleanPhone} on form ${form.id}`);
          return res.status(429).json({
            error: "Este número de telefone já enviou uma resposta recentemente. Uma tentativa de ligação já está em andamento ou foi realizada há pouco tempo. Por favor, aguarde 10 minutos."
          });
        }
        recentPhoneSubmissions.set(cleanPhone, Date.now());
      }
    }
  }

  const submissionId = "sub_" + Math.random().toString(36).substr(2, 9);
  const submittedAt = new Date().toISOString();

  // Map answers to highly-readable payload for webhooks
  const webhookAnswers = form.questions.map((q: any) => ({
    questionId: q.id,
    questionTitle: q.title,
    questionType: q.type,
    answer: answers[q.id] !== undefined ? answers[q.id] : null
  }));

  const webhookPayload = {
    event: "form_submitted",
    formId: form.id,
    formTitle: form.title,
    submissionId,
    submittedAt,
    answers: webhookAnswers,
    rawAnswers: answers
  };

  let webhookStatus: 'none' | 'success' | 'failed' = 'none';
  let webhookStatusCode: number | undefined = undefined;
  let webhookResponseText = "";

  // Trigger Webhook if configured
  if (form.webhookUrl && form.webhookUrl.trim() !== "") {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "User-Agent": "FormFlow-Webhook-Client/1.0"
      };

      if (form.webhookSecret) {
        headers["Authorization"] = `Bearer ${form.webhookSecret}`;
        headers["X-FormFlow-Signature"] = form.webhookSecret;
      }

      const response = await fetch(form.webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(webhookPayload),
        signal: AbortSignal.timeout(10000) // 10s timeout
      });

      webhookStatusCode = response.status;
      webhookResponseText = await response.text();
      webhookStatus = response.ok ? 'success' : 'failed';

      // Log webhook event
      if (supabaseAdmin) {
        await supabaseAdmin
          .from("webhook_logs")
          .insert({
            id: "log_" + Math.random().toString(36).substr(2, 9),
            form_id: form.id,
            submission_id: submissionId,
            url: form.webhookUrl,
            payload: webhookPayload,
            status_code: response.status,
            response_body: webhookResponseText.substring(0, 1000),
            timestamp: submittedAt
          });
      } else {
        const db = getDb();
        const logEntry = {
          id: "log_" + Math.random().toString(36).substr(2, 9),
          formId: form.id,
          submissionId,
          url: form.webhookUrl,
          payload: webhookPayload,
          statusCode: response.status,
          responseBody: webhookResponseText.substring(0, 1000),
          timestamp: submittedAt
        };
        db.webhookLogs.push(logEntry);
        saveDb(db);
      }

    } catch (err: any) {
      webhookStatus = 'failed';
      webhookResponseText = err.message || "Erro ao conectar com o Webhook";
      
      if (supabaseAdmin) {
        await supabaseAdmin
          .from("webhook_logs")
          .insert({
            id: "log_" + Math.random().toString(36).substr(2, 9),
            form_id: form.id,
            submission_id: submissionId,
            url: form.webhookUrl,
            payload: webhookPayload,
            status_code: 0,
            response_body: webhookResponseText,
            timestamp: submittedAt
          });
      } else {
        const db = getDb();
        const logEntry = {
          id: "log_" + Math.random().toString(36).substr(2, 9),
          formId: form.id,
          submissionId,
          url: form.webhookUrl,
          payload: webhookPayload,
          statusCode: 0,
          responseBody: webhookResponseText,
          timestamp: submittedAt
        };
        db.webhookLogs.push(logEntry);
        saveDb(db);
      }
    }
  }

  // Save submission & Increment count
  if (supabaseAdmin) {
    // 1. Insert submission
    await supabaseAdmin
      .from("submissions")
      .insert({
        id: submissionId,
        form_id: form.id,
        answers,
        webhook_status: webhookStatus,
        webhook_status_code: webhookStatusCode,
        webhook_response: webhookResponseText.substring(0, 500),
        created_at: submittedAt
      });

    // 2. Increment submission count
    const nextSubmissionsCount = (form.submissionsCount || 0) + 1;
    await supabaseAdmin
      .from("forms")
      .update({ submissions_count: nextSubmissionsCount })
      .eq("id", form.id);

  } else {
    const db = getDb();
    const localForm = db.forms.find((f: any) => f.id === req.params.id);
    const newSubmission = {
      id: submissionId,
      formId: form.id,
      answers,
      createdAt: submittedAt,
      webhookStatus,
      webhookStatusCode,
      webhookResponse: webhookResponseText.substring(0, 500)
    };
    db.submissions.push(newSubmission);
    if (localForm) {
      localForm.submissionsCount = (localForm.submissionsCount || 0) + 1;
    }
    saveDb(db);
  }

  res.json({
    success: true,
    submissionId,
    webhookTriggered: form.webhookUrl ? true : false,
    webhookStatus
  });
});

// POST /api/generate-form - Uses Gemini to generate a form structure
app.post("/api/generate-form", async (req, res) => {
  const { prompt } = req.body;
  if (!prompt || typeof prompt !== "string") {
    return res.status(400).json({ error: "O prompt é necessário para gerar o formulário." });
  }

  try {
    const systemInstruction = `Você é um Designer de UX e Especialista em Conversão de Formulários interativos (estilo Typeform). 
Sua tarefa é gerar uma estrutura de formulário em JSON em Português do Brasil com base no pedido do usuário.
Use perguntas envolventes, curtas, focadas em alta conversão.

Você DEVE retornar EXCLUSIVAMENTE um objeto JSON que siga exatamente este esquema:
{
  "title": "Título amigável e focado em conversão",
  "description": "Uma breve descrição explicando o objetivo do formulário ou quebrando objeções",
  "questions": [
    {
      "id": "Um ID de string único e curto (ex: q-nome, q-whatsapp, q-interesse)",
      "type": "text" | "choice" | "email" | "phone" | "number" | "rating" | "date",
      "title": "A pergunta em si (ex: 'Qual o seu WhatsApp para contato?')",
      "description": "Texto auxiliar opcional para dar contexto (opcional)",
      "required": true,
      "placeholder": "Sugestão de placeholder (para tipos text, email, phone, number)",
      "choices": ["Opção 1", "Opção 2"] // Apenas se type for 'choice'
    }
  ]
}

Regras Importantes:
1. Gere entre 4 e 7 perguntas lógicas e bem encadeadas.
2. Certifique-se de incluir perguntas essenciais para automação como Nome, WhatsApp (tipo phone) e E-mail.
3. Se o formulário for para agendamentos ou contato de lead, a última ou penúltima pergunta deve ser um WhatsApp/Telefone para que o robô Hermes Agent possa ligar.
4. Mantenha os campos de identificação de ID coerentes com a pergunta.
5. Retorne SOMENTE o JSON puro, sem formatação markdown (sem \`\`\`json ou semelhantes).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Gere um formulário excelente para este caso de uso: "${prompt}"`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  type: { 
                    type: Type.STRING, 
                    enum: ["text", "choice", "email", "phone", "number", "rating", "date"] 
                  },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  required: { type: Type.BOOLEAN },
                  placeholder: { type: Type.STRING },
                  choices: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                },
                required: ["id", "type", "title", "required"]
              }
            }
          },
          required: ["title", "description", "questions"]
        }
      }
    });

    const formJsonText = response.text;
    const formConfig = JSON.parse(formJsonText);
    
    // Add default theme
    formConfig.theme = {
      primaryColor: "#4F46E5",
      backgroundColor: "#FAF5FF",
      textColor: "#1F2937",
      accentColor: "#F3E8FF"
    };

    res.json(formConfig);
  } catch (error: any) {
    console.error("Gemini Generation Error:", error);
    res.status(500).json({ error: "Erro ao gerar o formulário com IA: " + error.message });
  }
});


// --- INITIALIZE VITE DEV SERVER OR STATIC SERVING ---
async function startServer() {
  initDb();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);

    // Serve index.html for any remaining non-API requests (SPA routing)
    app.use("*", async (req, res, next) => {
      const url = req.originalUrl;
      
      // Exclude API, static assets with extensions, and Vite internals/sources from SPA fallback
      if (
        url.startsWith('/api/') ||
        url.includes('.') ||
        url.startsWith('/@') ||
        url.startsWith('/node_modules/') ||
        url.startsWith('/src/')
      ) {
        return next();
      }

      try {
        const templatePath = path.resolve(process.cwd(), "index.html");
        let template = fs.readFileSync(templatePath, "utf-8");
        // Apply Vite HTML transforms.
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
