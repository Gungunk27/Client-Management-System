import type {
  AssigneeRecommendation,
  Client,
  Integration,
  KnowledgeDoc,
  Meeting,
  Organisation,
  Person,
  Project,
  Task,
  Workflow,
  WorkspaceState,
} from '../types/workos';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getWorkspace: () => request<WorkspaceState>('/api/workspace'),
  resetWorkspace: () => request<WorkspaceState>('/api/workspace/reset', { method: 'POST' }),

  updateOrganisation: (payload: Partial<Organisation>) =>
    request<Organisation>('/api/organisation', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createProject: (payload: Partial<Project> & { templateId?: string }) =>
    request<{ project: Project; createdTasks: Task[] }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (id: string, payload: Partial<Project>) =>
    request<Project>(`/api/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createTask: (payload: Partial<Task>) =>
    request<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (id: string, payload: Partial<Task>) =>
    request<Task>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTask: (id: string) =>
    request<{ deleted: string }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    }),

  addTaskComment: (taskId: string, body: string, authorId: string) =>
    request<Task>(`/api/tasks/${taskId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, authorId }),
    }),

  createPerson: (payload: Partial<Person>) =>
    request<Person>('/api/people', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createClient: (payload: Partial<Client>) =>
    request<Client>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addClientNote: (clientId: string, body: string, authorId: string) =>
    request<Client>(`/api/clients/${clientId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ body, authorId }),
    }),

  approveActionItem: (
    meetingId: string,
    itemId: string,
    payload: {
      action: 'approve' | 'dismiss';
      assigneeId?: string;
      priority?: Task['priority'];
      dueDate?: string;
      projectId?: string;
    },
  ) =>
    request<{ meeting: Meeting; createdTask: Task | null }>(
      `/api/meetings/${meetingId}/action-items/${itemId}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  createKnowledgeDoc: (payload: {
    title: string;
    category: string;
    content: string;
    authorId: string;
    clientId?: string;
  }) =>
    request<KnowledgeDoc>('/api/knowledge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createWorkflow: (payload: Partial<Workflow>) =>
    request<Workflow>('/api/workflows', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleWorkflow: (id: string) =>
    request<Workflow>(`/api/workflows/${id}/toggle`, { method: 'POST' }),

  runWorkflow: (id: string) =>
    request<Workflow>(`/api/workflows/${id}/run`, { method: 'POST' }),

  toggleIntegration: (id: string) =>
    request<Integration>(`/api/integrations/${id}/toggle`, { method: 'POST' }),

  extractMeeting: (payload: {
    title: string;
    transcript: string;
    projectId?: string;
    clientId?: string;
  }) =>
    request<Meeting>('/api/ai/meeting-extract', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recommendAssignee: (payload: {
    title: string;
    description?: string;
    requiredSkills?: string[];
  }) =>
    request<AssigneeRecommendation[]>('/api/ai/recommend-assignee', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runCommand: (query: string) =>
    request<{
      intent: 'navigate' | 'create_task' | 'answer';
      targetTab?: string;
      answer: string;
      taskDraft?: {
        title?: string;
        projectId?: string;
        assigneeId?: string;
        priority?: Task['priority'];
      };
    }>('/api/ai/command', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  chatAssistant: (messages: Array<{ role: 'user' | 'assistant'; content: string }>) =>
    request<{ reply: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),
};
