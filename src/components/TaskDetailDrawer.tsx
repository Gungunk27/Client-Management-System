import { useState } from 'react';
import { Bell, Clock, Send, Sparkles, Trash2, X } from 'lucide-react';
import type {
  AssigneeRecommendation,
  Person,
  Project,
  ReminderRule,
  Task,
  TaskPriority,
} from '../types/workos';
import { api } from '../lib/api';
import { formatShortDate, sourceDisplay, statusDisplay } from '../lib/format';
import { Avatar } from './Avatar';

interface TaskDetailDrawerProps {
  task: Task;
  projects: Project[];
  people: Person[];
  allTasks: Task[];
  currentUser: Person;
  canEdit: boolean;
  onClose: () => void;
  onUpdateTask: (id: string, payload: Partial<Task>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onAddComment: (taskId: string, body: string) => Promise<void>;
}

export function TaskDetailDrawer({
  task,
  projects,
  people,
  allTasks,
  canEdit,
  onClose,
  onUpdateTask,
  onDeleteTask,
  onAddComment,
}: TaskDetailDrawerProps) {
  const [commentText, setCommentText] = useState('');
  const [recommendations, setRecommendations] = useState<AssigneeRecommendation[]>([]);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [hoursToLog, setHoursToLog] = useState('1');

  const project = projects.find((p) => p.id === task.projectId);
  const projectStatuses = project?.customStatuses || ['todo', 'in_progress', 'review', 'done'];
  const statusOptions = projectStatuses.includes(task.status)
    ? projectStatuses
    : [task.status, ...projectStatuses];
  const dependencies = allTasks.filter((t) => task.dependencyIds.includes(t.id));

  const handleToggleSubtask = async (subId: string) => {
    if (!canEdit) return;
    const updated = task.subtasks.map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s,
    );
    await onUpdateTask(task.id, { subtasks: updated });
  };

