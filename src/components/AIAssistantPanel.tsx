import { useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';

interface AIAssistantPanelProps {
  orgName: string;
  onClose: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const STARTER_PROMPTS = [
  'Which projects are currently at risk or blocked, and why?',
  'Who has the most available engineering capacity this week?',
  'Summarize pending meeting action items that need manager approval.',
];

export function AIAssistantPanel({ orgName, onClose }: AIAssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: `Ask me about ${orgName}'s live projects, blocked deliverables, team workload capacity, or client renewals.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendPrompt = async (text: string) => {
    if (!text.trim() || loading) return;
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: text.trim() }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);
    try {
      const { reply } = await api.chatAssistant(
        nextMessages.filter((_, idx) => idx > 0).map((m) => ({ role: m.role, content: m.content })),
      );
      setMessages([...nextMessages, { role: 'assistant', content: reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/35" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              WorkOS AI Assistant
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Close AI Assistant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`text-sm leading-relaxed rounded-lg p-3.5 whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white ml-8'
                  : 'bg-slate-50 border border-slate-200 text-slate-800 mr-4'
              }`}
            >
              {msg.content}
            </div>
          ))}

          {loading && (
            <div className="text-xs text-slate-500 px-2">Analyzing live workspace state...</div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
              {error}
            </div>
          )}

          {messages.length === 1 && (
            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-medium text-slate-400">Suggested Queries</div>
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendPrompt(prompt)}
                  className="w-full text-left text-xs text-slate-700 bg-white border border-slate-200 rounded-md px-3 py-2 hover:bg-slate-50 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="p-4 border-t border-slate-200 flex gap-2 shrink-0"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about projects, tasks, or team load..."
            className="flex-1 text-xs border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-3 py-2 bg-blue-600 text-white rounded-md text-xs font-medium hover:bg-blue-700 disabled:opacity-40 flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </aside>
    </div>
  );
}
