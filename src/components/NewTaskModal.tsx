import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { Person, Project, ReminderRule, Task, TaskPriority } from '../types/workos';
import { api } from '../lib/api';
import { statusDisplay } from '../lib/format';

interface NewTaskModalProps {
  projects: Project[];
  people: Person[];
  initialTitle?: string;
  onClose: () => void;
  onCreateTask: (payload: Partial<Task>) => Promise<void>;
}

export function NewTaskModal({
  projects,
  people,
  initialTitle = '',
  onClose,
  onCreateTask,
}: NewTaskModalProps) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [status, setStatus] = useState(projects[0]?.customStatuses?.[0] || 'todo');
  const [assigneeId, setAssigneeId] = useState(people[0]?.id || '');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [estimatedHours, setEstimatedHours] = useState(6);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('2026-12-08');
  const [reminderRule, setReminderRule] = useState<ReminderRule>('1_day_before');
  const [skillsInput, setSkillsInput] = useState('');
  const [suggestNote, setSuggestNote] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedProject = projects.find((p) => p.id === projectId);
  const statusOptions = selectedProject?.customStatuses || ['todo', 'in_progress', 'review', 'done'];

  const handleProjectChange = (nextId: string) => {
    setProjectId(nextId);
    const prj = projects.find((p) => p.id === nextId);
    if (prj?.customStatuses?.[0]) {
      setStatus(prj.customStatuses[0]);
    }
  };

  const handleSuggestAssignee = async () => {
    if (!title.trim()) return;
    setSuggesting(true);
    setSuggestNote(null);
    try {
      const skills = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const recs = await api.recommendAssignee({ title, description, requiredSkills: skills });
      if (recs[0]) {
        setAssigneeId(recs[0].userId);
        const matched = people.find((p) => p.id === recs[0].userId);
        setSuggestNote(
          `Selected ${matched?.name} (${recs[0].matchScore}% match): ${recs[0].skillAlignment}`,
        );
      }
    } catch (err) {
      setSuggestNote(err instanceof Error ? err.message : 'Unable to suggest assignee.');
    } finally {
      setSuggesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onCreateTask({
        title,
        description,
        projectId,
        status,
        assigneeId,
        priority,
        estimatedHours: Number(estimatedHours) || 4,
        startDate,
        dueDate,
        reminderRule,
        requiredSkills: skillsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">Create Task</h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Configure SAML assertion replay protection"
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria and context..."
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project</label>
              <select
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
              >
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {statusDisplay(st)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Required Skills (comma-separated)
            </label>
            <input
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="e.g. SSO / OIDC, PostgreSQL, TypeScript"
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">Assignee</label>
              <button
                type="button"
                disabled={suggesting || !title.trim()}
                onClick={handleSuggestAssignee}
                className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-40"
              >
                <Sparkles className="w-3 h-3" />
                <span>{suggesting ? 'Matching...' : 'Auto-match with AI'}</span>
              </button>
            </div>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.title}
                </option>
              ))}
            </select>
            {suggestNote && <p className="text-xs text-slate-600 mt-1.5">{suggestNote}</p>}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full text-xs font-mono border border-slate-200 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-xs font-mono border border-slate-200 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reminder</label>
              <select
                value={reminderRule}
                onChange={(e) => setReminderRule(e.target.value as ReminderRule)}
                className="w-full text-xs border border-slate-200 rounded-md px-2 py-2 bg-white"
              >
                <option value="none">None</option>
                <option value="on_due_date">On due date</option>
                <option value="1_day_before">1d before</option>
                <option value="2_days_before">2d before</option>
                <option value="3_days_before">3d before</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Est. Hours</label>
              <input
                type="number"
                min="1"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(Number(e.target.value))}
                className="w-full text-xs font-mono border border-slate-200 rounded-md px-2.5 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
