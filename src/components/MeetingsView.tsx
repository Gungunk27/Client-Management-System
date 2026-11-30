import { useState } from 'react';
import { Check, FileText, Sparkles, Upload, X } from 'lucide-react';
import type { Meeting, Person, Project, Task } from '../types/workos';
import { formatShortDate, priorityDisplay } from '../lib/format';
import { Avatar } from './Avatar';

interface MeetingsViewProps {
  meetings: Meeting[];
  projects: Project[];
  people: Person[];
  canApprove: boolean;
  onExtractMeeting: (payload: {
    title: string;
    transcript: string;
    projectId?: string;
  }) => Promise<Meeting>;
  onApproveActionItem: (
    meetingId: string,
    itemId: string,
    action: 'approve' | 'dismiss',
    overrides?: { assigneeId?: string; priority?: Task['priority'] },
  ) => Promise<void>;
}

const SAMPLE_TRANSCRIPT = `Maya Lin: Thanks everyone for joining the Q1 Billing & Kinetix Copilot check-in. Priya, how is the pgvector benchmark looking?
Priya Nair: Retrieval p95 is down to 34ms across 250k chunks. We need to document the HNSW parameters in the Knowledge Base and add automated latency regression checks in GitHub CI.
Devon Brooks: Kinetix Financial wants an API quota alert banner before they roll this out to 400 analysts next week.
Elena Rostova: I have the quota warning banner spec ready, just need 2 days of frontend implementation.
Marcus Vance: I can pair with Devon on the Stripe usage webhook verification once OIDC PKCE wraps on Wednesday.
Maya Lin: Great. Let's make sure Priya adds the CI latency benchmark and Elena hands off the quota banner spec by Thursday.`;

