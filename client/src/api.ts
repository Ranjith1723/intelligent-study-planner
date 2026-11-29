import type {
  DashboardData,
  PublicUser,
  StudyLog,
  StudyTask,
  Subject,
  Topic,
} from './types';

const TOKEN_KEY = 'studyflow_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  if (res.status === 204) {
    return undefined as T;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const api = {
  // Auth
  loginDemo: () => request<{ token: string; user: PublicUser }>('/api/auth/demo', { method: 'POST' }),
  login: (email: string, password: string) =>
    request<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string, daily_study_hours: number) =>
    request<{ token: string; user: PublicUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, daily_study_hours }),
    }),
  getMe: () => request<{ user: PublicUser }>('/api/auth/me'),
  updatePreferences: (payload: { name?: string; daily_study_hours?: number }) =>
    request<{ user: PublicUser }>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Dashboard
  getDashboard: () => request<DashboardData>('/api/analytics/dashboard'),

  // Subjects
  getSubjects: () => request<{ subjects: Subject[] }>('/api/subjects'),
  createSubject: (payload: Omit<Subject, 'id' | 'user_id' | 'created_at'>) =>
    request<{ subject: Subject }>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSubject: (id: number, payload: Partial<Omit<Subject, 'id' | 'user_id' | 'created_at'>>) =>
    request<{ subject: Subject }>(`/api/subjects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSubject: (id: number) => request<void>(`/api/subjects/${id}`, { method: 'DELETE' }),

  // Topics
  getTopics: (subjectId?: number) =>
    request<{ topics: Topic[] }>(subjectId ? `/api/topics?subject_id=${subjectId}` : '/api/topics'),
  createTopic: (payload: Omit<Topic, 'id' | 'user_id' | 'created_at' | 'status'>) =>
    request<{ topic: Topic }>('/api/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTopic: (id: number, payload: Partial<Topic>) =>
    request<{ topic: Topic }>(`/api/topics/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTopic: (id: number) => request<void>(`/api/topics/${id}`, { method: 'DELETE' }),

  // Tasks
  getTasks: () => request<{ tasks: StudyTask[] }>('/api/tasks'),
  createTask: (payload: {
    topic_id: number;
    title: string;
    due_date: string;
    estimated_minutes: number;
    notes?: string;
  }) =>
    request<{ task: StudyTask }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTask: (id: number, payload: Partial<StudyTask>) =>
    request<{ task: StudyTask }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  completeTask: (id: number, actual_minutes?: number) =>
    request<{ task: StudyTask }>(`/api/tasks/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify({ actual_minutes }),
    }),
  deleteTask: (id: number) => request<void>(`/api/tasks/${id}`, { method: 'DELETE' }),

  // Study Logs
  getStudyLogs: () => request<{ logs: StudyLog[] }>('/api/study-logs'),
  createStudyLog: (payload: {
    subject_id: number;
    topic_id?: number | null;
    study_date?: string;
    minutes: number;
    notes?: string;
  }) =>
    request<{ log: StudyLog }>('/api/study-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
