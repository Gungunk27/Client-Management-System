import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { Person, Task, UserRole } from '../types/workos';
import { isTaskDone } from '../lib/format';
import { Avatar } from './Avatar';

interface PeopleViewProps {
  people: Person[];
  tasks: Task[];
  departments: string[];
  canManage: boolean;
  onCreatePerson: (payload: Partial<Person>) => Promise<void>;
}

export function PeopleView({
  people,
  tasks,
  departments,
  canManage,
  onCreatePerson,
}: PeopleViewProps) {
  const [deptFilter, setDeptFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState(departments[0] || 'Engineering');
  const [role, setRole] = useState<UserRole>('Employee');
  const [skillsText, setSkillsText] = useState('TypeScript, PostgreSQL');
  const [submitting, setSubmitting] = useState(false);

  const filtered = people.filter((p) => {
    if (deptFilter !== 'all' && p.department !== deptFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.skills.some((s) => s.name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitting(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => ({ name: s, proficiency: 4 as const }));
      await onCreatePerson({ name, email, title, department, role, skills });
      setName('');
      setEmail('');
      setTitle('');
      setInviteOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people or skills..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-56 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="text-xs bg-white border border-slate-200 rounded-md px-3 py-1.5 text-slate-700"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <button
            onClick={() => setInviteOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Invite Member</span>
          </button>
        )}
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((person) => {
          const activeTasks = tasks.filter(
            (t) => t.assigneeId === person.id && !isTaskDone(t.status),
          );
          const remainingHours = activeTasks.reduce(
            (acc, t) => acc + Math.max(0, t.estimatedHours - t.loggedHours),
            0,
          );
          const loadPct = Math.min(
            100,
            Math.round((remainingHours / person.weeklyCapacityHours) * 100),
          );

          return (
            <div
              key={person.id}
              className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
            >
              <div className="flex items-start gap-3.5">
                <Avatar person={person} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-semibold text-sm text-slate-900 truncate">
                    {person.name}
                  </div>
                  <div className="text-xs text-slate-600 truncate">{person.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {person.department} · {person.role} · {person.availability}
                  </div>
                </div>
              </div>

              {/* Workload Bar */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Active workload ({activeTasks.length} tasks)
                  </span>
                  <span className="font-mono text-slate-800 tabular-nums">
                    {remainingHours}h / {person.weeklyCapacityHours}h ({loadPct}%)
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      loadPct > 85 ? 'bg-amber-600' : 'bg-slate-800'
                    }`}
                    style={{ width: `${loadPct}%` }}
                  />
                </div>
              </div>

              {/* Skill Taxonomy */}
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500">Verified Skills</div>
                <div className="space-y-1">
                  {person.skills.map((skill) => (
                    <div
                      key={skill.name}
                      className="flex items-center justify-between text-xs text-slate-700"
                    >
                      <span>{skill.name}</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {skill.proficiency}/5
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Invite Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Invite Team Member
              </h3>
              <button
                onClick={() => setInviteOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInvite} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jordan Chen"
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@acmecloud.io"
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer"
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                  >
                    <option value="Employee">Employee</option>
                    <option value="Manager">Manager</option>
                    <option value="Admin">Admin</option>
                    <option value="Guest">Guest</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? 'Adding...' : 'Send Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
