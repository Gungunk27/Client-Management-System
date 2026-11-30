import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { GoogleGenAI as GoogleGenAIType } from '@google/genai';
import { INITIAL_WORKSPACE_STATE } from './src/data/seed.ts';
import type {
  Meeting,
  Person,
  Project,
  Task,
  Workflow,
  WorkspaceState,
} from './src/types/workos.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_FILE = '/tmp/workos-ai-workspace.json';

function cloneSeed(): WorkspaceState {
  return JSON.parse(JSON.stringify(INITIAL_WORKSPACE_STATE)) as WorkspaceState;
}

function loadWorkspace(): WorkspaceState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && parsed.organisation && Array.isArray(parsed.projects)) {
        const seed = cloneSeed();
        return {
          ...seed,
          ...parsed,
          templates: Array.isArray(parsed.templates) && parsed.templates.length > 0 ? parsed.templates : seed.templates,
          projects: parsed.projects.map((p) => ({
            ...p,
            customStatuses: Array.isArray(p.customStatuses) && p.customStatuses.length > 0 ? p.customStatuses : ['todo', 'in_progress', 'review', 'done'],
          })),
          tasks: parsed.tasks.map((t) => ({
            ...t,
            startDate: t.startDate || t.dueDate || new Date().toISOString().slice(0, 10),
            reminderRule: t.reminderRule || 'none',
          })),
          clients: parsed.clients.map((c, idx) => ({
            ...c,
            retainerHours: typeof c.retainerHours === 'number' ? c.retainerHours : (seed.clients[idx]?.retainerHours ?? 40),
            notes: Array.isArray(c.notes) ? c.notes : (seed.clients[idx]?.notes ?? []),
          })),
        };
      }
    }
  } catch (err) {
    console.warn('Could not load saved workspace, falling back to seed:', err);
  }
  const seeded = cloneSeed();
  saveWorkspace(seeded);
  return seeded;
}

function saveWorkspace(state: WorkspaceState): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.warn('Unable to persist workspace state to disk:', err);
  }
}

async function getGeminiClient(): Promise<{
  ai: GoogleGenAIType;
  Type: typeof import('@google/genai').Type;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Add your key in Settings > Secrets.');
  }
  const { GoogleGenAI, Type } = await import('@google/genai');
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, Type };
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

