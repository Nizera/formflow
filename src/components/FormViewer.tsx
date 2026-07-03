import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronRight, 
  ChevronLeft, 
  Check, 
  Star, 
  Send, 
  Loader2, 
  PhoneCall, 
  AlertCircle, 
  Clock, 
  Sparkles 
} from 'lucide-react';
import { Form, Question, Submission } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface FormViewerProps {
  formId: string;
}

export default function FormViewer({ formId }: FormViewerProps) {
  const [form, setForm] = useState<Form | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentStep, setCurrentStep] = useState<'welcome' | number | 'success'>('welcome');
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState<string>('');

  // Webhook trigger status tracking during thank-you screen
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'webhook_triggering' | 'completed' | 'error'>('idle');
  const [webhookResult, setWebhookResult] = useState<{ success: boolean; status?: string } | null>(null);

  // Derive questions and totalQuestions safely (even if form is null/loading)
  const questions = form?.questions || [];
  const totalQuestions = questions.length;
  const currentQuestionIndex = typeof currentStep === 'number' ? currentStep : 0;
  const currentQuestion: Question | undefined = questions[currentQuestionIndex];

  const progressPercentage = typeof currentStep === 'number' 
    ? Math.round(((currentStep + 1) / totalQuestions) * 100) 
    : currentStep === 'success' ? 100 : 0;

  useEffect(() => {
    // Record view and fetch form
    async function loadForm() {
      try {
        setLoading(true);
        if (isSupabaseConfigured) {
          const { data, error } = await supabase
            .from('forms')
            .select('*')
            .eq('id', formId)
            .single();

          if (error || !data) {
            throw new Error('Formulário não encontrado no Supabase');
          }

          const camelCaseForm: Form = {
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
          };

          setForm(camelCaseForm);

          // Update views count
          await supabase
            .from('forms')
            .update({ views: (data.views || 0) + 1 })
            .eq('id', formId);
        } else {
          // Record view first
          await fetch(`/api/forms/${formId}/view`, { method: 'POST' });
          
          const res = await fetch(`/api/public/forms/${formId}`);
          if (!res.ok) {
            throw new Error('Formulário não encontrado');
          }
          const data = await res.json();
          setForm(data);
        }
      } catch (err: any) {
        setError(err.message || 'Erro ao carregar o formulário');
      } finally {
        setLoading(false);
      }
    }
    loadForm();
  }, [formId]);

  const handleStart = () => {
    if (questions.length === 0) {
      setCurrentStep('success');
    } else {
      setCurrentStep(0);
    }
  };

  const validateAnswer = (question: Question, val: any): boolean => {
    if (question.required) {
      if (val === undefined || val === null || val === '') return false;
      if (question.type === 'choice' && (!val || val.length === 0)) return false;
    }
    
    if (val && question.type === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(String(val));
    }
    
    if (val && question.type === 'phone') {
      // Basic phone format check
      return String(val).replace(/\D/g, '').length >= 8;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!form) return;
    setCurrentStep('success');
    setSubmitStatus('submitting');
    
    try {
      if (isSupabaseConfigured) {
        // Honeypot check for bots
        if (honeypot) {
          setTimeout(() => {
            setSubmitStatus('completed');
          }, 1000);
          return;
        }

        const submissionId = "sub_" + Math.random().toString(36).substr(2, 9);
        const submittedAt = new Date().toISOString();

        // Check for phone question cooldown on the client side
        const phoneQuestion = (form.questions || []).find((q: any) => q.type === 'phone');
        if (phoneQuestion) {
          const phoneNumber = answers[phoneQuestion.id];
          if (phoneNumber) {
            const cleanPhone = String(phoneNumber).replace(/\D/g, "");
            if (cleanPhone) {
              const lastSubKey = `ff_cooldown_${cleanPhone}`;
              const lastSubmitted = localStorage.getItem(lastSubKey);
              if (lastSubmitted) {
                const diff = Date.now() - Number(lastSubmitted);
                if (diff < 10 * 60 * 1000) { // 10 minutes
                  throw new Error("Este número de telefone já enviou uma resposta recentemente. Por favor, aguarde 10 minutos.");
                }
              }
              localStorage.setItem(lastSubKey, String(Date.now()));
            }
          }
        }

        const webhookAnswers = (form.questions || []).map((q: any) => ({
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

        // Trigger Webhook directly from the client if configured
        if (form.webhookUrl && form.webhookUrl.trim() !== "") {
          setSubmitStatus('webhook_triggering');
          try {
            const headers: Record<string, string> = {
              "Content-Type": "application/json"
            };
            if (form.webhookSecret) {
              headers["Authorization"] = `Bearer ${form.webhookSecret}`;
              headers["X-FormFlow-Signature"] = form.webhookSecret;
            }

            const response = await fetch(form.webhookUrl, {
              method: "POST",
              headers,
              body: JSON.stringify(webhookPayload),
              mode: 'cors'
            });

            webhookStatusCode = response.status;
            webhookResponseText = await response.text();
            webhookStatus = response.ok ? 'success' : 'failed';
          } catch (whErr: any) {
            console.error("Webhook trigger failed from client:", whErr);
            webhookStatus = 'failed';
            webhookResponseText = whErr.message || 'Error triggering from client';
          }
        }

        // Insert submission row
        const { error: subError } = await supabase
          .from('submissions')
          .insert({
            id: submissionId,
            form_id: form.id,
            answers: answers,
            webhook_status: webhookStatus,
            webhook_status_code: webhookStatusCode || null,
            webhook_response: webhookResponseText || null
          });

        if (subError) throw subError;

        // Increment submissions count
        await supabase
          .from('forms')
          .update({ submissions_count: (form.submissionsCount || 0) + 1 })
          .eq('id', form.id);

        // Insert webhook log entry if webhook was triggered
        if (form.webhookUrl && form.webhookUrl.trim() !== "") {
          await supabase
            .from('webhook_logs')
            .insert({
              id: "log_" + Math.random().toString(36).substr(2, 9),
              form_id: form.id,
              submission_id: submissionId,
              url: form.webhookUrl,
              payload: webhookPayload,
              status_code: webhookStatusCode || null,
              response_body: webhookResponseText.substring(0, 1000),
              timestamp: submittedAt
            });
        }

        // Handle success state feedback
        if (webhookStatus !== 'none') {
          if (webhookStatus === 'success') {
            setWebhookResult({ success: true, status: 'O Hermes Agent recebeu os seus dados e foi ativado!' });
          } else {
            setWebhookResult({ success: false, status: 'Não foi possível acionar o Hermes Agent, mas seus dados foram salvos.' });
          }
        }
        setSubmitStatus('completed');

      } else {
        // Step 1: Submit to DB
        const res = await fetch(`/api/forms/${form.id}/submit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ answers, honeypot })
        });
        
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Erro ao enviar respostas');

        // If webhook was triggered
        if (data.webhookTriggered) {
          setSubmitStatus('webhook_triggering');
          // Wait a small bit for realistic automation feedback
          setTimeout(() => {
            if (data.webhookStatus === 'success') {
              setWebhookResult({ success: true, status: 'O Hermes Agent recebeu os seus dados e foi ativado!' });
              setSubmitStatus('completed');
            } else {
              setWebhookResult({ success: false, status: 'Não foi possível acionar o Hermes Agent, mas seus dados foram salvos.' });
              setSubmitStatus('completed');
            }
          }, 1500);
        } else {
          // No webhook configured, just standard success
          setTimeout(() => {
            setSubmitStatus('completed');
          }, 1000);
        }
      }
    } catch (err: any) {
      console.error(err);
      setSubmitStatus('error');
    }
  };

  const handleNext = () => {
    if (!currentQuestion) return;
    const currentVal = answers[currentQuestion.id];

    if (!validateAnswer(currentQuestion, currentVal)) {
      if (currentQuestion.type === 'email') {
        setValidationError('Por favor, insira um endereço de e-mail válido.');
      } else if (currentQuestion.type === 'phone') {
        setValidationError('Por favor, insira um número de telefone com DDD válido.');
      } else {
        setValidationError('Esta resposta é obrigatória para prosseguir.');
      }
      return;
    }

    setValidationError(null);

    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentStep(currentQuestionIndex + 1);
    } else {
      handleSubmit();
    }
  };

  const handlePrev = () => {
    setValidationError(null);
    if (typeof currentStep === 'number') {
      if (currentStep === 0) {
        setCurrentStep('welcome');
      } else {
        setCurrentStep(currentStep - 1);
      }
    }
  };

  const handleChoiceSelect = (choice: string) => {
    if (!currentQuestion) return;
    
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: choice
    }));
    
    // Auto advance choice questions with a small delay for delightful feedback
    setValidationError(null);
    setTimeout(() => {
      if (currentQuestionIndex < totalQuestions - 1) {
        setCurrentStep(currentQuestionIndex + 1);
      } else {
        handleSubmit();
      }
    }, 250);
  };

  const handleInputChange = (val: any) => {
    if (!currentQuestion) return;
    setValidationError(null);
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: val
    }));
  };

  // Keyboard shortcut support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (currentStep === 'welcome' && e.key === 'Enter') {
        handleStart();
      } else if (typeof currentStep === 'number' && e.key === 'Enter' && currentQuestion?.type !== 'choice') {
        // Exclude choice since it auto-advances
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, answers, currentQuestion]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-800 p-4">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" id="loader-spinner" />
        <p className="text-sm font-medium text-slate-500 animate-pulse">Carregando formulário interativo...</p>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-800 p-6">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-red-100 text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" id="error-icon" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">Ops! Ocorreu um erro</h2>
          <p className="text-sm text-slate-500 mb-6">{error || 'Este formulário não está disponível.'}</p>
          <a 
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition duration-200"
            id="back-home-btn"
          >
            Voltar para o Painel
          </a>
        </div>
      </div>
    );
  }

  const primaryColor = form.theme?.primaryColor || '#4F46E5';
  const bgColor = form.theme?.backgroundColor || '#F9FAFB';
  const textColor = form.theme?.textColor || '#111827';
  const accentColor = form.theme?.accentColor || '#EEF2F6';

  return (
    <div 
      className="min-h-screen flex flex-col justify-between transition-colors duration-500 relative overflow-hidden"
      style={{ backgroundColor: bgColor, color: textColor }}
    >
      {/* Decorative Background Elements */}
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full opacity-10 blur-3xl pointer-events-none" style={{ backgroundColor: primaryColor }} />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full opacity-10 blur-3xl pointer-events-none" style={{ backgroundColor: primaryColor }} />

      {/* Progress Bar */}
      {typeof currentStep === 'number' && (
        <div className="w-full h-1.5 bg-slate-200/55 absolute top-0 left-0 z-50">
          <motion.div 
            className="h-full" 
            style={{ backgroundColor: primaryColor }}
            initial={{ width: 0 }}
            animate={{ width: `${progressPercentage}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      )}

      {/* Top Navbar */}
      <header className="p-6 flex justify-between items-center z-10 max-w-4xl w-full mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-md" style={{ backgroundColor: primaryColor }}>
            FF
          </div>
          <span className="font-bold text-lg tracking-tight">FormFlow</span>
        </div>
        
        {typeof currentStep === 'number' && (
          <span className="text-xs font-semibold px-3 py-1.5 bg-white/60 backdrop-blur-sm rounded-full shadow-sm border border-slate-100 font-mono">
            {currentStep + 1} de {totalQuestions}
          </span>
        )}
      </header>

      {/* Content Body with slide-up transitions */}
      <main className="flex-1 flex items-center justify-center px-6 py-12 max-w-3xl w-full mx-auto relative z-10">
        <AnimatePresence mode="wait">
          {currentStep === 'welcome' && (
            <motion.div 
              key="welcome"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.4 }}
              className="text-center max-w-xl"
              id="welcome-container"
            >
              <div 
                className="inline-flex p-3.5 rounded-2xl mb-6 shadow-sm"
                style={{ backgroundColor: accentColor }}
              >
                <Sparkles className="w-8 h-8" style={{ color: primaryColor }} id="sparkles-icon" />
              </div>
              <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-4 leading-tight">
                {form.title}
              </h1>
              {form.description && (
                <p className="text-slate-600 text-lg md:text-xl mb-8 leading-relaxed max-w-md mx-auto">
                  {form.description}
                </p>
              )}
              <button
                onClick={handleStart}
                className="group inline-flex items-center gap-2 px-8 py-4 text-white font-bold rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                style={{ backgroundColor: primaryColor }}
                id="start-form-btn"
              >
                Começar
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <div className="text-slate-400 text-xs mt-4 font-mono">
                pressione <span className="px-1.5 py-0.5 bg-slate-200/60 rounded border border-slate-300/60 text-slate-500 font-bold">Enter ↵</span>
              </div>
            </motion.div>
          )}

          {typeof currentStep === 'number' && currentQuestion && (
            <motion.div 
              key={currentQuestion.id}
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.3 }}
              className="w-full text-left"
              id={`question-container-${currentQuestion.id}`}
            >
              {/* Question Marker */}
              <div className="flex items-center gap-2 mb-4 font-mono font-bold text-sm tracking-widest" style={{ color: primaryColor }}>
                <span>{String(currentStep + 1).padStart(2, '0')}</span>
                <span className="opacity-30">/</span>
                <span className="opacity-60">{String(totalQuestions).padStart(2, '0')}</span>
              </div>

              {/* Title & Desc */}
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-2 leading-snug">
                {currentQuestion.title}
                {currentQuestion.required && <span className="text-red-500 ml-1.5" title="Obrigatório">*</span>}
              </h2>
              {currentQuestion.description && (
                <p className="text-slate-500 text-base md:text-lg mb-6 leading-relaxed">
                  {currentQuestion.description}
                </p>
              )}

              {/* Input rendering according to type */}
              <div className="mb-6">
                {/* Honeypot field for bot protection */}
                <div style={{ display: 'none' }} aria-hidden="true">
                  <input 
                    type="text" 
                    name="website_confirm" 
                    value={honeypot} 
                    onChange={(e) => setHoneypot(e.target.value)} 
                    tabIndex={-1} 
                    autoComplete="off"
                  />
                </div>
                {currentQuestion.type === 'text' && (
                  <input
                    type="text"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={currentQuestion.placeholder || 'Digite sua resposta aqui...'}
                    className="w-full bg-transparent text-xl md:text-2xl border-b-2 py-3 focus:outline-none transition-colors duration-200 focus:border-indigo-600 border-slate-300 font-medium"
                    style={{ focusBorderColor: primaryColor } as React.CSSProperties}
                    autoFocus
                    id={`input-${currentQuestion.id}`}
                  />
                )}

                {currentQuestion.type === 'email' && (
                  <input
                    type="email"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={currentQuestion.placeholder || 'exemplo@email.com'}
                    className="w-full bg-transparent text-xl md:text-2xl border-b-2 py-3 focus:outline-none transition-colors duration-200 focus:border-indigo-600 border-slate-300 font-medium"
                    autoFocus
                    id={`input-${currentQuestion.id}`}
                  />
                )}

                {currentQuestion.type === 'phone' && (
                  <input
                    type="tel"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={currentQuestion.placeholder || '+55 (11) 99999-9999'}
                    className="w-full bg-transparent text-xl md:text-2xl border-b-2 py-3 focus:outline-none transition-colors duration-200 focus:border-indigo-600 border-slate-300 font-medium"
                    autoFocus
                    id={`input-${currentQuestion.id}`}
                  />
                )}

                {currentQuestion.type === 'number' && (
                  <input
                    type="number"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={currentQuestion.placeholder || '0'}
                    className="w-full bg-transparent text-xl md:text-2xl border-b-2 py-3 focus:outline-none transition-colors duration-200 focus:border-indigo-600 border-slate-300 font-medium"
                    autoFocus
                    id={`input-${currentQuestion.id}`}
                  />
                )}

                {currentQuestion.type === 'date' && (
                  <input
                    type="date"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleInputChange(e.target.value)}
                    className="w-full md:w-auto bg-transparent text-xl md:text-2xl border-b-2 py-3 focus:outline-none transition-colors duration-200 focus:border-indigo-600 border-slate-300 font-medium"
                    autoFocus
                    id={`input-${currentQuestion.id}`}
                  />
                )}

                {currentQuestion.type === 'choice' && (
                  <div className="grid grid-cols-1 gap-3 max-w-md" id={`choices-${currentQuestion.id}`}>
                    {currentQuestion.choices?.map((choice, idx) => {
                      const letter = String.fromCharCode(65 + idx); // A, B, C...
                      const isSelected = answers[currentQuestion.id] === choice;
                      return (
                        <button
                          key={idx}
                          onClick={() => handleChoiceSelect(choice)}
                          className="flex items-center justify-between p-4 rounded-xl border-2 text-left font-medium transition-all duration-150 shadow-sm cursor-pointer hover:scale-[1.01]"
                          style={{
                            borderColor: isSelected ? primaryColor : 'rgba(203, 213, 225, 0.6)',
                            backgroundColor: isSelected ? accentColor : 'rgba(255, 255, 255, 0.8)'
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <span 
                              className="w-6 h-6 rounded flex items-center justify-center font-bold text-xs border border-slate-300/80 bg-slate-50 text-slate-500 font-mono"
                              style={{ 
                                borderColor: isSelected ? primaryColor : 'rgba(203, 213, 225, 1)',
                                color: isSelected ? primaryColor : 'inherit'
                              }}
                            >
                              {letter}
                            </span>
                            <span className="text-slate-800 text-base">{choice}</span>
                          </div>
                          {isSelected && <Check className="w-5 h-5" style={{ color: primaryColor }} />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentQuestion.type === 'rating' && (
                  <div className="flex items-center gap-3 py-4" id={`rating-${currentQuestion.id}`}>
                    {[1, 2, 3, 4, 5].map((num) => {
                      const isSelected = answers[currentQuestion.id] >= num;
                      const isCurrent = answers[currentQuestion.id] === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleInputChange(num)}
                          className="w-12 h-12 rounded-full border-2 flex items-center justify-center font-bold text-lg transition-all duration-150 shadow-sm cursor-pointer hover:scale-110"
                          style={{
                            borderColor: isSelected ? primaryColor : 'rgba(203, 213, 225, 0.6)',
                            backgroundColor: isSelected ? accentColor : 'white',
                            color: isSelected ? primaryColor : '#64748B'
                          }}
                        >
                          <Star className="w-5 h-5 fill-current" style={{ color: isSelected ? primaryColor : 'transparent' }} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Validation Warning */}
              {validationError && (
                <motion.p 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-500 text-sm font-medium flex items-center gap-1.5 mb-6"
                  id="validation-error"
                >
                  <AlertCircle className="w-4 h-4" />
                  {validationError}
                </motion.p>
              )}

              {/* Navigation Action Panel */}
              <div className="flex items-center gap-4 mt-8">
                <button
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 px-6 py-3 text-white font-bold rounded-xl shadow-md transition duration-200 cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                  id="next-question-btn"
                >
                  {currentStep === totalQuestions - 1 ? 'Enviar' : 'OK'}
                  <Check className="w-4 h-4" />
                </button>
                
                {currentQuestion.type !== 'choice' && (
                  <span className="text-slate-400 text-xs font-mono hidden md:inline">
                    pressione <span className="font-bold">Enter ↵</span>
                  </span>
                )}
              </div>
            </motion.div>
          )}

          {currentStep === 'success' && (
            <motion.div 
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-md text-center bg-white p-8 rounded-2xl shadow-xl border border-slate-100 text-slate-800"
              id="success-container"
            >
              {submitStatus === 'submitting' && (
                <div className="py-8 flex flex-col items-center">
                  <Loader2 className="w-16 h-16 text-indigo-600 animate-spin mb-4" />
                  <h3 className="text-lg font-bold text-slate-800 mb-1">Enviando Respostas</h3>
                  <p className="text-sm text-slate-500">Registrando seus dados com segurança...</p>
                </div>
              )}

              {submitStatus === 'webhook_triggering' && (
                <div className="py-8 flex flex-col items-center">
                  <PhoneCall className="w-16 h-16 text-indigo-600 animate-pulse mb-4" />
                  <h3 className="text-lg font-bold text-slate-800 mb-1">Acionando Hermes Agent</h3>
                  <p className="text-sm text-slate-500">Conectando ao robô de ligações instantâneas...</p>
                  <div className="w-24 h-1 bg-slate-100 rounded-full overflow-hidden mt-4">
                    <div className="h-full bg-indigo-600 animate-[loading-bar_1.5s_ease-in-out_infinite]" style={{ width: '50%' }} />
                  </div>
                </div>
              )}

              {submitStatus === 'completed' && (
                <div className="py-4">
                  <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-5 text-emerald-600">
                    <Check className="w-8 h-8 stroke-[3]" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-slate-900 mb-2">Muito Obrigado!</h3>
                  <p className="text-slate-600 mb-6 text-sm md:text-base">
                    Suas respostas foram registradas com sucesso.
                  </p>

                  {webhookResult && (
                    <div className="bg-emerald-50/70 border border-emerald-100 p-4 rounded-xl text-left mb-6 flex gap-3">
                      <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg shrink-0">
                        <PhoneCall className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-emerald-800">Automação Ativada</h4>
                        <p className="text-xs text-emerald-700 mt-0.5 leading-relaxed">
                          O Hermes Agent foi notificado com sucesso e está processando sua ligação. Prepare seu WhatsApp/Telefone!
                        </p>
                      </div>
                    </div>
                  )}

                  {!webhookResult && (
                    <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-left mb-6 flex gap-3">
                      <div className="p-1.5 bg-slate-100 text-slate-500 rounded-lg shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800">Respostas Salvas</h4>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          Seu lead foi qualificado e registrado no painel administrativo do cliente.
                        </p>
                      </div>
                    </div>
                  )}

                  <a
                    href={`/form/${formId}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setAnswers({});
                      setCurrentStep('welcome');
                      setSubmitStatus('idle');
                      setWebhookResult(null);
                    }}
                    className="inline-flex items-center justify-center px-6 py-3 font-semibold text-slate-700 hover:text-slate-900 text-sm hover:underline"
                    id="submit-another-btn"
                  >
                    Enviar nova resposta
                  </a>
                </div>
              )}

              {submitStatus === 'error' && (
                <div className="py-6">
                  <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-800 mb-1">Falha no envio</h3>
                  <p className="text-sm text-slate-500 mb-6">Não foi possível enviar suas respostas agora. Por favor, tente novamente.</p>
                  <button
                    onClick={handleSubmit}
                    className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl transition duration-150 shadow"
                    id="retry-submit-btn"
                  >
                    Tentar Novamente
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Navigation bar */}
      <footer className="p-6 flex justify-between items-center z-10 max-w-4xl w-full mx-auto">
        <div>
          {currentStep !== 'welcome' && currentStep !== 'success' && (
            <button
              onClick={handlePrev}
              className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 bg-white/60 backdrop-blur-sm rounded-xl border border-slate-200/60 shadow-sm cursor-pointer hover:bg-white text-slate-600"
              id="back-step-btn"
            >
              <ChevronLeft className="w-4 h-4" />
              Voltar
            </button>
          )}
        </div>

        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
          Powered by FormFlow
        </span>
      </footer>
    </div>
  );
}
