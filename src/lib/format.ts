import type { ProjectHealth, ReminderRule, Task, TaskPriority, TaskSource, TaskStatus } from '../types/workos';

export function healthDisplay(health: ProjectHealth): { label: string; textClass: string } {
  switch (health) {
    case 'green':
      return { label: 'On Track', textClass: 'text-emerald-700 font-medium' };
    case 'amber':
      return { label: 'At Risk', textClass: 'text-amber-700 font-medium' };
    case 'red':
      return { label: 'Blocked', textClass: 'text-red-700 font-medium' };
  }
}

export function priorityDisplay(priority: TaskPriority): { label: string; textClass: string } {
  switch (priority) {
    case 'urgent':
      return { label: 'Urgent', textClass: 'text-red-700 font-semibold' };
    case 'high':
      return { label: 'High', textClass: 'text-amber-700 font-medium' };
    case 'medium':
      return { label: 'Medium', textClass: 'text-slate-700 font-medium' };
    case 'low':
      return { label: 'Low', textClass: 'text-slate-500 font-normal' };
  }
}

export function statusDisplay(status: TaskStatus): string {
  switch (status) {
    case 'todo':
      return 'To Do';
    case 'in_progress':
      return 'In Progress';
    case 'review':
      return 'In Review';
    case 'done':
      return 'Done';
    default:
      return status;
  }
}

export function isTaskDone(status: TaskStatus): boolean {
  const normalized = status.trim().toLowerCase();
  return normalized === 'done' || normalized === 'approved' || normalized === 'completed';
}

export function sourceDisplay(source: TaskSource): string {
  switch (source) {
    case 'manual':
      return 'Manual';
    case 'meeting':
      return 'Meeting';
    case 'email':
      return 'Email';
    case 'ai':
      return 'AI Draft';
    case 'template':
      return 'Template';
  }
}

export function reminderDisplay(rule: ReminderRule): string {
  switch (rule) {
    case 'none':
      return 'No reminder';
    case 'on_due_date':
      return 'On due date';
    case '1_day_before':
      return '1 day before due';
    case '2_days_before':
      return '2 days before due';
    case '3_days_before':
      return '3 days before due';
  }
}

export function getActiveReminders(tasks: Task[], referenceDate = new Date()): Array<{
  task: Task;
  urgency: 'overdue' | 'due_today' | 'upcoming';
  label: string;
}> {
  const todayStr = referenceDate.toISOString().slice(0, 10);
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();

  const items: Array<{
    task: Task;
    urgency: 'overdue' | 'due_today' | 'upcoming';
    label: string;
  }> = [];

  for (const task of tasks) {
    if (isTaskDone(task.status) || !task.dueDate) continue;
    const dueMs = new Date(`${task.dueDate}T00:00:00Z`).getTime();
    const diffDays = Math.round((dueMs - todayMs) / 86400000);

    if (diffDays < 0) {
      items.push({
        task,
        urgency: 'overdue',
        label: `Overdue by ${Math.abs(diffDays)}d`,
      });
      continue;
    }

    if (diffDays === 0) {
      items.push({
        task,
        urgency: 'due_today',
        label: 'Due today',
      });
      continue;
    }

    if (task.reminderRule === 'none') continue;
    const windowDays =
      task.reminderRule === '1_day_before'
        ? 1
        : task.reminderRule === '2_days_before'
          ? 2
          : task.reminderRule === '3_days_before'
            ? 3
            : 0;

    if (diffDays <= windowDays) {
      items.push({
        task,
        urgency: 'upcoming',
        label: `Due in ${diffDays}d (${reminderDisplay(task.reminderRule)})`,
      });
    }
  }

  return items.sort((a, b) => a.task.dueDate.localeCompare(b.task.dueDate));
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}
