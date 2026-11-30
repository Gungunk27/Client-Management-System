import { useState } from 'react';
import { Play, Plus, X } from 'lucide-react';
import type { Integration, Workflow } from '../types/workos';
import { formatShortDate } from '../lib/format';

interface AutomationViewProps {
  workflows: Workflow[];
  integrations: Integration[];
  canManage: boolean;
  onToggleWorkflow: (id: string) => Promise<void>;
  onRunWorkflow: (id: string) => Promise<void>;
  onCreateWorkflow: (payload: Partial<Workflow>) => Promise<void>;
  onToggleIntegration: (id: string) => Promise<void>;
}

export function AutomationView({
  workflows,
  integrations,
  canManage,
  onToggleWorkflow,
  onRunWorkflow,
  onCreateWorkflow,
  onToggleIntegration,
}: AutomationViewProps) {
  const [builderOpen, setBuilderOpen] = useState(false);
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('Task moved to Blocked');
  const [condition, setCondition] = useState('Priority == Urgent');
  const [action, setAction] = useState('Notify Project Lead in Slack #ops-alerts');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreateWorkflow({ name, trigger, condition, action });
      setName('');
      setBuilderOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Workflows Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Automation Studio
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Event-driven Trigger → Condition → Action workflows across projects, meetings, and clients.
            </p>
          </div>
          {canManage && (
            <button
              onClick={() => setBuilderOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Workflow Rule</span>
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Rule</th>
                  <th className="py-3 px-4">Trigger → Condition → Action</th>
                  <th className="py-3 px-4 text-right">Runs</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {workflows.map((wf) => (
                  <tr key={wf.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 max-w-xs">
                      <div className="font-medium text-slate-900">
                        <span className="font-mono text-xs text-slate-500 mr-2">{wf.code}</span>
                        {wf.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{wf.description}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-md">
                      <div>
                        <strong className="text-slate-800 font-medium">When:</strong> {wf.trigger}
                      </div>
                      <div className="text-slate-500">
                        <strong className="text-slate-700 font-medium">If:</strong> {wf.condition}
                      </div>
                      <div className="text-slate-700">
                        <strong className="text-slate-800 font-medium">Then:</strong> {wf.action}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      <div>{wf.runsCount}</div>
                      {wf.lastRunAt && (
                        <div className="text-[11px] text-slate-400">
                          {formatShortDate(wf.lastRunAt)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        disabled={!canManage}
                        onClick={() => onToggleWorkflow(wf.id)}
                        className={`text-xs font-medium px-2.5 py-1 rounded border transition-colors disabled:opacity-60 ${
                          wf.enabled
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        {wf.enabled ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        disabled={!canManage}
                        onClick={() => onRunWorkflow(wf.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Play className="w-3 h-3" />
                        <span>Test Run</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Integrations Section */}
      <section className="space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Connected Workspace Integrations
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            OAuth adapters for Slack alerts, Gmail drafts, Calendar availability, and GitHub PR sync.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold text-sm text-slate-900">
                    {item.name}
                  </span>
                  <span className="text-xs text-slate-400">· {item.category}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                <div className="text-[11px] font-mono pt-1">
                  {item.connected ? (
                    <span className="text-emerald-700">
                      Connected ({item.accountLabel})
                    </span>
                  ) : (
                    <span className="text-slate-400">Not connected</span>
                  )}
                </div>
              </div>
              <button
                disabled={!canManage}
                onClick={() => onToggleIntegration(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded border shrink-0 transition-colors disabled:opacity-50 ${
                  item.connected
                    ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {item.connected ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Visual Workflow Builder Modal */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Build Automation Rule
              </h3>
              <button
                onClick={() => setBuilderOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Rule Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Escalate Blocked Enterprise Deliverable"
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  1. Trigger Event
                </label>
                <select
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                >
                  <option>Task moved to Blocked</option>
                  <option>Meeting transcript uploaded</option>
                  <option>Project health shifts to Red</option>
                  <option>Client renewal within 30 days</option>
                  <option>New team member invited</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  2. Condition Filter
                </label>
                <input
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="w-full text-sm font-mono border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  3. Automated Action
                </label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                >
                  <option>Notify Project Lead in Slack #ops-alerts</option>
                  <option>Create follow-up review task for Manager</option>
                  <option>Draft client update in Gmail</option>
                  <option>Run AI Assignee Matcher on task</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBuilderOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? 'Saving...' : 'Activate Workflow'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
