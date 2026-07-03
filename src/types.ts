export type QuestionType = 'text' | 'choice' | 'email' | 'phone' | 'number' | 'rating' | 'date';

export interface Question {
  id: string;
  type: QuestionType;
  title: string;
  description?: string;
  required: boolean;
  choices?: string[]; // for choice question type
  placeholder?: string;
}

export interface FormTheme {
  primaryColor: string;     // Tailwind color class or hex, e.g. "#4F46E5"
  backgroundColor: string;  // e.g. "#F9FAFB"
  textColor: string;        // e.g. "#111827"
  accentColor: string;      // e.g. "#EEF2F6"
}

export interface Form {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
  theme: FormTheme;
  webhookUrl?: string;
  webhookSecret?: string; // Optional custom Auth/Header token
  createdAt: string;
  views: number;
  submissionsCount: number;
}

export interface Submission {
  id: string;
  formId: string;
  answers: Record<string, any>; // Key: questionId, Value: answer
  createdAt: string;
  webhookStatus: 'none' | 'success' | 'failed';
  webhookStatusCode?: number;
  webhookResponse?: string;
}

export interface WebhookLog {
  id: string;
  formId: string;
  submissionId: string;
  url: string;
  payload: any;
  statusCode: number;
  responseBody: string;
  timestamp: string;
}
