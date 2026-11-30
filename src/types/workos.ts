export type UserRole = 'Admin' | 'Manager' | 'Employee' | 'Guest';

export type ProjectHealth = 'green' | 'amber' | 'red';
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';
export type TaskStatus = string;
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskSource = 'manual' | 'meeting' | 'email' | 'ai' | 'template';
export type ReminderRule = 'none' | 'on_due_date' | '1_day_before' | '2_days_before' | '3_days_before';

export interface Organisation {
  id: string;
  name: string;
  slug: string;
  plan: string;
  industry: string;
  departments: string[];
}

export interface PersonSkill {
  name: string;
  proficiency: 1 | 2 | 3 | 4 | 5;
}

export interface Person {
  id: string;
  name: string;
  email: string;
  title: string;
  department: string;
  role: UserRole;
  avatarUrl?: string;
  weeklyCapacityHours: number;
  availability: 'Available' | 'Focused' | 'Out of Office';
  skills: PersonSkill[];
}

export interface Project {
  id: string;
  name: string;
  code: string;
  description: string;
  clientId?: string;
  department: string;
  leadId: string;
  status: ProjectStatus;
  health: ProjectHealth;
  healthReason: string;
  startDate: string;
  targetDate: string;
  progress: number;
  customStatuses: string[];
  templateName?: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskComment {
  id: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  actorId: string;
  action: string;
  timestamp: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  source: TaskSource;
  assigneeId: string;
  estimatedHours: number;
  loggedHours: number;
  startDate: string;
  dueDate: string;
  reminderRule: ReminderRule;
  requiredSkills: string[];
  dependencyIds: string[];
  subtasks: Subtask[];
  comments: TaskComment[];
  activity: ActivityEntry[];
}

export interface MeetingActionItem {
  id: string;
  title: string;
  suggestedAssigneeId: string;
  priority: TaskPriority;
  dueDate: string;
  rationale: string;
  status: 'pending' | 'approved' | 'dismissed';
  linkedTaskId?: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  projectId?: string;
  clientId?: string;
  attendeeIds: string[];
  transcript: string;
  summary: string;
  decisions: string[];
  risks: string[];
  actionItems: MeetingActionItem[];
}

export interface ClientNote {
  id: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface Client {
  id: string;
  name: string;
  industry: string;
  tier: 'Enterprise' | 'Growth' | 'Scale';
  arr: number;
  retainerHours: number;
  renewalDate: string;
  health: ProjectHealth;
  primaryContact: string;
  contactEmail: string;
  notes: ClientNote[];
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  category: string;
  clientId?: string;
  authorId: string;
  updatedAt: string;
  content: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  defaultDurationDays: number;
  customStatuses: string[];
  tasks: Array<{
    title: string;
    description: string;
    priority: TaskPriority;
    estimatedHours: number;
    startOffsetDays: number;
    dueOffsetDays: number;
    reminderRule: ReminderRule;
    requiredSkills: string[];
    subtasks: string[];
  }>;
}

export interface Workflow {
  id: string;
  code: string;
  name: string;
  description: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
  runsCount: number;
  lastRunAt?: string;
}

export interface Integration {
  id: string;
  name: string;
  category: string;
  description: string;
  connected: boolean;
  accountLabel?: string;
  lastSyncAt?: string;
}

export interface WorkspaceState {
  organisation: Organisation;
  people: Person[];
  projects: Project[];
  tasks: Task[];
  meetings: Meeting[];
  clients: Client[];
  knowledge: KnowledgeDoc[];
  workflows: Workflow[];
  integrations: Integration[];
  templates: ProjectTemplate[];
}

export interface AssigneeRecommendation {
  userId: string;
  matchScore: number;
  skillAlignment: string;
  workloadNote: string;
}
