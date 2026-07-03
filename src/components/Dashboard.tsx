import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  Sparkles, 
  ArrowRight, 
  Settings, 
  ListTodo, 
  Logs, 
  ExternalLink, 
  Save, 
  Check, 
  AlertCircle, 
  Globe, 
  Eye, 
  RotateCcw, 
  ChevronRight, 
  User, 
  Briefcase, 
  Phone, 
  Clock, 
  FileSpreadsheet, 
  HelpCircle,
  TrendingUp,
  RefreshCw,
  Copy,
  Send,
  LogOut,
  Lock,
  Mail,
  Database,
  Sliders,
  ShieldCheck
} from 'lucide-react';
import { Form, Question, QuestionType, FormTheme } from '../types';
import { 
  supabase, 
  isSupabaseConfigured, 
  getSupabaseHeaders, 
  saveLocalSupabaseConfig, 
  clearLocalSupabaseConfig, 
  supabaseUrl, 
  supabaseAnonKey 
} from '../lib/supabase';

export default function Dashboard() {
  const [forms, setForms] = useState<Form[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'forms' | 'builder' | 'submissions' | 'webhooks'>('forms');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Auth States
  const [session, setSession] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [localSession, setLocalSession] = useState<any>(() => {
    return typeof window !== 'undefined' ? localStorage.getItem('FORMFLOW_DEMO_LOGGED_IN') : null;
  });
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // Dynamic Supabase config states
  const [configUrl, setConfigUrl] = useState(supabaseUrl || '');
  const [configKey, setConfigKey] = useState(supabaseAnonKey || '');
  const [showConfigPanel, setShowConfigPanel] = useState(false);

  // Builder States
  const [selectedForm, setSelectedForm] = useState<Form | null>(null);
  const [builderTitle, setBuilderTitle] = useState('');
  const [builderDesc, setBuilderDesc] = useState('');
  const [builderQuestions, setBuilderQuestions] = useState<Question[]>([]);
  const [builderTheme, setBuilderTheme] = useState<FormTheme>({
    primaryColor: '#4F46E5',
    backgroundColor: '#FAF5FF',
    textColor: '#1F2937',
    accentColor: '#F3E8FF'
  });
  const [builderWebhookUrl, setBuilderWebhookUrl] = useState('');
  const [builderWebhookSecret, setBuilderWebhookSecret] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  // Submissions States
  const [submissionForm, setSubmissionForm] = useState<Form | null>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [expandedSubmission, setExpandedSubmission] = useState<string | null>(null);

  // Webhook Logs States
  const [logForm, setLogForm] = useState<Form | null>(null);
  const [webhookLogs, setWebhookLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [expandedLog, setExpandedLog] = useState<string | null>(null);

  // Webhook Tester States
  const [testUrl, setTestUrl] = useState('');
  const [testSecret, setTestSecret] = useState('');
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);

  const isLoggedIn = !!(session || localSession);

  // Authorized API Request Helper
  const apiFetch = async (url: string, options: any = {}) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...getSupabaseHeaders(),
      ...(options.headers || {})
    };
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
    return fetch(url, {
      ...options,
      headers
    });
  };

  // Set up auth state listeners
  useEffect(() => {
    if (isSupabaseConfigured) {
      // Get current session
      supabase.auth.getSession().then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
      });

      // Listen for auth state changes
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
      });

      return () => subscription.unsubscribe();
    }
  }, []);

  // Handle Sign-In or Sign-Up with Supabase Auth
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword.trim()) {
      showNotification('error', 'Por favor, preencha todos os campos.');
      return;
    }
    if (authPassword.length < 6) {
      showNotification('error', 'A senha deve conter pelo menos 6 caracteres.');
      return;
    }

    try {
      setAuthLoading(true);
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
        
        if (data.user && data.session) {
          showNotification('success', 'Cadastro realizado e login efetuado com sucesso!');
        } else {
          showNotification('success', 'Cadastro realizado com sucesso! Verifique seu e-mail de confirmação.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
        showNotification('success', 'Acesso autorizado com sucesso!');
      }
    } catch (err: any) {
      console.error(err);
      showNotification('error', err.message || 'Erro ao processar autenticação.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Handle local offline bypass login
  const handleDemoLogin = () => {
    localStorage.setItem('FORMFLOW_DEMO_LOGGED_IN', 'true');
    setLocalSession('true');
    setUser({ email: 'demo@formflow.local', id: 'demo-user-id' });
    showNotification('success', 'Acessando no modo de demonstração offline.');
  };

  // Dynamic config save
  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!configUrl.trim() || !configKey.trim()) {
      showNotification('error', 'Preencha a URL e a Anon Key do Supabase.');
      return;
    }
    saveLocalSupabaseConfig(configUrl, configKey);
    showNotification('success', 'Conexão Supabase salva com sucesso! Recarregando...');
  };

  const handleClearConfig = () => {
    clearLocalSupabaseConfig();
    showNotification('success', 'Conexão Supabase redefinida. Recarregando...');
  };

  // Sign out handler
  const handleLogout = async () => {
    try {
      if (session) {
        await supabase.auth.signOut();
      }
      localStorage.removeItem('FORMFLOW_DEMO_LOGGED_IN');
      setLocalSession(null);
      setUser(null);
      showNotification('success', 'Sessão encerrada com sucesso.');
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Erro ao encerrar sessão.');
    }
  };

  // Load All Forms
  const loadForms = async () => {
    try {
      setLoading(true);
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('forms')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;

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
        setForms(camelCaseForms);
      } else {
        const res = await apiFetch('/api/forms');
        if (res.ok) {
          const data = await res.json();
          setForms(data);
        }
      }
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Falha ao carregar formulários: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn) {
      loadForms();
    } else {
      setForms([]);
      setLoading(false);
    }
  }, [session, localSession]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Create New Empty Form
  const handleCreateNewForm = () => {
    setSelectedForm(null);
    setBuilderTitle('Novo Formulário de Captura');
    setBuilderDesc('Qualificação rápida de leads para automações.');
    setBuilderQuestions([
      {
        id: 'q-nome',
        type: 'text',
        title: 'Como podemos te chamar?',
        required: true,
        placeholder: 'Digite seu nome completo...'
      },
      {
        id: 'q-phone',
        type: 'phone',
        title: 'Qual o seu melhor WhatsApp com DDD?',
        description: 'O Hermes Agent fará uma ligação para este número.',
        required: true,
        placeholder: '(99) 99999-9999'
      }
    ]);
    setBuilderTheme({
      primaryColor: '#4F46E5',
      backgroundColor: '#FAF5FF',
      textColor: '#1F2937',
      accentColor: '#F3E8FF'
    });
    setBuilderWebhookUrl('');
    setBuilderWebhookSecret('');
    setAiPrompt('');
    setActiveTab('builder');
  };

  // Select Form for Editing
  const handleEditForm = (form: Form) => {
    setSelectedForm(form);
    setBuilderTitle(form.title);
    setBuilderDesc(form.description || '');
    setBuilderQuestions(form.questions);
    setBuilderTheme(form.theme || {
      primaryColor: '#4F46E5',
      backgroundColor: '#FAF5FF',
      textColor: '#1F2937',
      accentColor: '#F3E8FF'
    });
    setBuilderWebhookUrl(form.webhookUrl || '');
    setBuilderWebhookSecret(form.webhookSecret || '');
    setActiveTab('builder');
  };

  // AI-Generation function utilizing Gemini on Backend
  const handleGenerateWithAI = async () => {
    if (!aiPrompt.trim()) {
      showNotification('error', 'Digite um prompt para guiar a inteligência artificial.');
      return;
    }

    try {
      setAiGenerating(true);
      const res = await apiFetch('/api/generate-form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt })
      });

      if (!res.ok) {
        throw new Error('Falha no processamento da IA');
      }

      const data = await res.json();
      setBuilderTitle(data.title);
      setBuilderDesc(data.description);
      setBuilderQuestions(data.questions);
      setBuilderTheme(data.theme);
      showNotification('success', 'Formulário gerado com IA com sucesso!');
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Erro ao processar IA: ' + err.message);
    } finally {
      setAiGenerating(false);
    }
  };

  // Add Question to Builder
  const handleAddQuestion = (type: QuestionType) => {
    const id = `q-${Math.random().toString(36).substr(2, 5)}`;
    const newQuestion: Question = {
      id,
      type,
      title: type === 'choice' ? 'Selecione uma das opções abaixo:' : 'Nova Pergunta:',
      required: true,
      placeholder: '',
      choices: type === 'choice' ? ['Opção 1', 'Opção 2', 'Opção 3'] : undefined
    };
    setBuilderQuestions([...builderQuestions, newQuestion]);
  };

  // Remove Question from Builder
  const handleRemoveQuestion = (id: string) => {
    setBuilderQuestions(builderQuestions.filter(q => q.id !== id));
  };

  // Update Question Field
  const handleUpdateQuestion = (id: string, updates: Partial<Question>) => {
    setBuilderQuestions(builderQuestions.map(q => q.id === id ? { ...q, ...updates } : q));
  };

  // Save Builder Form
  const handleSaveForm = async () => {
    if (!builderTitle.trim()) {
      showNotification('error', 'O título do formulário é obrigatório.');
      return;
    }

    if (builderQuestions.length === 0) {
      showNotification('error', 'Adicione pelo menos 1 pergunta ao formulário.');
      return;
    }

    const payload = {
      title: builderTitle,
      description: builderDesc,
      questions: builderQuestions,
      theme: builderTheme,
      webhookUrl: builderWebhookUrl,
      webhookSecret: builderWebhookSecret
    };

    try {
      if (isSupabaseConfigured) {
        if (selectedForm) {
          // Edit Mode
          const { error } = await supabase
            .from('forms')
            .update({
              title: builderTitle,
              description: builderDesc,
              questions: builderQuestions,
              theme: builderTheme,
              webhook_url: builderWebhookUrl,
              webhook_secret: builderWebhookSecret
            })
            .eq('id', selectedForm.id);
          if (error) throw error;
        } else {
          // Create Mode
          const formId = `form_${Math.random().toString(36).substr(2, 9)}`;
          const { error } = await supabase
            .from('forms')
            .insert({
              id: formId,
              title: builderTitle,
              description: builderDesc,
              questions: builderQuestions,
              theme: builderTheme,
              webhook_url: builderWebhookUrl,
              webhook_secret: builderWebhookSecret,
              user_id: user?.id
            });
          if (error) throw error;
        }
        showNotification('success', selectedForm ? 'Formulário atualizado com sucesso!' : 'Formulário criado com sucesso!');
        await loadForms();
        setActiveTab('forms');
      } else {
        let res;
        if (selectedForm) {
          // Edit Mode
          res = await apiFetch(`/api/forms/${selectedForm.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } else {
          // Create Mode
          res = await apiFetch('/api/forms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }

        if (res.ok) {
          showNotification('success', selectedForm ? 'Formulário atualizado com sucesso!' : 'Formulário criado com sucesso!');
          await loadForms();
          setActiveTab('forms');
        } else {
          const errData = await res.json();
          throw new Error(errData.error || 'Erro ao salvar');
        }
      }
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Falha ao salvar formulário: ' + err.message);
    }
  };

  // Delete Form
  const handleDeleteForm = async (id: string) => {
    if (!confirm('Deseja realmente excluir este formulário? Todos os leads e webhooks logs salvos para ele também serão removidos.')) {
      return;
    }

    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('forms')
          .delete()
          .eq('id', id);
        if (error) throw error;
        
        showNotification('success', 'Formulário excluído com sucesso.');
        loadForms();
        if (submissionForm?.id === id) setSubmissionForm(null);
        if (logForm?.id === id) setLogForm(null);
      } else {
        const res = await apiFetch(`/api/forms/${id}`, { method: 'DELETE' });
        if (res.ok) {
          showNotification('success', 'Formulário excluído com sucesso.');
          loadForms();
          if (submissionForm?.id === id) setSubmissionForm(null);
          if (logForm?.id === id) setLogForm(null);
        }
      }
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Erro ao remover formulário: ' + err.message);
    }
  };

  // Load Submissions
  const handleViewSubmissions = async (form: Form) => {
    setSubmissionForm(form);
    setActiveTab('submissions');
    try {
      setLoadingSubmissions(true);
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('submissions')
          .select('*')
          .eq('form_id', form.id)
          .order('created_at', { ascending: false });
        if (error) throw error;

        const camelCaseSubmissions = data.map((sub: any) => ({
          id: sub.id,
          formId: sub.form_id,
          answers: sub.answers,
          webhookStatus: sub.webhook_status,
          webhookStatusCode: sub.webhook_status_code,
          webhookResponse: sub.webhook_response,
          createdAt: sub.created_at
        }));
        setSubmissions(camelCaseSubmissions);
      } else {
        const res = await apiFetch(`/api/forms/${form.id}/submissions`);
        if (res.ok) {
          const data = await res.json();
          setSubmissions(data);
        }
      }
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Erro ao carregar leads: ' + err.message);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  // Load Webhook Logs
  const handleViewWebhookLogs = async (form: Form) => {
    setLogForm(form);
    setActiveTab('webhooks');
    setTestUrl(form.webhookUrl || '');
    setTestSecret(form.webhookSecret || '');
    setTestResult(null);
    try {
      setLoadingLogs(true);
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('webhook_logs')
          .select('*')
          .eq('form_id', form.id)
          .order('timestamp', { ascending: false });
        if (error) throw error;

        const camelCaseLogs = data.map((log: any) => ({
          id: log.id,
          formId: log.form_id,
          submissionId: log.submission_id,
          url: log.url,
          payload: log.payload,
          statusCode: log.status_code,
          responseBody: log.response_body,
          timestamp: log.timestamp
        }));
        setWebhookLogs(camelCaseLogs);
      } else {
        const res = await apiFetch(`/api/forms/${form.id}/webhook-logs`);
        if (res.ok) {
          const data = await res.json();
          setWebhookLogs(data);
        }
      }
    } catch (err: any) {
      console.error(err);
      showNotification('error', 'Erro ao carregar histórico de webhooks: ' + err.message);
    } finally {
      setLoadingLogs(false);
    }
  };

  // Trigger Webhook Test Execution
  const handleRunWebhookTest = async () => {
    if (!testUrl.trim()) {
      showNotification('error', 'Por favor, insira uma URL de webhook válida para testar.');
      return;
    }

    try {
      setTestingWebhook(true);
      setTestResult(null);

      // Create dummy webhook mock data
      const mockAnswers = logForm 
        ? logForm.questions.map((q: any) => ({
            questionId: q.id,
            questionTitle: q.title,
            questionType: q.type,
            answer: q.type === 'phone' ? '+5511999999999' : q.type === 'email' ? 'leads@hermesagent.com' : 'Teste de Resposta'
          }))
        : [
            { questionId: 'q-nome', questionTitle: 'Nome', questionType: 'text', answer: 'Daniel Neto' },
            { questionId: 'q-phone', questionTitle: 'WhatsApp', questionType: 'phone', answer: '+5511999999999' }
          ];

      const payload = {
        event: "test_webhook",
        formId: logForm?.id || "test-form-id",
        formTitle: logForm?.title || "Formulário de Teste",
        submissionId: "test_sub_abc123",
        submittedAt: new Date().toISOString(),
        answers: mockAnswers,
        test: true
      };

      const res = await apiFetch('/api/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: testUrl,
          webhookSecret: testSecret,
          payload
        })
      });

      if (res.ok) {
        const result = await res.json();
        setTestResult(result);
        if (result.success) {
          showNotification('success', 'Webhook testado! Retorno de sucesso (2xx).');
        } else {
          showNotification('error', 'O servidor de webhook retornou um erro.');
        }
      }
    } catch (err: any) {
      setTestResult({ success: false, error: err.message || 'Falha de conexão física.' });
      showNotification('error', 'Erro de envio do webhook.');
    } finally {
      setTestingWebhook(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showNotification('success', 'Link copiado para a área de transferência!');
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
        <AnimatePresence>
          {notification && (
            <motion.div 
              initial={{ opacity: 0, y: -50 }}
              animate={{ opacity: 1, y: 16 }}
              exit={{ opacity: 0, y: -50 }}
              className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 font-medium text-sm text-white ${
                notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {notification.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{notification.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="max-w-md w-full space-y-6">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl space-y-6"
          >
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-xl shadow-lg shadow-indigo-100 mx-auto">
                FF
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">FormFlow</h1>
              <p className="text-sm text-slate-500">
                Acesse seu painel exclusivo de formulários para o Hermes Agent.
              </p>
            </div>

            {/* Check if Supabase has been configured */}
            {isSupabaseConfigured ? (
              <div className="space-y-6">
                <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-800 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    Banco de Dados Supabase Conectado
                    {localStorage.getItem('FORMFLOW_SUPABASE_URL') && (
                      <button 
                        onClick={handleClearConfig}
                        className="ml-2 underline hover:text-rose-700 cursor-pointer"
                      >
                        (Desconectar)
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleAuth} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase block">E-mail</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input
                        type="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="seu@email.com"
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-slate-800"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase block">Senha (mínimo 6 caracteres)</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input
                        type="password"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-slate-800"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold rounded-xl shadow-lg shadow-indigo-150 transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {authLoading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>{isSignUp ? 'Cadastrar e Entrar' : 'Acessar Painel'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="text-center pt-2 border-t border-slate-100 flex flex-col gap-2">
                  <button
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition cursor-pointer"
                  >
                    {isSignUp ? 'Já tem uma conta? Faça login' : 'Não tem uma conta? Cadastre-se'}
                  </button>
                  
                  <button
                    onClick={() => setShowConfigPanel(true)}
                    className="text-xs font-medium text-slate-400 hover:text-slate-600 transition cursor-pointer"
                  >
                    Reconfigurar conexão do banco de dados
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl space-y-2 text-xs text-amber-800 font-medium">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertCircle className="w-4.5 h-4.5 text-amber-600 shrink-0" />
                    Banco de Dados Supabase não Configurado
                  </div>
                  <p className="leading-relaxed">
                    Nenhuma variável de ambiente encontrada para o Supabase. Para utilizar contas reais e manter os formulários de leads salvos na nuvem, configure abaixo ou acesse no modo offline.
                  </p>
                </div>

                <div className="space-y-2.5 pt-2">
                  <button
                    onClick={handleDemoLogin}
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-md transition duration-150 flex items-center justify-center gap-2 cursor-pointer text-sm"
                  >
                    <Sliders className="w-4.5 h-4.5" />
                    Entrar no Modo de Demonstração (Local)
                  </button>

                  <div className="relative flex py-2 items-center">
                    <div className="flex-grow border-t border-slate-200"></div>
                    <span className="flex-shrink mx-4 text-slate-400 text-[10px] font-bold uppercase tracking-wider">Ou Conecte seu Supabase</span>
                    <div className="flex-grow border-t border-slate-200"></div>
                  </div>

                  <button
                    onClick={() => setShowConfigPanel(true)}
                    className="w-full py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs transition duration-150 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Database className="w-4 h-4 text-indigo-600" />
                    Inserir Credenciais do Supabase
                  </button>
                </div>
              </div>
            )}
          </motion.div>

          {/* Configuration modal panel */}
          <AnimatePresence>
            {showConfigPanel && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-600" />
                    Configuração Supabase
                  </h3>
                  <button 
                    onClick={() => setShowConfigPanel(false)}
                    className="text-xs font-bold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg"
                  >
                    Fechar
                  </button>
                </div>
                
                <form onSubmit={handleSaveConfig} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Supabase Project URL</label>
                    <input
                      type="url"
                      value={configUrl}
                      onChange={(e) => setConfigUrl(e.target.value)}
                      placeholder="https://xxxx.supabase.co"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Supabase Anon Key</label>
                    <textarea
                      value={configKey}
                      onChange={(e) => setConfigKey(e.target.value)}
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none h-16 resize-none"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition duration-150"
                  >
                    Salvar e Recarregar Painel
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      
      {/* Top Banner with dynamic Notification Popup */}
      <AnimatePresence>
        {notification && (
          <motion.div 
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 16 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 font-medium text-sm text-white ${
              notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
            }`}
            id="notification-popup"
          >
            {notification.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Admin Header Navigation */}
      <header className="bg-white border-b border-slate-200/80 px-6 py-4 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-lg shadow-md shadow-indigo-100">
              FF
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-950 font-sans">FormFlow</h1>
              <p className="text-xs text-slate-500 font-medium">Construtor de Formulários Inteligentes para Hermes Agent</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('forms')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-2 cursor-pointer ${
                activeTab === 'forms' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'hover:bg-slate-100 text-slate-600'
              }`}
              id="tab-forms"
            >
              <ListTodo className="w-4 h-4" />
              Meus Formulários
            </button>

            <button
              onClick={handleCreateNewForm}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl transition duration-150 flex items-center gap-1.5 shadow-md shadow-indigo-100 cursor-pointer"
              id="new-form-btn-header"
            >
              <Plus className="w-4 h-4" />
              Criar Formulário
            </button>

            {user && (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="hidden md:flex flex-col text-right">
                  <span className="text-xs font-bold text-slate-800 leading-none">{user.email}</span>
                  <span className="text-[10px] text-slate-400 font-medium mt-0.5">Usuário Autenticado</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition duration-150 cursor-pointer"
                  title="Sair da Conta"
                  id="logout-btn"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Dashboard Body Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6">
        <AnimatePresence mode="wait">
          
          {/* TAB 1: FORMULARIOS LIST */}
          {activeTab === 'forms' && (
            <motion.div 
              key="forms-list-tab"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Formulários de Atendimento</h2>
                  <p className="text-sm text-slate-500">Gerencie seus formulários e configure as conexões de webhook do Hermes Agent.</p>
                </div>
                <button
                  onClick={loadForms}
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                  title="Atualizar dados"
                  id="refresh-forms-btn"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
              </div>

              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-150 shadow-sm">
                  <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-500">Carregando seus formulários...</p>
                </div>
              ) : forms.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center max-w-md mx-auto">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <ListTodo className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 mb-1">Nenhum formulário ativo</h3>
                  <p className="text-sm text-slate-500 mb-6">Comece criando o seu primeiro formulário de captura ou gere um instantaneamente usando Inteligência Artificial.</p>
                  <button
                    onClick={handleCreateNewForm}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow"
                    id="new-form-btn-empty"
                  >
                    <Plus className="w-4 h-4" />
                    Criar Formulário
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="forms-grid">
                  {forms.map((form) => {
                    const shareUrl = `${window.location.origin}/form/${form.id}`;
                    const conversionRate = form.views > 0 
                      ? Math.round(((form.submissionsCount || 0) / form.views) * 100) 
                      : 0;

                    return (
                      <div 
                        key={form.id}
                        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between"
                        id={`form-card-${form.id}`}
                      >
                        {/* Card Top Details */}
                        <div className="p-6 space-y-4">
                          <div className="flex justify-between items-start">
                            <div className="space-y-1">
                              <h3 className="font-bold text-slate-900 text-lg leading-snug hover:text-indigo-600 transition-colors">
                                {form.title}
                              </h3>
                              {form.description && (
                                <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed">
                                  {form.description}
                                </p>
                              )}
                            </div>
                            <span 
                              className="w-3.5 h-3.5 rounded-full shrink-0 mt-1" 
                              style={{ backgroundColor: form.theme?.primaryColor || '#4F46E5' }} 
                              title="Cor de Destaque"
                            />
                          </div>

                          {/* Quick Stats Grid */}
                          <div className="grid grid-cols-3 gap-2 bg-slate-50/70 p-3 rounded-xl border border-slate-100 font-mono text-center">
                            <div>
                              <span className="block text-[10px] font-bold text-slate-400 uppercase">Visualizações</span>
                              <span className="text-sm font-black text-slate-800">{form.views || 0}</span>
                            </div>
                            <div>
                              <span className="block text-[10px] font-bold text-slate-400 uppercase">Respostas</span>
                              <span className="text-sm font-black text-indigo-600">{form.submissionsCount || 0}</span>
                            </div>
                            <div>
                              <span className="block text-[10px] font-bold text-slate-400 uppercase">Conversão</span>
                              <span className="text-sm font-black text-emerald-600">{conversionRate}%</span>
                            </div>
                          </div>

                          {/* Connection Badge */}
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100/60 px-3 py-1.5 rounded-lg border border-slate-150/60 w-fit">
                            <Globe className="w-3.5 h-3.5 text-slate-400" />
                            {form.webhookUrl ? (
                              <span className="text-indigo-600 truncate max-w-[200px]" title={form.webhookUrl}>
                                Webhook: {form.webhookUrl}
                              </span>
                            ) : (
                              <span className="text-slate-500">Sem Webhook Configurado</span>
                            )}
                          </div>
                        </div>

                        {/* Card Actions Panel */}
                        <div className="border-t border-slate-150 px-6 py-4 bg-slate-50 flex items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleEditForm(form)}
                              className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-lg transition text-xs cursor-pointer"
                              id={`edit-btn-${form.id}`}
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => handleViewSubmissions(form)}
                              className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-indigo-600 font-bold rounded-lg transition text-xs cursor-pointer flex items-center gap-1"
                              id={`leads-btn-${form.id}`}
                            >
                              Leads
                            </button>
                            {form.webhookUrl && (
                              <button
                                onClick={() => handleViewWebhookLogs(form)}
                                className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-lg transition cursor-pointer"
                                title="Histórico de Webhooks"
                                id={`webhook-logs-btn-${form.id}`}
                              >
                                <Logs className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <a 
                              href={`/form/${form.id}`} 
                              target="_blank" 
                              rel="noreferrer"
                              className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition"
                              title="Visualizar Formulário Público"
                              id={`view-form-btn-${form.id}`}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                            <button
                              onClick={() => copyToClipboard(shareUrl)}
                              className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition"
                              title="Copiar Link de Compartilhamento"
                              id={`copy-link-${form.id}`}
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteForm(form.id)}
                              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Deletar Formulário"
                              id={`delete-btn-${form.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 2: FORM BUILDER */}
          {activeTab === 'builder' && (
            <motion.div 
              key="form-builder-tab"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-8"
              id="form-builder-container"
            >
              
              {/* Builder Header Navigation */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {selectedForm ? 'Editar Formulário' : 'Novo Construtor de Formulário'}
                  </h2>
                  <p className="text-sm text-slate-500">Desenhe os campos manualmente ou utilize a IA para criar um formulário focado no Hermes Agent.</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setActiveTab('forms')}
                    className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl font-bold text-sm transition"
                    id="cancel-builder-btn"
                  >
                    Voltar
                  </button>
                  <button
                    onClick={handleSaveForm}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm transition flex items-center gap-2 shadow-lg shadow-indigo-100 cursor-pointer"
                    id="save-form-btn"
                  >
                    <Save className="w-4 h-4" />
                    Salvar Formulário
                  </button>
                </div>
              </div>

              {/* Two Column Layout: Editor Options & Form Generator Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* Column 1 & 2: Builder Editor Canvas */}
                <div className="lg:col-span-2 space-y-6">
                  
                  {/* Card: Basic Settings */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Settings className="w-5 h-5 text-slate-400" />
                      Configurações Gerais
                    </h3>

                    <div className="grid grid-cols-1 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Título do Formulário</label>
                        <input
                          type="text"
                          value={builderTitle}
                          onChange={(e) => setBuilderTitle(e.target.value)}
                          placeholder="Ex: Qualificação de Leads - Imobiliária XYZ"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-600 bg-slate-50/50 font-medium text-slate-800"
                          id="builder-title-input"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Descrição / Subtítulo</label>
                        <textarea
                          value={builderDesc}
                          onChange={(e) => setBuilderDesc(e.target.value)}
                          placeholder="Uma frase persuasiva que estimula a pessoa a enviar as respostas."
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-600 bg-slate-50/50 text-slate-600 text-sm leading-relaxed"
                          rows={2}
                          id="builder-desc-input"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card: Form Questions Editor */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
                        <ListTodo className="w-5 h-5 text-indigo-500" />
                        Estrutura de Perguntas
                      </h3>
                      
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-mono font-bold px-2 py-1 bg-slate-100 text-slate-500 rounded-lg border border-slate-200/50">
                          {builderQuestions.length} perguntas
                        </span>
                      </div>
                    </div>

                    {/* Empty Questions State */}
                    {builderQuestions.length === 0 ? (
                      <div className="text-center py-12 bg-slate-50/40 rounded-xl border border-dashed border-slate-200">
                        <p className="text-slate-400 text-sm font-medium">Nenhuma pergunta configurada neste formulário.</p>
                        <p className="text-slate-400 text-xs mt-1">Utilize os botões abaixo ou gere com IA acima para adicionar perguntas.</p>
                      </div>
                    ) : (
                      <div className="space-y-6" id="questions-list-editor">
                        {builderQuestions.map((q, index) => (
                          <div 
                            key={q.id}
                            className="p-5 rounded-xl border border-slate-200/80 bg-slate-55/30 hover:border-slate-300 transition relative space-y-4"
                            id={`question-editor-card-${q.id}`}
                          >
                            {/* Question Header Actions */}
                            <div className="flex justify-between items-center">
                              <span className="text-xs font-mono font-black text-slate-400 uppercase tracking-widest">
                                Pergunta {index + 1} • {q.type.toUpperCase()}
                              </span>
                              
                              <button
                                onClick={() => handleRemoveQuestion(q.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Excluir Pergunta"
                                id={`delete-question-${q.id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Question Edit Input Fields */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                              <div className="md:col-span-8 space-y-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">A pergunta</label>
                                <input
                                  type="text"
                                  value={q.title}
                                  onChange={(e) => handleUpdateQuestion(q.id, { title: e.target.value })}
                                  placeholder="Qual o seu nome?"
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-600 bg-white text-sm font-bold text-slate-800"
                                />
                              </div>

                              <div className="md:col-span-4 space-y-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Mapeamento ID (Lead)</label>
                                <input
                                  type="text"
                                  value={q.id}
                                  onChange={(e) => handleUpdateQuestion(q.id, { id: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '') })}
                                  placeholder="q-nome"
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-600 bg-white text-xs font-mono text-slate-500"
                                />
                              </div>

                              <div className="md:col-span-8 space-y-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Subtítulo / Ajuda (Opcional)</label>
                                <input
                                  type="text"
                                  value={q.description || ''}
                                  onChange={(e) => handleUpdateQuestion(q.id, { description: e.target.value })}
                                  placeholder="Digite sem o DDD..."
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-600 bg-white text-xs text-slate-500"
                                />
                              </div>

                              <div className="md:col-span-4 space-y-1 flex items-end">
                                <label className="flex items-center gap-2 cursor-pointer p-2.5 hover:bg-slate-50 rounded-lg w-full border border-slate-200">
                                  <input
                                    type="checkbox"
                                    checked={q.required}
                                    onChange={(e) => handleUpdateQuestion(q.id, { required: e.target.checked })}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                                  />
                                  <span className="text-xs font-bold text-slate-600">Obrigatória</span>
                                </label>
                              </div>
                            </div>

                            {/* Additional settings for Multiple Choice questions */}
                            {q.type === 'choice' && (
                              <div className="bg-slate-50/80 p-4 rounded-lg border border-slate-200/55 space-y-3">
                                <label className="text-[10px] font-bold text-slate-400 uppercase block">Opções de múltipla escolha (uma por linha)</label>
                                <textarea
                                  value={q.choices?.join('\n') || ''}
                                  onChange={(e) => handleUpdateQuestion(q.id, { choices: e.target.value.split('\n').filter(l => l.trim() !== '') })}
                                  placeholder="Opção 1&#10;Opção 2&#10;Opção 3"
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-600 bg-white text-xs font-medium"
                                  rows={3}
                                />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick Adding Action Row */}
                    <div className="border-t border-slate-100 pt-5">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Adicionar Pergunta Manualmente</p>
                      <div className="flex flex-wrap gap-2" id="add-question-buttons">
                        {[
                          { type: 'text', label: 'Texto simples' },
                          { type: 'choice', label: 'Múltipla Escolha' },
                          { type: 'email', label: 'E-mail' },
                          { type: 'phone', label: 'Telefone/WhatsApp' },
                          { type: 'number', label: 'Número' },
                          { type: 'rating', label: 'Avaliação (1-5)' },
                          { type: 'date', label: 'Data' }
                        ].map((btn) => (
                          <button
                            key={btn.type}
                            type="button"
                            onClick={() => handleAddQuestion(btn.type as QuestionType)}
                            className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 hover:border-slate-300 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5 text-slate-400" />
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Column 3: AI Assistant & Integration Webhook & Styles */}
                <div className="space-y-6">
                  
                  {/* AI Creator Panel */}
                  <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-indigo-800 space-y-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-yellow-400 animate-pulse" />
                      <h3 className="font-extrabold text-base tracking-tight text-white">Criar Formulário com IA</h3>
                    </div>
                    <p className="text-xs text-indigo-200 leading-relaxed">
                      Digite o que você precisa e a IA criará uma sequência interativa de perguntas focada em alta conversão.
                    </p>

                    <div className="space-y-3">
                      <textarea
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="Ex: Formulário de qualificação para clínicas odontológicas que agendam consulta pelo robô."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-indigo-950/60 border border-indigo-700/60 text-indigo-100 text-xs focus:outline-none focus:border-yellow-400 placeholder-indigo-400/80 leading-relaxed"
                        rows={3}
                        id="ai-prompt-input"
                      />

                      <button
                        type="button"
                        onClick={handleGenerateWithAI}
                        disabled={aiGenerating}
                        className="w-full py-3 bg-yellow-400 hover:bg-yellow-500 disabled:bg-slate-700 text-slate-950 font-extrabold text-xs rounded-xl transition duration-150 flex items-center justify-center gap-2 shadow cursor-pointer"
                        id="ai-generate-btn"
                      >
                        {aiGenerating ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Estruturando Formulário...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 shrink-0" />
                            Gerar Estrutura com IA
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Webhook Configuration Panel */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Globe className="w-5 h-5 text-slate-400" />
                      Automação de Webhooks
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Sempre que o lead preencher o formulário, enviaremos um POST com as respostas em tempo real para a URL abaixo (ex: Hermes Agent, Make, Zapier).
                    </p>

                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">URL do Webhook</label>
                        <input
                          type="url"
                          value={builderWebhookUrl}
                          onChange={(e) => setBuilderWebhookUrl(e.target.value)}
                          placeholder="https://hermes.meuagente.com/api/webhook"
                          className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-600 text-slate-700 font-medium font-mono"
                          id="builder-webhook-url"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Chave Secreta de Autorização (Token)</label>
                        <input
                          type="text"
                          value={builderWebhookSecret}
                          onChange={(e) => setBuilderWebhookSecret(e.target.value)}
                          placeholder="Bearer token ou segredo..."
                          className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-600 text-slate-700 font-mono"
                          id="builder-webhook-secret"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Theme Settings Panel */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Settings className="w-5 h-5 text-slate-400" />
                      Estilo Visual (Tema)
                    </h3>

                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-2">Cor Principal</label>
                        <div className="grid grid-cols-5 gap-2" id="theme-color-selectors">
                          {[
                            { color: '#4F46E5', bg: '#FAF5FF', text: '#1F2937', accent: '#F3E8FF', label: 'Índigo' },
                            { color: '#10B981', bg: '#F0FDF4', text: '#1F2937', accent: '#DCFCE7', label: 'Esmeralda' },
                            { color: '#8B5CF6', bg: '#F5F3FF', text: '#1F2937', accent: '#EDE9FE', label: 'Violeta' },
                            { color: '#F59E0B', bg: '#FEF3C7', text: '#1F2937', accent: '#FEF3C7', label: 'Âmbar' },
                            { color: '#F43F5E', bg: '#FFF1F2', text: '#1F2937', accent: '#FFE4E6', label: 'Rosa' }
                          ].map((themeOpt) => {
                            const isSelected = builderTheme.primaryColor === themeOpt.color;
                            return (
                              <button
                                key={themeOpt.color}
                                type="button"
                                onClick={() => setBuilderTheme({
                                  primaryColor: themeOpt.color,
                                  backgroundColor: themeOpt.bg,
                                  textColor: themeOpt.text,
                                  accentColor: themeOpt.accent
                                })}
                                className="w-8 h-8 rounded-full border-2 cursor-pointer flex items-center justify-center transition hover:scale-115"
                                style={{
                                  backgroundColor: themeOpt.color,
                                  borderColor: isSelected ? '#0F172A' : 'transparent'
                                }}
                                title={themeOpt.label}
                              >
                                {isSelected && <Check className="w-4 h-4 text-white" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: SUBMISSIONS / LEADS VIEW */}
          {activeTab === 'submissions' && (
            <motion.div 
              key="submissions-tab"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
              id="submissions-container"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase text-indigo-600 bg-indigo-50 px-2 py-1 rounded border border-indigo-100">Respostas Recebidas</span>
                  </div>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1">Leads Qualificados: {submissionForm?.title}</h2>
                  <p className="text-sm text-slate-500">Acompanhe as respostas enviadas e o status de ativação do Hermes Agent.</p>
                </div>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setActiveTab('forms')}
                    className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl font-bold text-sm transition"
                    id="back-from-leads-btn"
                  >
                    Voltar
                  </button>
                  {submissionForm && (
                    <button
                      onClick={() => handleViewSubmissions(submissionForm)}
                      className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition border border-indigo-100 flex items-center gap-1 font-bold text-xs cursor-pointer"
                      id="refresh-leads-btn"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Atualizar Leads
                    </button>
                  )}
                </div>
              </div>

              {loadingSubmissions ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-150 shadow-sm">
                  <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-500">Buscando leads e respostas...</p>
                </div>
              ) : submissions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <FileSpreadsheet className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 mb-1">Nenhum lead preenchido</h3>
                  <p className="text-sm text-slate-500">As respostas dos leads aparecerão aqui em tempo real assim que começarem a preencher o formulário.</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden" id="submissions-table-container">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                          <th className="px-6 py-4">Lead ID</th>
                          <th className="px-6 py-4">Data do Envio</th>
                          <th className="px-6 py-4">Primeira Resposta</th>
                          <th className="px-6 py-4 text-center">Status Webhook</th>
                          <th className="px-6 py-4 text-right">Detalhes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {submissions.map((sub) => {
                          const isExpanded = expandedSubmission === sub.id;
                          const answersKeys = Object.keys(sub.answers || {});
                          const firstAnswerKey = answersKeys[0];
                          const firstAnswerVal = firstAnswerKey ? sub.answers[firstAnswerKey] : 'N/A';

                          return (
                            <React.Fragment key={sub.id}>
                              <tr 
                                className={`hover:bg-slate-50/70 transition cursor-pointer ${isExpanded ? 'bg-indigo-50/20' : ''}`}
                                onClick={() => setExpandedSubmission(isExpanded ? null : sub.id)}
                                id={`submission-row-${sub.id}`}
                              >
                                <td className="px-6 py-4 font-mono font-medium text-xs text-slate-500">{sub.id}</td>
                                <td className="px-6 py-4 text-slate-600 font-medium">
                                  {new Date(sub.createdAt).toLocaleString('pt-BR')}
                                </td>
                                <td className="px-6 py-4 text-slate-800 font-bold truncate max-w-[240px]">
                                  {String(firstAnswerVal)}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  {sub.webhookStatus === 'success' && (
                                    <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-100">
                                      <Check className="w-3 h-3 stroke-[3]" />
                                      Ativado (200)
                                    </span>
                                  )}
                                  {sub.webhookStatus === 'failed' && (
                                    <span className="inline-flex items-center gap-1 text-xs font-bold bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full border border-rose-100">
                                      <AlertCircle className="w-3 h-3" />
                                      Falhou
                                    </span>
                                  )}
                                  {sub.webhookStatus === 'none' && (
                                    <span className="text-xs text-slate-400 font-medium">Nenhum</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setExpandedSubmission(isExpanded ? null : sub.id);
                                    }}
                                    className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-indigo-600 rounded-lg transition"
                                    id={`expand-sub-btn-${sub.id}`}
                                  >
                                    <ChevronRight className={`w-5 h-5 transition-transform duration-150 ${isExpanded ? 'rotate-90 text-indigo-600' : ''}`} />
                                  </button>
                                </td>
                              </tr>

                              {/* Expanded Answers Row */}
                              <AnimatePresence>
                                {isExpanded && (
                                  <tr>
                                    <td colSpan={5} className="bg-slate-50/80 px-8 py-5 border-t border-b border-slate-150">
                                      <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="space-y-4"
                                      >
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                          
                                          {/* Lead Answers */}
                                          <div className="space-y-3 bg-white p-5 rounded-xl border border-slate-200">
                                            <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
                                              <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                                              Respostas Completas
                                            </h4>
                                            
                                            <div className="space-y-4">
                                              {submissionForm?.questions.map((q) => {
                                                const ans = sub.answers[q.id];
                                                return (
                                                  <div key={q.id} className="space-y-0.5">
                                                    <span className="block text-[11px] font-bold text-slate-400 leading-snug">{q.title}</span>
                                                    <span className="block text-slate-800 font-bold text-sm bg-slate-50/60 p-2 rounded border border-slate-100">
                                                      {ans !== undefined && ans !== null && ans !== '' ? String(ans) : <span className="text-slate-400 font-normal italic">Sem resposta</span>}
                                                    </span>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>

                                          {/* Webhook Execution Details */}
                                          <div className="space-y-3 bg-white p-5 rounded-xl border border-slate-200">
                                            <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
                                              <Globe className="w-4 h-4 text-indigo-600" />
                                              Envio de Automação (Hermes Agent)
                                            </h4>

                                            {sub.webhookStatus !== 'none' ? (
                                              <div className="space-y-3 text-xs">
                                                <div className="grid grid-cols-2 gap-2 font-medium">
                                                  <div className="p-2 bg-slate-50 rounded">
                                                    <span className="text-[10px] block text-slate-400">STATUS HTTP</span>
                                                    <span className={`font-bold ${sub.webhookStatus === 'success' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                      {sub.webhookStatusCode || '0'}
                                                    </span>
                                                  </div>
                                                  <div className="p-2 bg-slate-50 rounded">
                                                    <span className="text-[10px] block text-slate-400">RESULTADO</span>
                                                    <span className={`font-bold uppercase ${sub.webhookStatus === 'success' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                      {sub.webhookStatus === 'success' ? 'ENTREGUE' : 'FALHOU'}
                                                    </span>
                                                  </div>
                                                </div>

                                                <div className="space-y-1">
                                                  <span className="text-[10px] font-bold text-slate-400 uppercase">Retorno do Servidor (Hermes)</span>
                                                  <pre className="p-3 bg-slate-950 text-slate-200 font-mono text-[10px] rounded-lg overflow-x-auto max-h-40 leading-relaxed">
                                                    {sub.webhookResponse || '// Sem resposta recebida.'}
                                                  </pre>
                                                </div>
                                              </div>
                                            ) : (
                                              <div className="text-center py-6 text-slate-400 font-medium">
                                                Nenhum webhook estava configurado quando este lead preencheu as respostas.
                                              </div>
                                            )}
                                          </div>

                                        </div>
                                      </motion.div>
                                    </td>
                                  </tr>
                                )}
                              </AnimatePresence>
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 4: WEBHOOK HISTORY & DIAGNOSTICS */}
          {activeTab === 'webhooks' && (
            <motion.div 
              key="webhooks-tab"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-8"
              id="webhooks-container"
            >
              
              {/* Webhooks Header Panel */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Histórico de Integrações</h2>
                  <p className="text-sm text-slate-500">Monitore as tentativas de envio do webhook de automação para o Hermes Agent.</p>
                </div>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setActiveTab('forms')}
                    className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl font-bold text-sm transition"
                    id="back-from-webhooks-btn"
                  >
                    Voltar
                  </button>
                  {logForm && (
                    <button
                      onClick={() => handleViewWebhookLogs(logForm)}
                      className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition border border-indigo-100 flex items-center gap-1 font-bold text-xs cursor-pointer"
                      id="refresh-logs-btn"
                    >
                      <RefreshCw className="w-4 h-4 animate-pulse" />
                      Atualizar Logs
                    </button>
                  )}
                </div>
              </div>

              {/* Webhook Tester (Interactive Simulation Ground) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4" id="webhook-tester-card">
                <div className="flex items-center gap-2 border-b border-slate-150 pb-2">
                  <Globe className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-extrabold text-slate-950 text-base">Testador Rápido de Webhooks</h3>
                </div>
                <p className="text-xs text-slate-500">Simule um disparo para o seu servidor ou para ferramentas de teste (como webhook.site ou n8n) para certificar-se de que o payload do Hermes Agent está íntegro.</p>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-6 space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">URL de Teste</label>
                    <input
                      type="url"
                      value={testUrl}
                      onChange={(e) => setTestUrl(e.target.value)}
                      placeholder="https://webhook.site/seu-endpoint-aqui"
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50/50 text-xs focus:outline-none focus:border-indigo-600 font-mono"
                    />
                  </div>

                  <div className="md:col-span-4 space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Chave Secreta de Teste (Token)</label>
                    <input
                      type="text"
                      value={testSecret}
                      onChange={(e) => setTestSecret(e.target.value)}
                      placeholder="Bearer token ou segredo..."
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50/50 text-xs focus:outline-none focus:border-indigo-600 font-mono"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-end">
                    <button
                      onClick={handleRunWebhookTest}
                      disabled={testingWebhook}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-500 text-white font-extrabold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1 shadow"
                      id="run-webhook-test-btn"
                    >
                      {testingWebhook ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      Testar Disparo
                    </button>
                  </div>
                </div>

                {/* Webhook Test Diagnostic Card */}
                {testResult && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-5 rounded-xl border ${testResult.success ? 'bg-emerald-50/55 border-emerald-150' : 'bg-rose-50/55 border-rose-150'} space-y-3 text-xs`}
                    id="test-result-diagnostic"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-1.5 font-bold">
                        {testResult.success ? (
                          <span className="text-emerald-700 flex items-center gap-1 text-sm">
                            <Check className="w-4 h-4 stroke-[3]" />
                            Conexão de Webhook Bem Sucedida!
                          </span>
                        ) : (
                          <span className="text-rose-700 flex items-center gap-1 text-sm">
                            <AlertCircle className="w-4 h-4" />
                            Falha no Disparo do Webhook
                          </span>
                        )}
                      </div>
                      
                      {testResult.durationMs !== undefined && (
                        <span className="font-mono text-[10px] text-slate-400">Tempo de Resposta: {testResult.durationMs}ms</span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {testResult.statusCode !== undefined && (
                        <div className="p-2.5 bg-white rounded-lg border border-slate-150">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Status HTTP Retornado</span>
                          <span className={`block font-black text-sm mt-0.5 ${testResult.success ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {testResult.statusCode}
                          </span>
                        </div>
                      )}

                      {testResult.error && (
                        <div className="p-2.5 bg-white rounded-lg border border-slate-150 md:col-span-3">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Mensagem de Erro do Sistema</span>
                          <span className="block font-bold text-rose-700 font-mono mt-0.5">{testResult.error}</span>
                        </div>
                      )}

                      {testResult.responseBody !== undefined && (
                        <div className="p-2.5 bg-white rounded-lg border border-slate-150 md:col-span-3 space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Corpo de Resposta (Hermes Server Body)</span>
                          <pre className="p-3 bg-slate-950 text-slate-200 font-mono text-[10px] rounded-lg overflow-x-auto max-h-40 whitespace-pre-wrap leading-relaxed">
                            {testResult.responseBody || '// Corpo de resposta vazio.'}
                          </pre>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Webhook logs history list */}
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 text-lg">Histórico de Eventos</h3>

                {loadingLogs ? (
                  <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-150 shadow-sm">
                    <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm font-medium text-slate-500">Carregando logs...</p>
                  </div>
                ) : webhookLogs.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto">
                    <p className="text-slate-400 text-sm font-medium">Nenhum evento registrado ainda.</p>
                    <p className="text-slate-400 text-xs mt-1">Preencha o formulário para enviar o primeiro evento.</p>
                  </div>
                ) : (
                  <div className="space-y-4" id="webhook-logs-list">
                    {webhookLogs.map((log) => {
                      const isExpanded = expandedLog === log.id;
                      return (
                        <div 
                          key={log.id}
                          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                          id={`webhook-log-card-${log.id}`}
                        >
                          {/* Log Card Row */}
                          <div 
                            className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-slate-50/50 cursor-pointer transition"
                            onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                          >
                            <div className="flex flex-wrap items-center gap-3">
                              {log.statusCode >= 200 && log.statusCode < 300 ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-100">
                                  Sucesso ({log.statusCode})
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-bold bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full border border-rose-100">
                                  Erro ({log.statusCode || 'Conexão'})
                                </span>
                              )}

                              <div className="space-y-0.5">
                                <span className="block font-mono font-bold text-[11px] text-slate-400">LOG: {log.id}</span>
                                <span className="block text-xs text-slate-500 font-mono">{log.url}</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between md:justify-end gap-6 w-full md:w-auto">
                              <span className="text-slate-500 text-xs font-medium font-mono">
                                {new Date(log.timestamp).toLocaleString('pt-BR')}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedLog(isExpanded ? null : log.id);
                                }}
                                className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-indigo-600 rounded-lg transition"
                                id={`expand-log-btn-${log.id}`}
                              >
                                <ChevronRight className={`w-5 h-5 transition-transform duration-150 ${isExpanded ? 'rotate-90 text-indigo-600' : ''}`} />
                              </button>
                            </div>
                          </div>

                          {/* Expanded Webhook Payload details */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="bg-slate-50/60 border-t border-slate-150 p-6 space-y-4 text-xs font-mono"
                              >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                  
                                  {/* Webhook Payload JSON Sent */}
                                  <div className="space-y-1.5">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block font-sans">Payload JSON Enviado (POST Request)</span>
                                    <pre className="p-4 bg-slate-900 text-slate-200 rounded-xl overflow-x-auto max-h-80 leading-relaxed text-[11px]">
                                      {JSON.stringify(log.payload, null, 2)}
                                    </pre>
                                  </div>

                                  {/* Webhook Response Body Received */}
                                  <div className="space-y-1.5">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block font-sans">Resposta do Servidor Hermes (Response Body)</span>
                                    <pre className="p-4 bg-slate-900 text-slate-200 rounded-xl overflow-x-auto max-h-80 leading-relaxed text-[11px] whitespace-pre-wrap">
                                      {log.responseBody || '// Corpo de resposta vazio.'}
                                    </pre>
                                  </div>

                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Admin Dashboard Page Footer */}
      <footer className="bg-white border-t border-slate-200/80 px-6 py-4 text-center mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-400 font-medium">© 2026 FormFlow Corporation. Todos os direitos reservados.</p>
          <div className="flex items-center gap-1 text-slate-400 text-xs font-bold font-mono">
            <span>PLATAFORMA DE AUTOMAÇÃO HERMES AGENT</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
