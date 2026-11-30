import { useEffect, useState } from 'react';
import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
import type { Task, WorkspaceState } from '../types/workos';
import { api } from '../lib/api';
import type { NavTab } from './Sidebar';

interface CommandBarModalProps {
  workspace: WorkspaceState;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onSelectTask: (task: Task) => void;
  onCreateTaskDraft: (draft: {
    title?: string;
    projectId?: string;
    assigneeId?: string;
    priority?: Task['priority'];
  }) => Promise<void>;
}

export function CommandBarModal({
  workspace,
  onClose,
  onNavigate,
  onSelectTask,
  onCreateTaskDraft,
}: CommandBarModalProps) {
  const [query, setQuery] = useState('');
  const [aiResult, setAiResult] = useState<{
    intent: string;
    targetTab?: string;
    answer: string;
    taskDraft?: {
      title?: string;
      projectId?: string;
      assigneeId?: string;
      priority?: Task['priority'];
    };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const matchingTasks = q
    ? workspace.tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const matchingProjects = q
    ? workspace.projects
        .filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q))
        .slice(0, 3)
    : [];

  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setAiResult(null);
    try {
      const res = await api.runCommand(query.trim());
      if (res.intent === 'navigate' && res.targetTab) {
        onNavigate(res.targetTab as NavTab);
        onClose();
        return;
      }
      setAiResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Command execution failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-start justify-center pt-20 p-4">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-xl overflow-hidden shadow-lg">
        <form
          onSubmit={handleRunAi}
          className="flex items-center gap-3 px-4 py-3 border-b border-slate-200"
        >
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks/projects, or ask Gemini (e.g. 'create urgent task for SOC2')..."
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3 h-3" />
            <span>{loading ? 'Running...' : 'Ask AI'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
            aria-label="Close command bar"
          >
            <X className="w-4 h-4" />
          </button>
        </form>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
          {error && <div className="p-4 text-xs text-red-700 bg-red-50">{error}</div>}

          {aiResult && (
            <div className="p-4 bg-slate-50 space-y-2.5">
              <div className="text-xs font-semibold text-blue-700">WorkOS AI Response</div>
              <p className="text-sm text-slate-800 leading-relaxed">{aiResult.answer}</p>
              {aiResult.intent === 'create_task' && aiResult.taskDraft?.title && (
                <button
                  onClick={async () => {
                    await onCreateTaskDraft(aiResult.taskDraft!);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Create Task: "{aiResult.taskDraft.title}"
                </button>
              )}
            </div>
          )}

          {matchingProjects.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 text-[11px] font-medium text-slate-400">Projects</div>
              {matchingProjects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onNavigate('projects');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded text-xs hover:bg-slate-50 flex items-center justify-between"
                >
                  <span className="font-medium text-slate-800">
                    {p.code} · {p.name}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {matchingTasks.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 text-[11px] font-medium text-slate-400">Tasks</div>
              {matchingTasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectTask(t);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded text-xs hover:bg-slate-50 flex items-center justify-between"
                >
                  <span className="text-slate-800 truncate">{t.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                </button>
              ))}
            </div>
          )}

          {!q && !aiResult && (
            <div className="p-4 space-y-2">
              <div className="text-[11px] font-medium text-slate-400">Quick Navigation & Prompts</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => {
                    onNavigate('meetings');
                    onClose();
                  }}
                  className="text-left px-3 py-2 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Go to Meeting Intelligence
                </button>
                <button
                  onClick={() => {
                    onNavigate('automation');
                    onClose();
                  }}
                  className="text-left px-3 py-2 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Go to Automation Studio
                </button>
                <button
                  onClick={() => setQuery('Which projects are at risk or blocked right now?')}
                  className="text-left px-3 py-2 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Ask: Which projects are blocked?
                </button>
                <button
                  onClick={() =>
                    setQuery('Create urgent task to verify Vanguard SAML metadata expiry alerts')
                  }
                  className="text-left px-3 py-2 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Draft task via natural language
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
