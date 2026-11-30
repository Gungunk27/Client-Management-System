import {
  Briefcase,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  MessageSquareText,
  Settings,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import type { Person, UserRole } from '../types/workos';
import { Avatar } from './Avatar';

export type NavTab =
  | 'overview'
  | 'projects'
  | 'tasks'
  | 'meetings'
  | 'people'
  | 'clients'
  | 'automation'
  | 'settings';

interface SidebarProps {
  orgName: string;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  currentUser: Person;
  allUsers: Person[];
  onSwitchUser: (userId: string) => void;
  pendingActionCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'meetings', label: 'Meetings', icon: MessageSquareText },
  { id: 'people', label: 'People', icon: Users },
  { id: 'clients', label: 'Clients & Docs', icon: Briefcase },
  { id: 'automation', label: 'Automation', icon: Workflow },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  Admin: 'Full org & workflow governance',
  Manager: 'Team projects & approvals',
  Employee: 'Assigned tasks & execution',
  Guest: 'Read-only project visibility',
};

export function Sidebar({
  orgName,
  activeTab,
  onSelectTab,
  currentUser,
  allUsers,
  onSwitchUser,
  pendingActionCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      {/* Brand + Organisation */}
      <div className="px-5 h-14 flex items-center justify-between border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-slate-900 text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
            W
          </div>
          <div className="min-w-0">
            <div className="font-display font-semibold text-sm text-slate-900 tracking-tight truncate">
              WorkOS AI
            </div>
            <div className="text-[11px] text-slate-500 truncate">{orgName}</div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'meetings' && pendingActionCount > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-slate-200' : 'text-amber-700 font-semibold'
                  }`}
                >
                  {pendingActionCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active User / Role Switcher */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2.5 mb-2">
          <Avatar person={currentUser} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 truncate">{currentUser.name}</div>
            <div className="text-[11px] text-slate-500 truncate">
              {currentUser.role} · {currentUser.department}
            </div>
          </div>
        </div>
        <label className="block text-[11px] font-medium text-slate-500 mb-1" htmlFor="role-switcher">
          Preview as workspace member
        </label>
        <select
          id="role-switcher"
          value={currentUser.id}
          onChange={(e) => onSwitchUser(e.target.value)}
          className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
        >
          {allUsers.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name} ({user.role})
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[11px] text-slate-500 leading-tight">
          {ROLE_DESCRIPTIONS[currentUser.role]}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
