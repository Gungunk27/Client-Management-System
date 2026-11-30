import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { Person, Project, Task, TaskPriority, TaskSource } from '../types/workos';
import {
  formatShortDate,
  priorityDisplay,
  reminderDisplay,
  sourceDisplay,
  statusDisplay,
} from '../lib/format';
import { Avatar } from './Avatar';

interface TasksViewProps {
  tasks: Task[];
  projects: Project[];
  people: Person[];
  canEdit: boolean;
  onSelectTask: (task: Task) => void;
  onUpdateTask: (id: string, payload: Partial<Task>) => Promise<void>;
  onOpenNewTask: () => void;
}

export function TasksView({
  tasks,
  projects,
  people,
  canEdit,
  onSelectTask,
  onUpdateTask,
  onOpenNewTask,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | TaskSource>('all');

  const filtered = tasks.filter((t) => {
    if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (sourceFilter !== 'all' && t.source !== sourceFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    }
    return true;
  });

  // Compute Board columns dynamically: if a single project is selected, use its customStatuses;
  // otherwise gather unique statuses across visible tasks & standard defaults.
  const selectedProject = projects.find((p) => p.id === projectFilter);
  const boardColumns: string[] = selectedProject
    ? selectedProject.customStatuses
    : Array.from(
        new Set([
          'todo',
          'in_progress',
          'review',
          ...filtered.map((t) => t.status),
          'done',
        ]),
      );

  const getProjectStatuses = (projectId: string, currentStatus: string) => {
    const prj = projects.find((p) => p.id === projectId);
    const base = prj?.customStatuses || ['todo', 'in_progress', 'review', 'done'];
    return base.includes(currentStatus) ? base : [currentStatus, ...base];
  };

  return (
    <div className="space-y-5">
      {/* Filter & View Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md">
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              List
            </button>
            <button
              onClick={() => setViewMode('board')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Board
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-48 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className="text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-700"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-700"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | TaskSource)}
            aria-label="Filter by source"
            className="text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-700"
          >
            <option value="all">All Sources</option>
            <option value="manual">Manual</option>
            <option value="meeting">Meeting</option>
            <option value="email">Email</option>
            <option value="ai">AI Draft</option>
            <option value="template">Template</option>
          </select>
        </div>

        {canEdit && (
          <button
            onClick={onOpenNewTask}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        )}
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <div className="text-sm font-medium text-slate-900">No matching tasks found</div>
          <p className="text-xs text-slate-500 mt-1">
            Adjust active filters or create a new deliverable for your team.
          </p>
          {canEdit && (
            <button
              onClick={onOpenNewTask}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Create First Task
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-5">Task</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Priority</th>
                  <th className="py-2.5 px-4">Assignee</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                  <th className="py-2.5 px-5 text-right">Start → Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((task) => {
                  const project = projects.find((p) => p.id === task.projectId);
                  const assignee = people.find((p) => p.id === task.assigneeId);
                  const pri = priorityDisplay(task.priority);
                  const statuses = getProjectStatuses(task.projectId, task.status);
                  return (
                    <tr
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5 max-w-md">
                        <div className="font-medium text-slate-900 truncate">{task.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono">{project?.code || 'TASK'}</span>
                          <span>·</span>
                          <span>{sourceDisplay(task.source)}</span>
                          {task.reminderRule !== 'none' && (
                            <>
                              <span>·</span>
                              <span>{reminderDisplay(task.reminderRule)}</span>
                            </>
                          )}
                          {task.subtasks.length > 0 && (
                            <>
                              <span>·</span>
                              <span className="tabular-nums">
                                {task.subtasks.filter((s) => s.completed).length}/
                                {task.subtasks.length} subtasks
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td
                        className="py-3 px-4 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canEdit ? (
                          <select
                            value={task.status}
                            aria-label={`Status for ${task.title}`}
                            onChange={(e) => onUpdateTask(task.id, { status: e.target.value })}
                            className="text-xs bg-white border border-slate-200 rounded px-2 py-1 text-slate-700"
                          >
                            {statuses.map((st) => (
                              <option key={st} value={st}>
                                {statusDisplay(st)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-700">
                            {statusDisplay(task.status)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs ${pri.textClass}`}>{pri.label}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Avatar person={assignee} size="xs" />
                          <span className="text-xs text-slate-700">
                            {assignee?.name || 'Unassigned'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {task.loggedHours}h / {task.estimatedHours}h
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatShortDate(task.startDate)} → {formatShortDate(task.dueDate)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {boardColumns.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div
                key={col}
                className="bg-slate-100/70 border border-slate-200 rounded-lg p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-800">{statusDisplay(col)}</span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {colTasks.length}
                  </span>
                </div>
                {colTasks.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-200 rounded-md p-5 text-center text-xs text-slate-400">
                    No tasks
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const project = projects.find((p) => p.id === task.projectId);
                    const assignee = people.find((p) => p.id === task.assigneeId);
                    const pri = priorityDisplay(task.priority);
                    return (
                      <button
                        key={task.id}
                        onClick={() => onSelectTask(task)}
                        className="w-full text-left bg-white border border-slate-200 rounded-md p-3.5 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        <div className="text-[11px] font-mono text-slate-500 flex items-center justify-between">
                          <span>{project?.code || 'TASK'}</span>
                          <span className={pri.textClass}>{pri.label}</span>
                        </div>
                        <div className="text-sm font-medium text-slate-900 leading-snug">
                          {task.title}
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Avatar person={assignee} size="xs" />
                            <span className="text-xs text-slate-600 truncate">
                              {assignee?.name}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                            {formatShortDate(task.dueDate)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