  const handleRecommend = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const recs = await api.recommendAssignee({
        title: task.title,
        description: task.description,
        requiredSkills: task.requiredSkills,
      });
      setRecommendations(recs);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch AI recommendations.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleLogHours = async () => {
    const val = Number(hoursToLog);
    if (!canEdit || Number.isNaN(val) || val <= 0) return;
    await onUpdateTask(task.id, { loggedHours: Number((task.loggedHours + val).toFixed(1)) });
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    await onAddComment(task.id, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/35" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs font-mono text-slate-500">
            {project?.code || 'TASK'} · Source: {sourceDisplay(task.source)}
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                onClick={async () => {
                  await onDeleteTask(task.id);
                  onClose();
                }}
                className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Delete task"
                aria-label="Delete task"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 leading-snug">
              {task.title}
            </h2>
            {task.description && (
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{task.description}</p>
            )}
          </div>

          {/* Core Controls Grid */}
          <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-200">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Status</label>
              <select
                disabled={!canEdit}
                value={task.status}
                onChange={(e) => onUpdateTask(task.id, { status: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-800 disabled:bg-slate-50"
              >
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {statusDisplay(st)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Priority</label>
              <select
                disabled={!canEdit}
                value={task.priority}
                onChange={(e) =>
                  onUpdateTask(task.id, { priority: e.target.value as TaskPriority })
                }
                className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-800 disabled:bg-slate-50"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Assignee</label>
              <select
                disabled={!canEdit}
                value={task.assigneeId}
                onChange={(e) => onUpdateTask(task.id, { assigneeId: e.target.value })}
                className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-800 disabled:bg-slate-50"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.department})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Reminder Schedule
              </label>
              <div className="relative">
                <Bell className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  disabled={!canEdit}
                  value={task.reminderRule}
                  onChange={(e) =>
                    onUpdateTask(task.id, { reminderRule: e.target.value as ReminderRule })
                  }
                  className="w-full text-xs bg-white border border-slate-200 rounded-md pl-8 pr-2.5 py-2 text-slate-800 disabled:bg-slate-50"
                >
                  <option value="none">No reminder</option>
                  <option value="on_due_date">On due date</option>
                  <option value="1_day_before">1 day before due</option>
                  <option value="2_days_before">2 days before due</option>
                  <option value="3_days_before">3 days before due</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Start Date
              </label>
              <input
                type="date"
                disabled={!canEdit}
                value={task.startDate}
                onChange={(e) => onUpdateTask(task.id, { startDate: e.target.value })}
                className="w-full text-xs font-mono bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-800 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Completion (Due) Date
              </label>
              <input
                type="date"
                disabled={!canEdit}
                value={task.dueDate}
                onChange={(e) => onUpdateTask(task.id, { dueDate: e.target.value })}
                className="w-full text-xs font-mono bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-800 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* AI Skill-Matched Assignee Recommendation */}
          {canEdit && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Skill & Capacity Routing
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Rank team members using skill proficiency and weekly load.
                  </div>
                </div>
                <button
                  onClick={handleRecommend}
                  disabled={loadingAi}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{loadingAi ? 'Ranking...' : 'Recommend Assignee'}</span>
                </button>
              </div>

              {aiError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                  {aiError}
                </div>
              )}

              {recommendations.length > 0 && (
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                  {recommendations.map((rec) => {
                    const person = people.find((p) => p.id === rec.userId);
                    if (!person) return null;
                    const isCurrent = task.assigneeId === person.id;
                    return (
                      <div key={rec.userId} className="p-3 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Avatar person={person} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                              <span>{person.name}</span>
                              <span className="font-mono text-blue-700 tabular-nums">
                                {rec.matchScore}% match
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">{rec.skillAlignment}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {rec.workloadNote}
                            </div>
                          </div>
                        </div>
                        <button
                          disabled={isCurrent}
                          onClick={() => onUpdateTask(task.id, { assigneeId: person.id })}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 shrink-0"
                        >
                          {isCurrent ? 'Assigned' : 'Assign'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Time Tracking */}
          <div className="flex items-center justify-between py-3 px-4 bg-slate-50 border border-slate-200 rounded-md">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>
                Time logged:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {task.loggedHours}h
                </strong>{' '}
                / <span className="font-mono tabular-nums">{task.estimatedHours}h</span> est.
              </span>
            </div>
            {canEdit && (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={hoursToLog}
                  onChange={(e) => setHoursToLog(e.target.value)}
                  className="w-16 text-xs font-mono bg-white border border-slate-200 rounded px-2 py-1 text-right"
                  aria-label="Hours to log"
                />
                <button
                  onClick={handleLogHours}
                  className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded text-slate-700 hover:bg-slate-100"
                >
                  Log hrs
                </button>
              </div>
            )}
          </div>

          {/* Subtasks */}
          {task.subtasks.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900">
                Subtasks ({task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length})
              </h4>
              <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                {task.subtasks.map((sub) => (
                  <label
                    key={sub.id}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs text-slate-800 cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={sub.completed}
                      disabled={!canEdit}
                      onChange={() => handleToggleSubtask(sub.id)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className={sub.completed ? 'line-through text-slate-400' : ''}>
                      {sub.title}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Dependencies */}
          {dependencies.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900">Prerequisite Dependencies</h4>
              <div className="space-y-1.5">
                {dependencies.map((dep) => (
                  <div
                    key={dep.id}
                    className="text-xs px-3 py-2 border border-slate-200 rounded-md flex items-center justify-between"
                  >
                    <span className="text-slate-700 truncate">{dep.title}</span>
                    <span className="font-mono text-slate-500 shrink-0 ml-2">
                      {statusDisplay(dep.status)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comments */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900">
              Discussion ({task.comments.length})
            </h4>
            {task.comments.length > 0 && (
              <div className="space-y-3">
                {task.comments.map((c) => {
                  const author = people.find((p) => p.id === c.authorId);
                  return (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <Avatar person={author} size="xs" />
                      <div className="flex-1 bg-slate-50 border border-slate-200 rounded-md p-2.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-medium text-slate-800">{author?.name}</span>
                          <span className="font-mono">{formatShortDate(c.createdAt)}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1">{c.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {canEdit && (
              <form onSubmit={handleSubmitComment} className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write an update or @mention..."
                  className="flex-1 text-xs border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-slate-900 text-white rounded-md text-xs font-medium hover:bg-slate-800 flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </form>
            )}
          </div>

          {/* Activity Log */}
          {task.activity.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <h4 className="text-xs font-semibold text-slate-900">Activity</h4>
              <div className="space-y-1.5">
                {task.activity.slice(0, 5).map((act) => {
                  const actor = people.find((p) => p.id === act.actorId);
                  return (
                    <div
                      key={act.id}
                      className="text-[11px] text-slate-500 flex justify-between gap-2"
                    >
                      <span>
                        <strong className="text-slate-700 font-medium">
                          {actor?.name || 'System'}
                        </strong>{' '}
                        {act.action}
                      </span>
                      <span className="font-mono shrink-0">{formatShortDate(act.timestamp)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
