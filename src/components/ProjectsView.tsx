import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type {
  Client,
  Person,
  Project,
  ProjectHealth,
  ProjectTemplate,
  Task,
} from '../types/workos';
import { formatShortDate, healthDisplay, isTaskDone, statusDisplay } from '../lib/format';
import { Avatar } from './Avatar';

interface ProjectsViewProps {
  projects: Project[];
  tasks: Task[];
  people: Person[];
  clients: Client[];
  templates: ProjectTemplate[];
  departments: string[];
  canEdit: boolean;
  onCreateProject: (payload: Partial<Project> & { templateId?: string }) => Promise<void>;
  onUpdateProject: (id: string, payload: Partial<Project>) => Promise<void>;
  onSelectTask: (task: Task) => void;
}

export function ProjectsView({
  projects,
  tasks,
  people,
  clients,
  templates,
  departments,
  canEdit,
  onCreateProject,
  onUpdateProject,
  onSelectTask,
}: ProjectsViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'kanban' | 'timeline'>('list');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [templateId, setTemplateId] = useState<string>('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState(departments[0] || 'Engineering');
  const [leadId, setLeadId] = useState(people[0]?.id || '');
  const [clientId, setClientId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [targetDate, setTargetDate] = useState('2027-01-30');
  const [statusesInput, setStatusesInput] = useState('todo, in_progress, review, done');
  const [submitting, setSubmitting] = useState(false);

  const [editingStatusesProject, setEditingStatusesProject] = useState<Project | null>(null);
  const [newStatusLabel, setNewStatusLabel] = useState('');

  const filtered = projects.filter((p) => deptFilter === 'all' || p.department === deptFilter);
  const selectedTemplate = templates.find((t) => t.id === templateId);

  const handleTemplateSelect = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) {
      setDepartment(tpl.category);
      setStatusesInput(tpl.customStatuses.join(', '));
      if (!description) setDescription(tpl.description);
      const d = new Date(`${startDate}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + tpl.defaultDurationDays);
      setTargetDate(d.toISOString().slice(0, 10));
    } else {
      setStatusesInput('todo, in_progress, review, done');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const customStatuses = statusesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onCreateProject({
        name,
        code,
        description,
        department,
        leadId,
        clientId: clientId || undefined,
        startDate,
        targetDate,
        templateId: templateId || undefined,
        customStatuses: customStatuses.length > 0 ? customStatuses : undefined,
      });
      setName('');
      setCode('');
      setDescription('');
      setTemplateId('');
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddProjectStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStatusesProject || !newStatusLabel.trim()) return;
    const clean = newStatusLabel.trim();
    if (editingStatusesProject.customStatuses.includes(clean)) return;
    const updatedStatuses = [...editingStatusesProject.customStatuses];
    const doneIdx = updatedStatuses.findIndex((s) => isTaskDone(s));
    if (doneIdx >= 0) {
      updatedStatuses.splice(doneIdx, 0, clean);
    } else {
      updatedStatuses.push(clean);
    }
    await onUpdateProject(editingStatusesProject.id, { customStatuses: updatedStatuses });
    setEditingStatusesProject({ ...editingStatusesProject, customStatuses: updatedStatuses });
    setNewStatusLabel('');
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md">
            {(['list', 'kanban', 'timeline'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'timeline' ? 'Timeline' : mode}
              </button>
            ))}
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="text-xs bg-white border border-slate-200 rounded-md px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {canEdit && (
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>
        )}
      </div>

      {/* View: List */}
      {viewMode === 'list' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Client / Workflow</th>
                  <th className="py-3 px-4">Lead</th>
                  <th className="py-3 px-4">Health</th>
                  <th className="py-3 px-4 text-right">Tasks</th>
                  <th className="py-3 px-4 text-right">Progress</th>
                  <th className="py-3 px-5 text-right">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((project) => {
                  const lead = people.find((p) => p.id === project.leadId);
                  const client = clients.find((c) => c.id === project.clientId);
                  const projectTasks = tasks.filter((t) => t.projectId === project.id);
                  const doneCount = projectTasks.filter((t) => isTaskDone(t.status)).length;
                  const health = healthDisplay(project.health);

                  return (
                    <tr key={project.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 max-w-md">
                        <div className="font-medium text-slate-900">{project.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {project.code}
                          {project.templateName ? ` · ${project.templateName}` : ''} ·{' '}
                          {project.description}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">
                          {client?.name || 'Internal Platform'}
                        </div>
                        <div className="text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span className="truncate max-w-[180px]">
                            {project.customStatuses.map(statusDisplay).join(' → ')}
                          </span>
                          {canEdit && (
                            <button
                              onClick={() => setEditingStatusesProject(project)}
                              className="text-blue-600 hover:underline shrink-0"
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Avatar person={lead} size="xs" />
                          <span className="text-xs text-slate-700">{lead?.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {canEdit ? (
                          <select
                            value={project.health}
                            aria-label={`Change health for ${project.name}`}
                            onChange={(e) =>
                              onUpdateProject(project.id, {
                                health: e.target.value as ProjectHealth,
                              })
                            }
                            className={`text-xs bg-transparent border border-slate-200 rounded px-2 py-1 focus:outline-none ${health.textClass}`}
                          >
                            <option value="green">On Track</option>
                            <option value="amber">At Risk</option>
                            <option value="red">Blocked</option>
                          </select>
                        ) : (
                          <span className={`text-xs ${health.textClass}`}>{health.label}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {doneCount}/{projectTasks.length}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-800 rounded-full"
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs text-slate-700 tabular-nums w-8">
                            {project.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatShortDate(project.targetDate)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View: Kanban by Health */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['green', 'amber', 'red'] as const).map((healthKey) => {
            const group = filtered.filter((p) => p.health === healthKey);
            const info = healthDisplay(healthKey);
            return (
              <div
                key={healthKey}
                className="bg-slate-100/70 border border-slate-200 rounded-lg p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <span className={`text-xs font-semibold ${info.textClass}`}>{info.label}</span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {group.length}
                  </span>
                </div>
                {group.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-200 rounded-md p-6 text-center text-xs text-slate-400">
                    No projects in {info.label}
                  </div>
                ) : (
                  group.map((project) => {
                    const lead = people.find((p) => p.id === project.leadId);
                    const openProjectTasks = tasks.filter(
                      (t) => t.projectId === project.id && !isTaskDone(t.status),
                    );
                    return (
                      <div
                        key={project.id}
                        className="bg-white border border-slate-200 rounded-md p-4 space-y-3"
                      >
                        <div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {project.code} · {project.department}
                          </div>
                          <div className="font-display font-semibold text-sm text-slate-900 mt-0.5">
                            {project.name}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {project.healthReason}
                          </p>
                        </div>
                        <div className="space-y-1">
                          {openProjectTasks.slice(0, 2).map((task) => (
                            <button
                              key={task.id}
                              onClick={() => onSelectTask(task)}
                              className="w-full text-left text-xs text-slate-700 hover:text-blue-600 py-1 border-t border-slate-100 truncate block"
                            >
                              {task.title}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-2">
                            <Avatar person={lead} size="xs" />
                            <span className="text-xs text-slate-600">{lead?.name}</span>
                          </div>
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {project.progress}%
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* View: Timeline (Gantt) */}
      {viewMode === 'timeline' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Delivery Roadmap (Q4 2026 – Q1 2027)
              </h3>
              <p className="text-xs text-slate-500">
                Milestone span and current completion ratio across active initiatives.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-8 font-mono text-[11px] text-slate-400">
              <span>Oct 2026</span>
              <span>Nov 2026</span>
              <span>Dec 2026</span>
              <span>Jan 2027</span>
            </div>
          </div>

          <div className="space-y-4">
            {filtered.map((project, idx) => {
              const health = healthDisplay(project.health);
              const offsetPct = (idx * 11) % 35;
              const spanPct = Math.max(32, 65 - idx * 6);
              return (
                <div key={project.id} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
                  <div className="sm:col-span-4 min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{project.name}</div>
                    <div className="text-xs text-slate-500">
                      <span className={health.textClass}>{health.label}</span>
                      <span>
                        {' '}
                        · {formatShortDate(project.startDate)} –{' '}
                        {formatShortDate(project.targetDate)}
                      </span>
                    </div>
                  </div>
                  <div className="sm:col-span-8 bg-slate-100 h-7 rounded relative overflow-hidden">
                    <div
                      className="absolute top-1 bottom-1 rounded bg-slate-200 overflow-hidden"
                      style={{ left: `${offsetPct}%`, width: `${spanPct}%` }}
                    >
                      <div
                        className={`h-full ${
                          project.health === 'red'
                            ? 'bg-red-600'
                            : project.health === 'amber'
                              ? 'bg-amber-600'
                              : 'bg-slate-800'
                        }`}
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                    <span className="relative z-10 h-full flex items-center justify-end pr-2.5 font-mono text-[11px] text-slate-600 tabular-nums">
                      {project.progress}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* New Project Modal with Template Picker & Custom Statuses */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Create Project (Blank or From Template)
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Start from Template (ClickUp-style Blueprint)
                </label>
                <select
                  value={templateId}
                  onChange={(e) => handleTemplateSelect(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                >
                  <option value="">Blank Project</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} · {tpl.tasks.length} tasks · {tpl.defaultDurationDays}d
                    </option>
                  ))}
                </select>
                {selectedTemplate && (
                  <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-600 space-y-1">
                    <div className="font-semibold text-slate-800">
                      Auto-provisions {selectedTemplate.tasks.length} tasks with subtasks & reminders
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {selectedTemplate.tasks.map((t, i) => (
                        <li key={i}>
                          {t.title} ({t.priority}, due +{t.dueOffsetDays}d)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Project Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Vanguard Q1 SSO Expansion"
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Code</label>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="VGD-02"
                    className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope, key deliverable, and success criteria..."
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Project Lead
                  </label>
                  <select
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Client Account
                  </label>
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    <option value="">Internal</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Completion Date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Custom Workflow Statuses (comma-separated)
                </label>
                <input
                  value={statusesInput}
                  onChange={(e) => setStatusesInput(e.target.value)}
                  placeholder="todo, in_progress, Client Review, done"
                  className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Project Custom Statuses */}
      {editingStatusesProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Workflow Statuses · {editingStatusesProject.code}
              </h3>
              <button
                onClick={() => setEditingStatusesProject(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                {editingStatusesProject.customStatuses.map((st, idx) => (
                  <div
                    key={st}
                    className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {idx + 1}. {statusDisplay(st)}
                    </span>
                    {editingStatusesProject.customStatuses.length > 2 && (
                      <button
                        onClick={async () => {
                          const next = editingStatusesProject.customStatuses.filter(
                            (x) => x !== st,
                          );
                          await onUpdateProject(editingStatusesProject.id, {
                            customStatuses: next,
                          });
                          setEditingStatusesProject({
                            ...editingStatusesProject,
                            customStatuses: next,
                          });
                        }}
                        className="text-slate-400 hover:text-red-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddProjectStatus} className="flex gap-2">
                <input
                  value={newStatusLabel}
                  onChange={(e) => setNewStatusLabel(e.target.value)}
                  placeholder="Add stage (e.g. Waiting on Client)..."
                  className="flex-1 text-xs border border-slate-200 rounded-md px-3 py-2"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                >
                  Add Status
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
