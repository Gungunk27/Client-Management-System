import { useState } from 'react';
import { ArrowRight, Plus, Search, X } from 'lucide-react';
import type {
  Client,
  KnowledgeDoc,
  Meeting,
  Person,
  Project,
  ProjectTemplate,
  Task,
} from '../types/workos';
import { formatCurrency, formatShortDate, healthDisplay } from '../lib/format';
import { ClientDetailView } from './ClientDetailView';

interface ClientsKnowledgeViewProps {
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  meetings: Meeting[];
  knowledge: KnowledgeDoc[];
  people: Person[];
  templates: ProjectTemplate[];
  canEdit: boolean;
  canManage: boolean;
  onSelectTask: (task: Task) => void;
  onCreateClient: (payload: Partial<Client>) => Promise<void>;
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

export function ClientsKnowledgeView({
  clients,
  projects,
  tasks,
  meetings,
  knowledge,
  people,
  templates,
  canEdit,
  canManage,
  onSelectTask,
  onCreateClient,
  onAddClientNote,
  onCreateDoc,
  onCreateProject,
  onExtractMeeting,
}: ClientsKnowledgeViewProps) {
  const [tab, setTab] = useState<'clients' | 'knowledge'>('clients');
  const [activeClientId, setActiveClientId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedDocId, setSelectedDocId] = useState(knowledge[0]?.id || '');
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);

  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('Architecture');
  const [docClientId, setDocClientId] = useState('');
  const [docContent, setDocContent] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientIndustry, setClientIndustry] = useState('');
  const [clientTier, setClientTier] = useState<Client['tier']>('Growth');
  const [clientArr, setClientArr] = useState(72000);
  const [clientRetainer, setClientRetainer] = useState(40);
  const [clientContact, setClientContact] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [savingClient, setSavingClient] = useState(false);

  const activeClient = activeClientId ? clients.find((c) => c.id === activeClientId) : null;

  if (activeClient) {
    return (
      <ClientDetailView
        client={activeClient}
        projects={projects}
        tasks={tasks}
        meetings={meetings}
        knowledge={knowledge}
        people={people}
        templates={templates}
        canEdit={canEdit}
        canManage={canManage}
        onBack={() => setActiveClientId(null)}
        onSelectTask={onSelectTask}
        onAddClientNote={onAddClientNote}
        onCreateDoc={onCreateDoc}
        onCreateProject={onCreateProject}
        onExtractMeeting={onExtractMeeting}
      />
    );
  }

  const filteredDocs = knowledge.filter(
    (d) =>
      !search.trim() ||
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.content.toLowerCase().includes(search.toLowerCase()),
  );
  const activeDoc = filteredDocs.find((d) => d.id === selectedDocId) || filteredDocs[0];

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    setSavingDoc(true);
    try {
      await onCreateDoc({
        title: docTitle,
        category: docCategory,
        content: docContent,
        clientId: docClientId || undefined,
      });
      setDocTitle('');
      setDocContent('');
      setDocClientId('');
      setDocModalOpen(false);
    } finally {
      setSavingDoc(false);
    }
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    setSavingClient(true);
    try {
      await onCreateClient({
        name: clientName,
        industry: clientIndustry || 'B2B SaaS',
        tier: clientTier,
        arr: Number(clientArr) || 60000,
        retainerHours: Number(clientRetainer) || 40,
        primaryContact: clientContact || 'Account Sponsor',
        contactEmail: clientEmail || 'sponsor@client.io',
      });
      setClientName('');
      setClientIndustry('');
      setClientContact('');
      setClientEmail('');
      setClientModalOpen(false);
    } finally {
      setSavingClient(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md self-start">
          <button
            onClick={() => setTab('clients')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tab === 'clients' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Client Accounts ({clients.length})
          </button>
          <button
            onClick={() => setTab('knowledge')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tab === 'knowledge' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Knowledge Base ({knowledge.length})
          </button>
        </div>

        {tab === 'clients' && canManage && (
          <button
            onClick={() => setClientModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Client</span>
          </button>
        )}

        {tab === 'knowledge' && canEdit && (
          <button
            onClick={() => setDocModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Document</span>
          </button>
        )}
      </div>

      {tab === 'clients' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Client Account</th>
                  <th className="py-3 px-4">Tracked Assets</th>
                  <th className="py-3 px-4">Primary Contact</th>
                  <th className="py-3 px-4">Health</th>
                  <th className="py-3 px-4 text-right">Retainer</th>
                  <th className="py-3 px-4 text-right">ARR</th>
                  <th className="py-3 px-5 text-right">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {clients.map((client) => {
                  const linkedProjects = projects.filter((p) => p.clientId === client.id);
                  const linkedIds = new Set(linkedProjects.map((p) => p.id));
                  const loggedHrs = tasks
                    .filter((t) => linkedIds.has(t.projectId))
                    .reduce((sum, t) => sum + t.loggedHours, 0);
                  const docsCount = knowledge.filter((d) => d.clientId === client.id).length;
                  const mtgsCount = meetings.filter(
                    (m) => m.clientId === client.id || (m.projectId && linkedIds.has(m.projectId)),
                  ).length;
                  const health = healthDisplay(client.health);

                  return (
                    <tr
                      key={client.id}
                      onClick={() => setActiveClientId(client.id)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{client.name}</div>
                        <div className="text-xs text-slate-500">
                          {client.industry} · {client.tier}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                        {linkedProjects.length} projects · {docsCount} docs · {mtgsCount} meetings
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="text-slate-800">{client.primaryContact}</div>
                        <div className="text-slate-400">{client.contactEmail}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs ${health.textClass}`}>{health.label}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {loggedHrs}h / {client.retainerHours}h
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(client.arr)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600">
                          <span>Open Hub</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SOPs and specs..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md"
              />
            </div>
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
              {filteredDocs.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                const docClient = clients.find((c) => c.id === doc.clientId);
                return (
                  <button
                    key={doc.id}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-medium">{doc.title}</div>
                    <div
                      className={`text-xs mt-1 ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {doc.category}
                      {docClient ? ` · ${docClient.name}` : ''} · Updated{' '}
                      {formatShortDate(doc.updatedAt)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8">
            {activeDoc ? (
              <article className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="border-b border-slate-200 pb-4">
                  <div className="text-xs text-slate-500">
                    {activeDoc.category}
                    {activeDoc.clientId
                      ? ` · Client: ${clients.find((c) => c.id === activeDoc.clientId)?.name || ''}`
                      : ''}{' '}
                    · Author: {people.find((p) => p.id === activeDoc.authorId)?.name || 'Team'} ·
                    Updated {formatShortDate(activeDoc.updatedAt)}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 mt-1">
                    {activeDoc.title}
                  </h3>
                </div>
                <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {activeDoc.content}
                </div>
              </article>
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
                No matching knowledge documents.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: New Client */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Add Client Account
              </h3>
              <button
                onClick={() => setClientModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveClient} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Client Name
                  </label>
                  <input
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Meridian Labs"
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
                  <input
                    value={clientIndustry}
                    onChange={(e) => setClientIndustry(e.target.value)}
                    placeholder="e.g. Enterprise FinOps"
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tier</label>
                  <select
                    value={clientTier}
                    onChange={(e) => setClientTier(e.target.value as Client['tier'])}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    <option value="Enterprise">Enterprise</option>
                    <option value="Scale">Scale</option>
                    <option value="Growth">Growth</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">ARR ($)</label>
                  <input
                    type="number"
                    value={clientArr}
                    onChange={(e) => setClientArr(Number(e.target.value))}
                    className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Retainer (hrs)
                  </label>
                  <input
                    type="number"
                    value={clientRetainer}
                    onChange={(e) => setClientRetainer(Number(e.target.value))}
                    className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Contact
                  </label>
                  <input
                    value={clientContact}
                    onChange={(e) => setClientContact(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="alex@meridian.io"
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClientModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingClient}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingClient ? 'Creating...' : 'Create Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Document */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Publish Knowledge Document
              </h3>
              <button
                onClick={() => setDocModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDoc} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. Zero-Downtime Database Migration Runbook"
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    <option value="Architecture">Architecture</option>
                    <option value="Customer Solutions">Customer Solutions</option>
                    <option value="AI Governance">AI Governance</option>
                    <option value="Product Design">Product Design</option>
                    <option value="Client SOP">Client SOP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Attach to Client
                  </label>
                  <select
                    value={docClientId}
                    onChange={(e) => setDocClientId(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    <option value="">Workspace-Wide SOP</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Content</label>
                <textarea
                  required
                  rows={6}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Write SOP guidelines, architecture decisions, or runbook steps..."
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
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
                  {savingDoc ? 'Publishing...' : 'Publish Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
