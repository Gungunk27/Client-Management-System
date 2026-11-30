import { useState } from 'react';
import { ArrowLeft, Plus, Sparkles, X } from 'lucide-react';
import type {
  Client,
  KnowledgeDoc,
  Meeting,
  Person,
  Project,
  ProjectTemplate,
  Task,
} from '../types/workos';
import {
  formatCurrency,
  formatShortDate,
  healthDisplay,
  priorityDisplay,
  statusDisplay,
} from '../lib/format';
import { Avatar } from './Avatar';

interface ClientDetailViewProps {
  client: Client;
  projects: Project[];
  tasks: Task[];
  meetings: Meeting[];
  knowledge: KnowledgeDoc[];
  people: Person[];
  templates: ProjectTemplate[];
  canEdit: boolean;
  canManage: boolean;
  onBack: () => void;
  onSelectTask: (task: Task) => void;
  onAddClientNote: (clientId: string, body: string) => Promise<void>;
  onCreateDoc: (payload: {
    title: string;
    category: string;
    content: string;
    clientId?: string;
  }) => Promise<void>;
  onCreateProject: (
    payload: Partial<Project> & { templateId?: string },
  ) => Promise<void>;
  onExtractMeeting: (payload: {
    title: string;
    transcript: string;
    projectId?: string;
    clientId?: string;
  }) => Promise<Meeting>;
}