export function MeetingsView({
  meetings,
  projects,
  people,
  canApprove,
  onExtractMeeting,
  onApproveActionItem,
}: MeetingsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(meetings[0]?.id || '');
  const [showAnalyzer, setShowAnalyzer] = useState(false);

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [transcript, setTranscript] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [assigneeOverrides, setAssigneeOverrides] = useState<Record<string, string>>({});

  const activeMeeting = meetings.find((m) => m.id === selectedId) || meetings[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setTranscript(text);
    if (!title) {
      setTitle(file.name.replace(/\.(txt|md|vtt)$/i, ''));
    }
  };

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtracting(true);
    setExtractError(null);
    try {
      const created = await onExtractMeeting({
        title: title.trim() || 'Operational Sync',
        transcript,
        projectId,
      });
      setSelectedId(created.id);
      setShowAnalyzer(false);
      setTitle('');
      setTranscript('');
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleAction = async (
    meetingId: string,
    itemId: string,
    action: 'approve' | 'dismiss',
  ) => {
    setBusyItemId(itemId);
    try {
      await onApproveActionItem(meetingId, itemId, action, {
        assigneeId: assigneeOverrides[itemId],
      });
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Meeting Intelligence
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload or paste transcripts to extract summaries, decisions, risks, and skill-matched task drafts.
          </p>
        </div>
        <button
          onClick={() => setShowAnalyzer((prev) => !prev)}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{showAnalyzer ? 'Back to Meetings' : 'Analyze New Transcript'}</span>
        </button>
      </div>

      {/* Analyzer Form */}
      {showAnalyzer && (
        <form
          onSubmit={handleExtract}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Extract Action Items with Gemini
            </h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setTitle('Q1 Billing & Kinetix Copilot Sync');
                  setTranscript(SAMPLE_TRANSCRIPT);
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Load sample transcript
              </button>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload .txt / .vtt</span>
                <input
                  type="file"
                  accept=".txt,.md,.vtt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Meeting Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekly Engineering Architecture Review"
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Linked Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Raw Meeting Transcript
            </label>
            <textarea
              required
              rows={7}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Paste speaker-attributed meeting notes or transcript here..."
              className="w-full text-sm font-sans border border-slate-200 rounded-md px-3 py-2 leading-relaxed"
            />
          </div>

          {extractError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
              {extractError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAnalyzer(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={extracting || transcript.trim().length < 20}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{extracting ? 'Extracting intelligence...' : 'Run AI Extraction'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Meetings Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 self-start">
          <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-800">
            Recorded Meetings ({meetings.length})
          </div>
          {meetings.map((m) => {
            const pending = m.actionItems.filter((a) => a.status === 'pending').length;
            const isSelected = activeMeeting?.id === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedId(m.id)}
                className={`w-full text-left p-4 transition-colors ${
                  isSelected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-medium leading-snug">{m.title}</div>
                <div
                  className={`text-xs mt-1 flex items-center justify-between ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  <span className="font-mono">{formatShortDate(m.date)}</span>
                  <span className="tabular-nums">
                    {pending > 0 ? `${pending} pending approval` : 'All reviewed'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Detail */}
        {activeMeeting && (
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4">
                <div className="text-xs font-mono text-slate-500">
                  {formatShortDate(activeMeeting.date)} ·{' '}
                  {projects.find((p) => p.id === activeMeeting.projectId)?.name || 'General'}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-1">
                  {activeMeeting.title}
                </h3>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-900 mb-1.5">Executive Summary</h4>
                <p className="text-sm text-slate-700 leading-relaxed">{activeMeeting.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 mb-2">Key Decisions</h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                    {activeMeeting.decisions.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-red-700 mb-2">Flagged Risks</h4>
                  {activeMeeting.risks.length === 0 ? (
                    <p className="text-xs text-slate-500">No material risks identified.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                      {activeMeeting.risks.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Action Items */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h4 className="font-display text-sm font-semibold text-slate-900">
                  AI-Extracted Action Items ({activeMeeting.actionItems.length})
                </h4>
                <span className="text-xs text-slate-500">
                  Human approval required before adding to Tasks
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {activeMeeting.actionItems.map((item) => {
                  const chosenAssigneeId =
                    assigneeOverrides[item.id] || item.suggestedAssigneeId;
                  const assignee = people.find((p) => p.id === chosenAssigneeId);
                  const pri = priorityDisplay(item.priority);
                  const isBusy = busyItemId === item.id;

                  return (
                    <div key={item.id} className="p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-sm font-medium text-slate-900">{item.title}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-1.5">
                            <span className={pri.textClass}>{pri.label}</span>
                            <span>·</span>
                            <span className="font-mono">Due {formatShortDate(item.dueDate)}</span>
                            <span>·</span>
                            <span className="capitalize">Status: {item.status}</span>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600">{item.rationale}</p>

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <Avatar person={assignee} size="xs" />
                          {item.status === 'pending' && canApprove ? (
                            <select
                              value={chosenAssigneeId}
                              onChange={(e) =>
                                setAssigneeOverrides((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              aria-label="Override suggested assignee"
                              className="text-xs bg-white border border-slate-200 rounded px-2 py-1 text-slate-700"
                            >
                              {people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.department})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-700">{assignee?.name}</span>
                          )}
                        </div>

                        {item.status === 'pending' && canApprove && (
                          <div className="flex items-center gap-2">
                            <button
                              disabled={isBusy}
                              onClick={() => handleAction(activeMeeting.id, item.id, 'dismiss')}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Dismiss</span>
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => handleAction(activeMeeting.id, item.id, 'approve')}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve & Create Task</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Raw Transcript Collapsible */}
            <details className="bg-white border border-slate-200 rounded-lg p-4">
              <summary className="text-xs font-semibold text-slate-700 cursor-pointer flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                <span>View Source Transcript</span>
              </summary>
              <pre className="mt-3 text-xs text-slate-600 whitespace-pre-wrap font-sans leading-relaxed border-t border-slate-100 pt-3">
                {activeMeeting.transcript}
              </pre>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
