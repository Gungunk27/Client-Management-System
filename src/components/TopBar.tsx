import { useState } from 'react';
import { Bell, Menu, MessageSquare, Plus, Search, X } from 'lucide-react';
import type { Project, Task } from '../types/workos';
import { formatShortDate, getActiveReminders, priorityDisplay } from '../lib/format';
import type { NavTab } from './Sidebar';

interface TopBarProps {
  orgName: string;
  activeTab: NavTab;
  tasks: Task[];
  projects: Project[];
  onOpenMobileNav: () => void;
  onOpenCommandBar: () => void;
  onOpenAssistant: () => void;
  onOpenNewTask: () => void;
  onSelectTask: (task: Task) => void;
  canCreate: boolean;
}

const TAB_LABELS: Record<NavTab, string> = {
  overview: 'Overview',
  projects: 'Projects',
  tasks: 'Tasks',
  meetings: 'Meeting Intelligence',
  people: 'People & Skills',
  clients: 'Clients & Knowledge Base',
  automation: 'Automation Studio',
  settings: 'Organisation Settings',
};

export function TopBar({
  orgName,
  activeTab,
  tasks,
  projects,
  onOpenMobileNav,
  onOpenCommandBar,
  onOpenAssistant,
  onOpenNewTask,
  onSelectTask,
  canCreate,
}: TopBarProps) {
  const [remindersOpen, setRemindersOpen] = useState(false);
  const activeReminders = getActiveReminders(tasks);

  return (
    <>
      <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
        {/* Zone 1: Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileNav}
            className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-500 hidden sm:inline truncate">{orgName}</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <h1 className="font-display font-semibold text-slate-900 truncate">
              {TAB_LABELS[activeTab]}
            </h1>
          </div>
        </div>

        {/* Zone 2: Command Search */}
        <div className="flex-1 max-w-md hidden md:block">
          <button
            onClick={onOpenCommandBar}
            className="w-full flex items-center justify-between px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-500 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Search workspace or run AI command...</span>
            </span>
            <kbd className="font-mono text-[11px] text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenCommandBar}
            className="md:hidden p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Open command bar"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={() => setRemindersOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            aria-label="Open task reminders"
          >
            <Bell className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden sm:inline">Reminders</span>
            {activeReminders.length > 0 && (
              <span className="font-mono text-xs text-amber-700 font-semibold tabular-nums">
                {activeReminders.length}
              </span>
            )}
          </button>
          <button
            onClick={onOpenAssistant}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
            <span>AI Assistant</span>
          </button>
          {canCreate && (
            <button
              onClick={onOpenNewTask}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Task</span>
            </button>
          )}
        </div>
      </header>

      {/* Reminders Slide-over */}
      {remindersOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setRemindersOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Due Dates & Task Reminders
                </h3>
                <p className="text-xs text-slate-500">
                  Tasks overdue or inside their configured reminder window.
                </p>
              </div>
              <button
                onClick={() => setRemindersOpen(false)}
                className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                aria-label="Close reminders"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {activeReminders.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No active reminders or overdue tasks.
                </div>
              ) : (
                activeReminders.map(({ task, urgency, label }) => {
                  const project = projects.find((p) => p.id === task.projectId);
                  const pri = priorityDisplay(task.priority);
                  return (
                    <button
                      key={task.id}
                      onClick={() => {
                        setRemindersOpen(false);
                        onSelectTask(task);
                      }}
                      className="w-full text-left p-4 hover:bg-slate-50 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={
                            urgency === 'overdue'
                              ? 'text-red-700 font-semibold'
                              : urgency === 'due_today'
                                ? 'text-amber-700 font-semibold'
                                : 'text-blue-700 font-medium'
                          }
                        >
                          {label}
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          Due {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-900">{task.title}</div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">{project?.code}</span>
                        <span> · </span>
                        <span className={pri.textClass}>{pri.label}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