export function ClientDetailView({
  client,
  projects,
  tasks,
  meetings,
  knowledge,
  people,
  templates,
  canEdit,
  canManage,
  onBack,
  onSelectTask,
  onAddClientNote,
  onCreateDoc,
  onCreateProject,
  onExtractMeeting,
}: ClientDetailViewProps) {
  const [subTab, setSubTab] = useState<'projects' | 'docs' | 'meetings' | 'activity'>('projects');
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('Client SOP');
  const [docContent, setDocContent] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);

  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [projName, setProjName] = useState('');
  const [selectedTplId, setSelectedTplId] = useState(templates[0]?.id || '');
  const [creatingProj, setCreatingProj] = useState(false);

  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [mtgTitle, setMtgTitle] = useState('');
  const [mtgTranscript, setMtgTranscript] = useState('');
  const [extractingMtg, setExtractingMtg] = useState(false);
  const [mtgError, setMtgError] = useState<string | null>(null);

  const clientProjects = projects.filter((p) => p.clientId === client.id);
  const clientProjectIds = new Set(clientProjects.map((p) => p.id));
  const clientTasks = tasks.filter((t) => clientProjectIds.has(t.projectId));
  const clientDocs = knowledge.filter((d) => d.clientId === client.id);
  const clientMeetings = meetings.filter(
    (m) => m.clientId === client.id || (m.projectId && clientProjectIds.has(m.projectId)),
  );

  const totalLoggedHours = clientTasks.reduce((sum, t) => sum + t.loggedHours, 0);
  const retainerPct = Math.min(
    100,
    Math.round((totalLoggedHours / Math.max(1, client.retainerHours)) * 100),
  );
  const health = healthDisplay(client.health);

  // Unified chronological activity stream across notes, meetings, docs, and task logs
  const unifiedFeed = [
    ...(client.notes || []).map((n) => ({
      id: n.id,
      kind: 'Check-in Note',
      actor: people.find((p) => p.id === n.authorId)?.name || 'Team',
      summary: n.body,
      timestamp: n.createdAt,
    })),
    ...clientMeetings.map((m) => ({
      id: `feed-${m.id}`,
      kind: 'Meeting Tracked',
      actor: 'Meeting Intelligence',
      summary: `${m.title} — ${m.actionItems.length} action items extracted`,
      timestamp: m.date,
    })),
    ...clientDocs.map((d) => ({
      id: `feed-${d.id}`,
      kind: 'Client Document',
      actor: people.find((p) => p.id === d.authorId)?.name || 'Team',
      summary: `Published "${d.title}" (${d.category})`,
      timestamp: `${d.updatedAt}T12:00:00Z`,
    })),
    ...clientTasks.flatMap((t) =>
      t.activity.map((a) => ({
        id: `feed-${t.id}-${a.id}`,
        kind: 'Task Activity',
        actor: people.find((p) => p.id === a.actorId)?.name || 'Team',
        summary: `${a.action} on "${t.title}"`,
        timestamp: a.timestamp,
      })),
    ),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await onAddClientNote(client.id, noteText.trim());
      setNoteText('');
    } finally {
      setSavingNote(false);
    }
  };

  const handleCreateClientDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    setSavingDoc(true);
    try {
      await onCreateDoc({
        title: docTitle,
        category: docCategory,
        content: docContent,
        clientId: client.id,
      });
      setDocTitle('');
      setDocContent('');
      setDocModalOpen(false);
    } finally {
      setSavingDoc(false);
    }
  };

  const handleLaunchTemplateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    setCreatingProj(true);
    try {
      await onCreateProject({
        name: projName.trim(),
        clientId: client.id,
        templateId: selectedTplId || undefined,
      });
      setProjName('');
      setTplModalOpen(false);
    } finally {
      setCreatingProj(false);
    }
  };

  const handleAnalyzeClientMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtractingMtg(true);
    setMtgError(null);
    try {
      await onExtractMeeting({
        title: mtgTitle.trim() || `${client.name} Sync`,
        transcript: mtgTranscript,
        projectId: clientProjects[0]?.id,
        clientId: client.id,
      });
      setMtgTitle('');
      setMtgTranscript('');
      setMeetingModalOpen(false);
    } catch (err) {
      setMtgError(err instanceof Error ? err.message : 'Unable to analyze meeting.');
    } finally {
      setExtractingMtg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Summary Card */}
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Clients</span>
        </button>

        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="text-xs text-slate-500">
                {client.industry} · {client.tier} Tier · Primary Contact: {client.primaryContact} (
                {client.contactEmail})
              </div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                {client.name}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {canManage && (
                <button
                  onClick={() => setTplModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Launch Project from Template</span>
                </button>
              )}
              {canEdit && (
                <button
                  onClick={() => setDocModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  + Add Doc
                </button>
              )}
              {canEdit && (
                <button
                  onClick={() => setMeetingModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Log Meeting</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-5">
            <div>
              <div className="text-xs text-slate-500">Account Health</div>
              <div className={`text-sm mt-1 ${health.textClass}`}>{health.label}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Annual Recurring Revenue</div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                {formatCurrency(client.arr)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Renewal Date</div>
              <div className="font-mono text-sm text-slate-900 mt-1 tabular-nums">
                {formatShortDate(client.renewalDate)}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Retainer Hours Used</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {totalLoggedHours}h / {client.retainerHours}h
                </span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full ${
                    retainerPct > 90 ? 'bg-amber-600' : 'bg-slate-800'
                  }`}
                  style={{ width: `${retainerPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Client Hub Sub-tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md self-start inline-flex flex-wrap">
        <button
          onClick={() => setSubTab('projects')}
          className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
            subTab === 'projects' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Projects & Tasks ({clientProjects.length} / {clientTasks.length})
        </button>
        <button
          onClick={() => setSubTab('docs')}
          className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
            subTab === 'docs' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Client Docs ({clientDocs.length})
        </button>
        <button
          onClick={() => setSubTab('meetings')}
          className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
            subTab === 'meetings' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Meetings ({clientMeetings.length})
        </button>
        <button
          onClick={() => setSubTab('activity')}
          className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
            subTab === 'activity' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Tracked Activity ({unifiedFeed.length})
        </button>
      </div>

      {/* Tab 1: Projects & Tasks */}
      {subTab === 'projects' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Active Client Projects
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {clientProjects.length} projects
              </span>
            </div>
            {clientProjects.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No projects linked to {client.name} yet. Launch one from a template above.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {clientProjects.map((project) => {
                  const pHealth = healthDisplay(project.health);
                  const lead = people.find((p) => p.id === project.leadId);
                  return (
                    <div
                      key={project.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900">
                          <span className="font-mono text-xs text-slate-500 mr-2">
                            {project.code}
                          </span>
                          {project.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          <span className={pHealth.textClass}>{pHealth.label}</span>
                          <span> · Workflow: {project.customStatuses.map(statusDisplay).join(' → ')}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="flex items-center gap-2">
                          <Avatar person={lead} size="xs" />
                          <span className="text-xs text-slate-700">{lead?.name}</span>
                        </div>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {project.progress}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                All Deliverables for {client.name}
              </h3>
            </div>
            {clientTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No tasks tracked yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {clientTasks.map((task) => {
                  const assignee = people.find((p) => p.id === task.assigneeId);
                  const pri = priorityDisplay(task.priority);
                  return (
                    <button
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {task.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span>{statusDisplay(task.status)}</span>
                          <span> · </span>
                          <span className={pri.textClass}>{pri.label}</span>
                          <span> · Start {formatShortDate(task.startDate)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <Avatar person={assignee} size="xs" />
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          Due {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Client Docs */}
      {subTab === 'docs' && (
        <div className="space-y-4">
          {clientDocs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
              <div className="text-sm font-medium text-slate-900">
                No documents attached to {client.name}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Attach onboarding runbooks, architecture specs, or SOW notes directly to this client.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {clientDocs.map((doc) => (
                <article
                  key={doc.id}
                  className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5"
                >
                  <div className="text-xs text-slate-500">
                    {doc.category} · Updated {formatShortDate(doc.updatedAt)} ·{' '}
                    {people.find((p) => p.id === doc.authorId)?.name}
                  </div>
                  <h4 className="font-display text-sm font-semibold text-slate-900">
                    {doc.title}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {doc.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Client Meetings */}
      {subTab === 'meetings' && (
        <div className="space-y-4">
          {clientMeetings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
              <div className="text-sm font-medium text-slate-900">
                No meetings recorded for {client.name}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Log a meeting transcript to automatically extract decisions, risks, and action items.
              </p>
            </div>
          ) : (
            clientMeetings.map((mtg) => (
              <div key={mtg.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-slate-900">{mtg.title}</h4>
                  <span className="font-mono text-xs text-slate-500">
                    {formatShortDate(mtg.date)}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{mtg.summary}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <div className="font-semibold text-slate-800 mb-1">Decisions</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {mtg.decisions.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 mb-1">
                      Action Items ({mtg.actionItems.length})
                    </div>
                    <ul className="space-y-1 text-slate-600">
                      {mtg.actionItems.map((a) => (
                        <li key={a.id}>
                          {a.title} · <span className="capitalize">{a.status}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Unified Tracked Activity & Notes */}
      {subTab === 'activity' && (
        <div className="space-y-5">
          {canEdit && (
            <form
              onSubmit={handleAddNote}
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row gap-3"
            >
              <input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={`Log a check-in note, client call update, or risk for ${client.name}...`}
                className="flex-1 text-xs border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                disabled={savingNote || !noteText.trim()}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {savingNote ? 'Saving...' : 'Log Check-in'}
              </button>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {unifiedFeed.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No tracked activity yet for {client.name}.
              </div>
            ) : (
              unifiedFeed.map((entry) => (
                <div key={entry.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span className="font-medium text-slate-800">{entry.kind}</span> ·{' '}
                      {entry.actor}
                    </div>
                    <div className="text-sm text-slate-800 mt-0.5">{entry.summary}</div>
                  </div>
                  <span className="font-mono text-xs text-slate-400 shrink-0 tabular-nums">
                    {formatShortDate(entry.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Client Document */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Attach Document to {client.name}
              </h3>
              <button
                onClick={() => setDocModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateClientDoc} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Document Title
                </label>
                <input
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. Q1 Security & SLA Addendum"
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                >
                  <option value="Client SOP">Client SOP</option>
                  <option value="Contract & SLA">Contract & SLA</option>
                  <option value="Architecture">Architecture</option>
                  <option value="Onboarding">Onboarding</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Content</label>
                <textarea
                  required
                  rows={5}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDoc}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingDoc ? 'Saving...' : 'Attach Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Launch Project from Template */}
      {tplModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Launch Project for {client.name}
              </h3>
              <button
                onClick={() => setTplModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleLaunchTemplateProject} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Project Name
                </label>
                <input
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder={`e.g. ${client.name} Q1 Expansion`}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Project Template
                </label>
                <select
                  value={selectedTplId}
                  onChange={(e) => setSelectedTplId(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                >
                  <option value="">Blank Project (Default statuses)</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.tasks.length} tasks)
                    </option>
                  ))}
                </select>
              </div>
              {selectedTplId && (
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-800">
                    Included Statuses:{' '}
                    {templates
                      .find((t) => t.id === selectedTplId)
                      ?.customStatuses.map(statusDisplay)
                      .join(' → ')}
                  </div>
                  <div>
                    Auto-creates{' '}
                    {templates.find((t) => t.id === selectedTplId)?.tasks.length || 0} tasks with
                    relative completion dates and reminders.
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProj}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {creatingProj ? 'Launching...' : 'Launch Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Log & Analyze Client Meeting */}
      {meetingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Log Client Meeting for {client.name}
              </h3>
              <button
                onClick={() => setMeetingModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAnalyzeClientMeeting} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Meeting Title
                </label>
                <input
                  required
                  value={mtgTitle}
                  onChange={(e) => setMtgTitle(e.target.value)}
                  placeholder={`e.g. ${client.name} Weekly Delivery Sync`}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes or Transcript
                </label>
                <textarea
                  required
                  rows={5}
                  value={mtgTranscript}
                  onChange={(e) => setMtgTranscript(e.target.value)}
                  placeholder="Paste call notes or transcript to extract summary, decisions, and action items..."
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              {mtgError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
                  {mtgError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMeetingModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={extractingMtg || mtgTranscript.trim().length < 20}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{extractingMtg ? 'Analyzing...' : 'Extract & Track Meeting'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