let workspace: WorkspaceState = loadWorkspace();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'workos-ai' });
  });

  app.get('/api/workspace', (_req, res) => {
    res.json(workspace);
  });

  app.post('/api/workspace/reset', (_req, res) => {
    workspace = cloneSeed();
    saveWorkspace(workspace);
    res.json(workspace);
  });

  app.patch('/api/organisation', (req, res) => {
    const { name, industry, departments } = req.body as Partial<WorkspaceState['organisation']>;
    if (name && name.trim()) workspace.organisation.name = name.trim();
    if (industry && industry.trim()) workspace.organisation.industry = industry.trim();
    if (Array.isArray(departments)) workspace.organisation.departments = departments;
    saveWorkspace(workspace);
    res.json(workspace.organisation);
  });

  app.post('/api/projects', (req, res) => {
    const body = req.body as Partial<Project> & { templateId?: string };
    if (!body.name || !body.name.trim()) {
      res.status(400).json({ error: 'Project name is required.' });
      return;
    }

    const template = body.templateId
      ? workspace.templates.find((t) => t.id === body.templateId)
      : undefined;

    const baseStart = body.startDate || new Date().toISOString().slice(0, 10);
    const addFromBase = (offset: number) => {
      const d = new Date(`${baseStart}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + offset);
      return d.toISOString().slice(0, 10);
    };

    const customStatuses =
      Array.isArray(body.customStatuses) && body.customStatuses.length > 0
        ? body.customStatuses
        : template?.customStatuses || ['todo', 'in_progress', 'review', 'done'];

    const newProject: Project = {
      id: `prj-${Date.now()}`,
      name: body.name.trim(),
      code: (body.code || `PRJ-${workspace.projects.length + 10}`).toUpperCase(),
      description:
        body.description?.trim() ||
        template?.description ||
        'Cross-functional SaaS delivery initiative.',
      clientId: body.clientId || undefined,
      department:
        body.department ||
        template?.category ||
        workspace.organisation.departments[0] ||
        'Engineering',
      leadId: body.leadId || workspace.people[0]?.id || 'usr-maya',
      status: body.status || 'active',
      health: body.health || 'green',
      healthReason: body.healthReason?.trim() || 'Newly created and tracking to milestone plan.',
      startDate: baseStart,
      targetDate:
        body.targetDate || addFromBase(template?.defaultDurationDays ?? 30),
      progress: typeof body.progress === 'number' ? body.progress : 0,
      customStatuses,
      templateName: template?.name,
    };

    const createdTasks: Task[] = [];
    if (template) {
      const initialStatus = customStatuses[0] || 'todo';
      template.tasks.forEach((tplTask, idx) => {
        const task: Task = {
          id: `tsk-${Date.now()}-${idx}`,
          projectId: newProject.id,
          title: tplTask.title,
          description: tplTask.description,
          status: initialStatus,
          priority: tplTask.priority,
          source: 'template',
          assigneeId: newProject.leadId,
          estimatedHours: tplTask.estimatedHours,
          loggedHours: 0,
          startDate: addFromBase(tplTask.startOffsetDays),
          dueDate: addFromBase(tplTask.dueOffsetDays),
          reminderRule: tplTask.reminderRule,
          requiredSkills: tplTask.requiredSkills,
          dependencyIds: [],
          subtasks: tplTask.subtasks.map((st, sIdx) => ({
            id: `sub-${Date.now()}-${idx}-${sIdx}`,
            title: st,
            completed: false,
          })),
          comments: [],
          activity: [
            {
              id: `act-${Date.now()}-${idx}`,
              actorId: newProject.leadId,
              action: `Provisioned from template "${template.name}"`,
              timestamp: new Date().toISOString(),
            },
          ],
        };
        createdTasks.push(task);
      });
      workspace.tasks = [...createdTasks, ...workspace.tasks];
    }

    workspace.projects.unshift(newProject);
    saveWorkspace(workspace);
    res.status(201).json({ project: newProject, createdTasks });
  });

  app.patch('/api/projects/:id', (req, res) => {
    const idx = workspace.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    workspace.projects[idx] = { ...workspace.projects[idx], ...req.body };
    saveWorkspace(workspace);
    res.json(workspace.projects[idx]);
  });

  app.post('/api/tasks', (req, res) => {
    const body = req.body as Partial<Task>;
    if (!body.title || !body.title.trim()) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const project = workspace.projects.find((p) => p.id === body.projectId) || workspace.projects[0];
    const defaultStatus = project?.customStatuses?.[0] || 'todo';
    const newTask: Task = {
      id: `tsk-${Date.now()}`,
      projectId: body.projectId || project?.id || 'prj-auth',
      title: body.title.trim(),
      description: body.description?.trim() || '',
      status: body.status || defaultStatus,
      priority: body.priority || 'medium',
      source: body.source || 'manual',
      assigneeId: body.assigneeId || workspace.people[0]?.id || 'usr-maya',
      estimatedHours: typeof body.estimatedHours === 'number' ? body.estimatedHours : 6,
      loggedHours: typeof body.loggedHours === 'number' ? body.loggedHours : 0,
      startDate: body.startDate || new Date().toISOString().slice(0, 10),
      dueDate: body.dueDate || addDaysIso(5),
      reminderRule: body.reminderRule || '1_day_before',
      requiredSkills: Array.isArray(body.requiredSkills) ? body.requiredSkills : [],
      dependencyIds: Array.isArray(body.dependencyIds) ? body.dependencyIds : [],
      subtasks: Array.isArray(body.subtasks) ? body.subtasks : [],
      comments: [],
      activity: [
        {
          id: `act-${Date.now()}`,
          actorId: body.assigneeId || 'usr-maya',
          action: `Created task via ${body.source || 'manual'}`,
          timestamp: new Date().toISOString(),
        },
      ],
    };
    workspace.tasks.unshift(newTask);
    saveWorkspace(workspace);
    res.status(201).json(newTask);
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const idx = workspace.tasks.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const existing = workspace.tasks[idx];
    const updates = req.body as Partial<Task>;
    const updated: Task = { ...existing, ...updates };
    if (updates.status && updates.status !== existing.status) {
      updated.activity = [
        {
          id: `act-${Date.now()}`,
          actorId: updated.assigneeId,
          action: `Updated status to ${updates.status.replace('_', ' ')}`,
          timestamp: new Date().toISOString(),
        },
        ...existing.activity,
      ];
    }
    workspace.tasks[idx] = updated;
    saveWorkspace(workspace);
    res.json(updated);
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const before = workspace.tasks.length;
    workspace.tasks = workspace.tasks.filter((t) => t.id !== req.params.id);
    if (workspace.tasks.length === before) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    saveWorkspace(workspace);
    res.json({ deleted: req.params.id });
  });

  app.post('/api/tasks/:id/comments', (req, res) => {
    const task = workspace.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const { body, authorId } = req.body as { body?: string; authorId?: string };
    if (!body || !body.trim()) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    const comment = {
      id: `cmt-${Date.now()}`,
      authorId: authorId || 'usr-maya',
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    task.comments.push(comment);
    task.activity.unshift({
      id: `act-${Date.now()}`,
      actorId: comment.authorId,
      action: 'Posted a comment',
      timestamp: comment.createdAt,
    });
    saveWorkspace(workspace);
    res.status(201).json(task);
  });

  app.post('/api/people', (req, res) => {
    const body = req.body as Partial<Person>;
    if (!body.name?.trim() || !body.email?.trim()) {
      res.status(400).json({ error: 'Name and email are required.' });
      return;
    }
    const newPerson: Person = {
      id: `usr-${Date.now()}`,
      name: body.name.trim(),
      email: body.email.trim(),
      title: body.title?.trim() || 'Product Engineer',
      department: body.department || workspace.organisation.departments[0] || 'Engineering',
      role: body.role || 'Employee',
      weeklyCapacityHours: typeof body.weeklyCapacityHours === 'number' ? body.weeklyCapacityHours : 40,
      availability: body.availability || 'Available',
      skills: Array.isArray(body.skills) ? body.skills : [{ name: 'TypeScript', proficiency: 4 }],
    };
    workspace.people.push(newPerson);
    saveWorkspace(workspace);
    res.status(201).json(newPerson);
  });

  app.post('/api/meetings/:id/action-items/:itemId/approve', (req, res) => {
    const meeting = workspace.meetings.find((m) => m.id === req.params.id);
    if (!meeting) {
      res.status(404).json({ error: 'Meeting not found.' });
      return;
    }
    const item = meeting.actionItems.find((a) => a.id === req.params.itemId);
    if (!item) {
      res.status(404).json({ error: 'Action item not found.' });
      return;
    }
    const { action, assigneeId, priority, dueDate, projectId } = req.body as {
      action: 'approve' | 'dismiss';
      assigneeId?: string;
      priority?: Task['priority'];
      dueDate?: string;
      projectId?: string;
    };

    if (action === 'dismiss') {
      item.status = 'dismissed';
      saveWorkspace(workspace);
      res.json({ meeting, createdTask: null });
      return;
    }

    const newTask: Task = {
      id: `tsk-${Date.now()}`,
      projectId: projectId || meeting.projectId || workspace.projects[0]?.id || 'prj-auth',
      title: item.title,
      description: `Extracted from meeting "${meeting.title}". ${item.rationale}`,
      status: 'todo',
      priority: priority || item.priority,
      source: 'meeting',
      assigneeId: assigneeId || item.suggestedAssigneeId,
      estimatedHours: 6,
      loggedHours: 0,
      startDate: new Date().toISOString().slice(0, 10),
      dueDate: dueDate || item.dueDate,
      reminderRule: '1_day_before',
      requiredSkills: [],
      dependencyIds: [],
      subtasks: [],
      comments: [],
      activity: [
        {
          id: `act-${Date.now()}`,
          actorId: assigneeId || item.suggestedAssigneeId,
          action: `Approved from meeting "${meeting.title}"`,
          timestamp: new Date().toISOString(),
        },
      ],
    };

    item.status = 'approved';
    item.linkedTaskId = newTask.id;
    workspace.tasks.unshift(newTask);
    saveWorkspace(workspace);
    res.status(201).json({ meeting, createdTask: newTask });
  });

  app.post('/api/clients', (req, res) => {
    const body = req.body as Partial<WorkspaceState['clients'][number]>;
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }
    const newClient = {
      id: `cli-${Date.now()}`,
      name: body.name.trim(),
      industry: body.industry?.trim() || 'Enterprise SaaS',
      tier: body.tier || 'Growth',
      arr: typeof body.arr === 'number' ? body.arr : 60000,
      retainerHours: typeof body.retainerHours === 'number' ? body.retainerHours : 40,
      renewalDate: body.renewalDate || addDaysIso(180),
      health: body.health || 'green',
      primaryContact: body.primaryContact?.trim() || 'Account Sponsor',
      contactEmail: body.contactEmail?.trim() || 'contact@client.io',
      notes: [],
    };
    workspace.clients.unshift(newClient);
    saveWorkspace(workspace);
    res.status(201).json(newClient);
  });

  app.post('/api/clients/:id/notes', (req, res) => {
    const client = workspace.clients.find((c) => c.id === req.params.id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const { body, authorId } = req.body as { body?: string; authorId?: string };
    if (!body?.trim()) {
      res.status(400).json({ error: 'Note text is required.' });
      return;
    }
    const note = {
      id: `cn-${Date.now()}`,
      authorId: authorId || workspace.people[0]?.id || 'usr-maya',
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    client.notes.unshift(note);
    saveWorkspace(workspace);
    res.status(201).json(client);
  });

  app.post('/api/knowledge', (req, res) => {
    const { title, category, content, authorId, clientId } = req.body as {
      title?: string;
      category?: string;
      content?: string;
      authorId?: string;
      clientId?: string;
    };
    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ error: 'Document title and content are required.' });
      return;
    }
    const doc = {
      id: `doc-${Date.now()}`,
      title: title.trim(),
      category: category?.trim() || 'Operations',
      clientId: clientId || undefined,
      authorId: authorId || workspace.people[0]?.id || 'usr-maya',
      updatedAt: new Date().toISOString().slice(0, 10),
      content: content.trim(),
    };
    workspace.knowledge.unshift(doc);
    saveWorkspace(workspace);
    res.status(201).json(doc);
  });

  app.post('/api/workflows', (req, res) => {
    const body = req.body as Partial<Workflow>;
    if (!body.name?.trim() || !body.trigger?.trim() || !body.action?.trim()) {
      res.status(400).json({ error: 'Workflow name, trigger, and action are required.' });
      return;
    }
    const wf: Workflow = {
      id: `wf-${Date.now()}`,
      code: `W${String(workspace.workflows.length + 1).padStart(2, '0')}`,
      name: body.name.trim(),
      description: body.description?.trim() || `Custom rule: ${body.trigger} → ${body.action}`,
      trigger: body.trigger.trim(),
      condition: body.condition?.trim() || 'Always execute',
      action: body.action.trim(),
      enabled: true,
      runsCount: 0,
    };
    workspace.workflows.unshift(wf);
    saveWorkspace(workspace);
    res.status(201).json(wf);
  });

  app.post('/api/workflows/:id/toggle', (req, res) => {
    const wf = workspace.workflows.find((w) => w.id === req.params.id);
    if (!wf) {
      res.status(404).json({ error: 'Workflow not found.' });
      return;
    }
    wf.enabled = !wf.enabled;
    saveWorkspace(workspace);
    res.json(wf);
  });

  app.post('/api/workflows/:id/run', (req, res) => {
    const wf = workspace.workflows.find((w) => w.id === req.params.id);
    if (!wf) {
      res.status(404).json({ error: 'Workflow not found.' });
      return;
    }
    wf.runsCount += 1;
    wf.lastRunAt = new Date().toISOString();
    saveWorkspace(workspace);
    res.json(wf);
  });

  app.post('/api/integrations/:id/toggle', (req, res) => {
    const item = workspace.integrations.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Integration not found.' });
      return;
    }
    item.connected = !item.connected;
    if (item.connected) {
      item.accountLabel = item.accountLabel || `${workspace.organisation.slug}.workspace`;
      item.lastSyncAt = new Date().toISOString();
    }
    saveWorkspace(workspace);
    res.json(item);
  });

  // --- Server-Side Gemini AI Routes ---

  app.post('/api/ai/meeting-extract', async (req, res) => {
    try {
      const { title, transcript, projectId, clientId } = req.body as {
        title?: string;
        transcript?: string;
        projectId?: string;
        clientId?: string;
      };
      if (!transcript || transcript.trim().length < 20) {
        res.status(400).json({ error: 'Please provide a meeting transcript (at least 20 characters).' });
        return;
      }

      const { ai, Type } = await getGeminiClient();
      const rosterContext = workspace.people
        .map((p) => {
          const activeHours = workspace.tasks
            .filter((t) => t.assigneeId === p.id && t.status !== 'done')
            .reduce((acc, t) => acc + Math.max(0, t.estimatedHours - t.loggedHours), 0);
          return `${p.id}: ${p.name} (${p.title}, ${p.department}) | Skills: ${p.skills
            .map((s) => `${s.name} ${s.proficiency}/5`)
            .join(', ')} | Remaining active workload: ${activeHours}h / ${p.weeklyCapacityHours}h`;
        })
        .join('\n');

      const prompt = `Analyze this SaaS team meeting transcript and extract structured operational intelligence.
Meeting Title: ${title || 'Team Sync'}
Team Roster:
${rosterContext}

Transcript:
${transcript}

Instructions:
- Produce a crisp 2-3 sentence executive summary.
- Extract concrete decisions made.
- Extract project/client risks mentioned.
- Extract actionable follow-up items. For each action item, pick the best suggestedAssigneeId from the Team Roster based on skill match, ownership, and workload, and provide a 1-sentence rationale.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              decisions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              risks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    suggestedAssigneeId: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    dueInDays: { type: Type.INTEGER },
                    rationale: { type: Type.STRING },
                  },
                  required: ['title', 'suggestedAssigneeId', 'priority', 'dueInDays', 'rationale'],
                },
              },
            },
            required: ['summary', 'decisions', 'risks', 'actionItems'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary: string;
        decisions: string[];
        risks: string[];
        actionItems: Array<{
          title: string;
          suggestedAssigneeId: string;
          priority: string;
          dueInDays: number;
          rationale: string;
        }>;
      };

      const validPersonIds = new Set(workspace.people.map((p) => p.id));
      const fallbackId = workspace.people[0]?.id || 'usr-maya';
      const allowedPriorities = new Set(['urgent', 'high', 'medium', 'low']);
      const linkedProject = workspace.projects.find((p) => p.id === projectId);

      const newMeeting: Meeting = {
        id: `mtg-${Date.now()}`,
        title: title?.trim() || 'Extracted Team Sync',
        date: new Date().toISOString(),
        projectId: projectId || workspace.projects[0]?.id,
        clientId: clientId || linkedProject?.clientId,
        attendeeIds: workspace.people.slice(0, 4).map((p) => p.id),
        transcript: transcript.trim(),
        summary: parsed.summary || 'Summary generated from transcript.',
        decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
        actionItems: (Array.isArray(parsed.actionItems) ? parsed.actionItems : []).map((item, i) => ({
          id: `mai-${Date.now()}-${i}`,
          title: item.title,
          suggestedAssigneeId: validPersonIds.has(item.suggestedAssigneeId)
            ? item.suggestedAssigneeId
            : fallbackId,
          priority: (allowedPriorities.has(item.priority?.toLowerCase())
            ? item.priority.toLowerCase()
            : 'medium') as Task['priority'],
          dueDate: addDaysIso(Math.max(1, Math.min(30, item.dueInDays || 5))),
          rationale: item.rationale,
          status: 'pending',
        })),
      };

      workspace.meetings.unshift(newMeeting);
      saveWorkspace(workspace);
      res.status(201).json(newMeeting);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to extract meeting intelligence.';
      console.error('Gemini meeting-extract error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/recommend-assignee', async (req, res) => {
    try {
      const { title, description, requiredSkills } = req.body as {
        title?: string;
        description?: string;
        requiredSkills?: string[];
      };
      if (!title?.trim()) {
        res.status(400).json({ error: 'Task title is required for assignee recommendation.' });
        return;
      }

      const { ai, Type } = await getGeminiClient();
      const rosterContext = workspace.people
        .map((p) => {
          const activeHours = workspace.tasks
            .filter((t) => t.assigneeId === p.id && t.status !== 'done')
            .reduce((acc, t) => acc + Math.max(0, t.estimatedHours - t.loggedHours), 0);
          return `${p.id} | ${p.name} | ${p.title} (${p.department}) | Availability: ${p.availability} | Workload: ${activeHours}h / ${p.weeklyCapacityHours}h | Skills: ${p.skills
            .map((s) => `${s.name} (${s.proficiency}/5)`)
            .join(', ')}`;
        })
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Rank the top 3 best team members for this SaaS task based on skill match, availability, and remaining weekly capacity.

Task Title: ${title}
Description: ${description || 'N/A'}
Required Skills: ${(requiredSkills || []).join(', ') || 'General engineering / product execution'}

Team Roster:
${rosterContext}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                userId: { type: Type.STRING },
                matchScore: { type: Type.INTEGER },
                skillAlignment: { type: Type.STRING },
                workloadNote: { type: Type.STRING },
              },
              required: ['userId', 'matchScore', 'skillAlignment', 'workloadNote'],
            },
          },
        },
      });

      const recommendations = JSON.parse((response.text ?? '[]').trim()) as Array<{
        userId: string;
        matchScore: number;
        skillAlignment: string;
        workloadNote: string;
      }>;
      const validIds = new Set(workspace.people.map((p) => p.id));
      res.json(recommendations.filter((r) => validIds.has(r.userId)).slice(0, 3));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to rank assignees.';
      console.error('Gemini recommend-assignee error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/command', async (req, res) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: 'Command query is required.' });
        return;
      }

      const { ai, Type } = await getGeminiClient();
      const summaryContext = {
        projects: workspace.projects.map((p) => ({ id: p.id, name: p.name, code: p.code, health: p.health })),
        people: workspace.people.map((p) => ({ id: p.id, name: p.name, department: p.department })),
        openTasksCount: workspace.tasks.filter((t) => t.status !== 'done').length,
        urgentTasks: workspace.tasks
          .filter((t) => t.priority === 'urgent' && t.status !== 'done')
          .map((t) => ({ id: t.id, title: t.title, dueDate: t.dueDate })),
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are the WorkOS AI Command Router. Interpret the user's command and return either a navigation intent, a new task creation intent, or a concise operational answer.
Valid tabs: overview, projects, tasks, meetings, people, clients, automation, settings.
Workspace Snapshot: ${JSON.stringify(summaryContext)}
User Command: "${query}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: { type: Type.STRING, description: 'One of: navigate, create_task, answer' },
              targetTab: { type: Type.STRING },
              answer: { type: Type.STRING },
              taskDraft: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  projectId: { type: Type.STRING },
                  assigneeId: { type: Type.STRING },
                  priority: { type: Type.STRING },
                },
              },
            },
            required: ['intent', 'answer'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to process command.';
      console.error('Gemini command error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { messages } = req.body as {
        messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      };
      if (!messages || messages.length === 0) {
        res.status(400).json({ error: 'Conversation messages are required.' });
        return;
      }

      const { ai } = await getGeminiClient();
      const workloadSnapshot = workspace.people.map((p) => {
        const openHours = workspace.tasks
          .filter((t) => t.assigneeId === p.id && t.status !== 'done')
          .reduce((acc, t) => acc + Math.max(0, t.estimatedHours - t.loggedHours), 0);
        return `${p.name} (${p.title}, ${p.role}): ${openHours}h/${p.weeklyCapacityHours}h active`;
      });

      const systemInstruction = `You are the WorkOS AI Operating Assistant for ${workspace.organisation.name}.
Answer concisely, accurately, and strictly using the live workspace telemetry below. Reference real project codes, names, people, and deadlines. Never fabricate metrics.

Projects:
${workspace.projects
  .map((p) => `- ${p.code} ${p.name}: health=${p.health}, progress=${p.progress}%, target=${p.targetDate}, reason="${p.healthReason}"`)
  .join('\n')}

Open Tasks (${workspace.tasks.filter((t) => t.status !== 'done').length}):
${workspace.tasks
  .filter((t) => t.status !== 'done')
  .map((t) => {
    const owner = workspace.people.find((p) => p.id === t.assigneeId)?.name || t.assigneeId;
    return `- [${t.priority.toUpperCase()}] ${t.title} (${t.status}, owner=${owner}, due=${t.dueDate})`;
  })
  .join('\n')}

Team Workload:
${workloadSnapshot.join('\n')}

Pending Meeting Action Items:
${workspace.meetings
  .flatMap((m) => m.actionItems.filter((a) => a.status === 'pending').map((a) => `- ${a.title} (from ${m.title}, due ${a.dueDate})`))
  .join('\n') || 'None'}

Clients:
${workspace.clients.map((c) => `- ${c.name} (${c.tier}, $${c.arr.toLocaleString()} ARR, health=${c.health}, renewal=${c.renewalDate})`).join('\n')}`;

      const conversationPrompt = messages
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationPrompt,
        config: {
          systemInstruction,
        },
      });

      res.json({ reply: response.text || 'No response generated.' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate assistant reply.';
      console.error('Gemini chat error:', err);
      res.status(500).json({ error: message });
    }
  });

  let viteMiddleware: express.RequestHandler | null = null;
  let viteReady: Promise<void> | null = null;

  if (process.env.NODE_ENV !== 'production') {
    viteReady = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      viteMiddleware = vite.middlewares;
    })();

    app.use(async (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      try {
        if (viteReady) await viteReady;
        if (viteMiddleware) {
          viteMiddleware(req, res, next);
          return;
        }
        next();
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`WorkOS AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
