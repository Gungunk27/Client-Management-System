import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Organisation, Person, UserRole } from '../types/workos';

interface SettingsViewProps {
  organisation: Organisation;
  currentUser: Person;
  onUpdateOrganisation: (payload: Partial<Organisation>) => Promise<void>;
  onResetWorkspace: () => Promise<void>;
}

const RBAC_MATRIX: Array<{
  capability: string;
  Admin: string;
  Manager: string;
  Employee: string;
  Guest: string;
}> = [
  {
    capability: 'Organisation & Billing Governance',
    Admin: 'Full',
    Manager: 'Read',
    Employee: 'None',
    Guest: 'None',
  },
  {
    capability: 'Create / Edit Projects & Health',
    Admin: 'Full',
    Manager: 'Full',
    Employee: 'Read',
    Guest: 'Read',
  },
  {
    capability: 'Task Creation, Status & Time Logging',
    Admin: 'Full',
    Manager: 'Full',
    Employee: 'Assigned',
    Guest: 'Read',
  },
  {
    capability: 'Approve AI Meeting Action Items',
    Admin: 'Full',
    Manager: 'Full',
    Employee: 'Propose',
    Guest: 'None',
  },
  {
    capability: 'Automation Rules & Integrations',
    Admin: 'Full',
    Manager: 'Toggle',
    Employee: 'Read',
    Guest: 'None',
  },
];

export function SettingsView({
  organisation,
  currentUser,
  onUpdateOrganisation,
  onResetWorkspace,
}: SettingsViewProps) {
  const [orgName, setOrgName] = useState(organisation.name);
  const [industry, setIndustry] = useState(organisation.industry);
  const [newDept, setNewDept] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const isAdmin = currentUser.role === 'Admin';
  const roles: UserRole[] = ['Admin', 'Manager', 'Employee', 'Guest'];

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await onUpdateOrganisation({ name: orgName, industry });
      setSavedMsg('Organisation settings updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDepartment = async () => {
    if (!isAdmin || !newDept.trim()) return;
    if (organisation.departments.includes(newDept.trim())) return;
    await onUpdateOrganisation({
      departments: [...organisation.departments, newDept.trim()],
    });
    setNewDept('');
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetWorkspace();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900">
          Organisation & Governance
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage tenant profile, departments, role-based access control, and demo seed state.
        </p>
      </div>

      {/* Organisation Profile */}
      <form
        onSubmit={handleSaveOrg}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Workspace Profile
          </h3>
          <span className="font-mono text-xs text-slate-500">
            Tenant ID: {organisation.id}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Organisation Name
            </label>
            <input
              disabled={!isAdmin}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
            <input
              disabled={!isAdmin}
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 disabled:bg-slate-50"
            />
          </div>
        </div>

        {isAdmin ? (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-700">{savedMsg}</span>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Switch to an Admin profile in the sidebar to modify organisation settings.
          </p>
        )}
      </form>

      {/* Departments */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h3 className="font-display text-sm font-semibold text-slate-900">Departments</h3>
        <div className="flex flex-wrap gap-2 text-xs text-slate-700">
          {organisation.departments.map((dept) => (
            <span
              key={dept}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-medium"
            >
              {dept}
            </span>
          ))}
        </div>
        {isAdmin && (
          <div className="flex gap-2 max-w-sm pt-1">
            <input
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              placeholder="Add department..."
              className="flex-1 text-xs border border-slate-200 rounded-md px-3 py-2"
            />
            <button
              type="button"
              onClick={handleAddDepartment}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
            >
              Add
            </button>
          </div>
        )}
      </section>

      {/* RBAC Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Role-Based Access Matrix
          </h3>
          <span className="text-xs text-slate-500">
            Current role: <strong className="text-slate-900">{currentUser.role}</strong>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                <th className="py-2.5 px-6">Capability</th>
                {roles.map((r) => (
                  <th
                    key={r}
                    className={`py-2.5 px-4 ${
                      currentUser.role === r ? 'text-blue-700 font-semibold' : ''
                    }`}
                  >
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RBAC_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="py-3 px-6 font-medium text-slate-800">{row.capability}</td>
                  {roles.map((r) => (
                    <td
                      key={r}
                      className={`py-3 px-4 font-mono ${
                        currentUser.role === r ? 'text-slate-900 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {row[r]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Reset Demo Data */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Restore Sample Workspace Data
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Reset projects, tasks, meetings, and workflows back to the initial Acme Cloud Labs seed state.
          </p>
        </div>
        <button
          disabled={resetting}
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{resetting ? 'Resetting...' : 'Reset Workspace'}</span>
        </button>
      </section>
    </div>
  );
}
