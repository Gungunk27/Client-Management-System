import { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import type { Person, Project, Task, WorkspaceState } from '../types/workos';
import { formatCurrency, formatShortDate, healthDisplay, isTaskDone, priorityDisplay, statusDisplay } from '../lib/format';
import { Avatar } from './Avatar';
import type { NavTab } from './Sidebar';

interface OverviewViewProps {
  workspace: WorkspaceState;
  currentUser: Person;
  onNavigate: (tab: NavTab) => void;
  onSelectTask: (task: Task) => void;
  onApproveActionItem: (meetingId: string, itemId: string, action: 'approve' | 'dismiss') => Promise<void>;
  onSelectProjectHealth?: (project: Project, health: Project['health']) => Promise<void>;
}

export function OverviewView({
  workspace,
  currentUser,
  onNavigate,
  onSelectTask,
  onApproveActionItem,
}: OverviewViewProps) {
  const defaultScope = currentUser.role === 'Employee' ? 'personal' : 'manager';
  const [scope, setScope] = useState<'manager' | 'personal'>(defaultScope);
  const [processingItemId, setProcessingItemId] = useState<string | null>(null);

  const openTasks = workspace.tasks.filter((t) => !isTaskDone(t.status));
  const myOpenTasks = openTasks.filter((t) => t.assigneeId === currentUser.id);
  const atRiskProjects = workspace.projects.filter((p) => p.health !== 'green');
  const totalArr = workspace.clients.reduce((sum, c) => sum + c.arr, 0);

  const pendingApprovals = workspace.meetings.flatMap((m) =>
    m.actionItems
      .filter((a) => a.status === 'pending')
      .map((a) => ({ meeting: m, item: a })),
  );

  const displayedTasks = scope === 'personal' ? myOpenTasks : openTasks.slice(0, 6);

  const personWorkload = workspace.people.map((person) => {
    const activeHours = workspace.tasks
      .filter((t) => t.assigneeId === person.id && !isTaskDone(t.status))
      .reduce((acc, t) => acc + Math.max(0, t.estimatedHours - t.loggedHours), 0);
    const pct = Math.min(100, Math.round((activeHours / person.weeklyCapacityHours) * 100));
    return { person, activeHours, pct };
  });

  const handleAction = async (meetingId: string, itemId: string, action: 'approve' | 'dismiss') => {
    setProcessingItemId(itemId);
    try {
      await onApproveActionItem(meetingId, itemId, action);
    } finally {
      setProcessingItemId(null);
    }
  };

  const canApprove = currentUser.role === 'Admin' || currentUser.role === 'Manager';

  return (
    <div className="space-y-6">
      {/* Header Row with Role-aware Scope Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            {scope === 'manager' ? 'Operating Overview' : `My Focus · ${currentUser.name}`}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {scope === 'manager'
              ? 'Cross-project delivery health, team capacity, and pending AI approvals.'
              : 'Prioritized tasks, logged hours, and upcoming deliverables assigned to you.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md self-start">
          <button
            onClick={() => setScope('manager')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              scope === 'manager'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manager Overview
          </button>
          <button
            onClick={() => setScope('personal')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              scope === 'personal'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Focus ({myOpenTasks.length})
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip (single elevation, hairline 1px border, tabular numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Active Projects</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {workspace.projects.length}
            </span>
            <span className="text-xs text-amber-700 font-medium tabular-nums">
              {atRiskProjects.length} needing attention
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            {scope === 'personal' ? 'My Open Tasks' : 'Open Tasks'}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {scope === 'personal' ? myOpenTasks.length : openTasks.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {workspace.tasks.filter((t) => isTaskDone(t.status)).length} completed
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Pending AI Approvals</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {pendingApprovals.length}
            </span>
            <button
              onClick={() => onNavigate('meetings')}
              className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap shrink-0"
            >
              Review queue
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Managed Client ARR</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(totalArr)}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {workspace.clients.length} accounts
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Grid: Project Health Table + Team Capacity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 Columns: Project Health & Priority Tasks */}
        <div className="xl:col-span-2 space-y-6">
          {/* Project Delivery Matrix */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Project Delivery Health
              </h3>
              <button
                onClick={() => onNavigate('projects')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>All projects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/60">
                    <th className="py-2.5 px-5">Project</th>
                    <th className="py-2.5 px-4">Lead</th>
                    <th className="py-2.5 px-4">Health</th>
                    <th className="py-2.5 px-4 text-right">Progress</th>
                    <th className="py-2.5 px-5 text-right">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {workspace.projects.map((project) => {
                    const lead = workspace.people.find((p) => p.id === project.leadId);
                    const health = healthDisplay(project.health);
                    return (
                      <tr key={project.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900">{project.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {project.code} · {project.healthReason}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Avatar person={lead} size="xs" />
                            <span className="text-xs text-slate-700">{lead?.name || 'Unassigned'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`text-xs ${health.textClass}`}>{health.label}</span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="font-mono text-xs text-slate-700 tabular-nums">
                            {project.progress}%
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap font-mono text-xs text-slate-500 tabular-nums">
                          {formatShortDate(project.targetDate)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Priority Task Execution Queue */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {scope === 'personal' ? 'My Assigned Deliverables' : 'Priority Execution Queue'}
              </h3>
              <button
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Open task board</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {displayedTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No open tasks assigned to {currentUser.name}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {displayedTasks.map((task) => {
                  const project = workspace.projects.find((p) => p.id === task.projectId);
                  const assignee = workspace.people.find((p) => p.id === task.assigneeId);
                  const pri = priorityDisplay(task.priority);
                  return (
                    <button
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {task.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{project?.code || 'TASK'}</span>
                          <span>·</span>
                          <span className={pri.textClass}>{pri.label}</span>
                          <span>·</span>
                          <span>{statusDisplay(task.status)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <Avatar person={assignee} size="xs" />
                        <span className="font-mono text-xs text-slate-500 tabular-nums w-14 text-right">
                          {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Pending AI Approvals & Team Capacity */}
        <div className="space-y-6">
          {/* Pending AI Action Items */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Meeting Action Approvals
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {pendingApprovals.length} pending
              </span>
            </div>
            {pendingApprovals.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                All extracted meeting action items have been reviewed.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingApprovals.map(({ meeting, item }) => {
                  const suggested = workspace.people.find((p) => p.id === item.suggestedAssigneeId);
                  const isBusy = processingItemId === item.id;
                  return (
                    <div key={item.id} className="p-4 space-y-2.5">
                      <div className="text-xs text-slate-500 truncate">
                        From {meeting.title} · Due {formatShortDate(item.dueDate)}
                      </div>
                      <div className="text-sm font-medium text-slate-900 leading-snug">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-600 leading-relaxed">
                        {item.rationale}
                      </div>
                      <div className="flex items-center justify-between pt-1 gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar person={suggested} size="xs" />
                          <span className="text-xs text-slate-700 truncate">
                            {suggested?.name || 'Unassigned'}
                          </span>
                        </div>
                        {canApprove ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              disabled={isBusy}
                              onClick={() => handleAction(meeting.id, item.id, 'dismiss')}
                              className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                              title="Dismiss action item"
                              aria-label="Dismiss action item"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => handleAction(meeting.id, item.id, 'approve')}
                              className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Manager approval required</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Team Workload Utilization */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Team Capacity Load
              </h3>
              <button
                onClick={() => onNavigate('people')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
              >
                Directory
              </button>
            </div>
            <div className="p-5 space-y-4">
              {personWorkload.map(({ person, activeHours, pct }) => (
                <div key={person.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar person={person} size="xs" />
                      <span className="font-medium text-slate-800 truncate">{person.name}</span>
                    </div>
                    <span className="font-mono text-slate-500 tabular-nums shrink-0">
                      {activeHours}h / {person.weeklyCapacityHours}h
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct > 85 ? 'bg-amber-600' : 'bg-slate-800'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
