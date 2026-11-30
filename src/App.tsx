import { useCallback, useEffect, useState } from 'react';
import { api } from './lib/api';
import type {
  Client,
  Organisation,
  Person,
  Project,
  Task,
  Workflow,
  WorkspaceState,
} from './types/workos';
import { Sidebar, type NavTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { ProjectsView } from './components/ProjectsView';
import { TasksView } from './components/TasksView';
import { MeetingsView } from './components/MeetingsView';
import { PeopleView } from './components/PeopleView';
import { ClientsKnowledgeView } from './components/ClientsKnowledgeView';
import { AutomationView } from './components/AutomationView';
import { SettingsView } from './components/SettingsView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { NewTaskModal } from './components/NewTaskModal';
import { CommandBarModal } from './components/CommandBarModal';
import { AIAssistantPanel } from './components/AIAssistantPanel';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [currentUserId, setCurrentUserId] = useState<string>('usr-maya');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [commandBarOpen, setCommandBarOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getWorkspace();
      setWorkspace(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandBarOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const withErrorCatch = async (fn: () => Promise<void>) => {
    setBannerError(null);
    try {
      await fn();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <h1 className="font-display text-base font-semibold text-slate-900">
            Workspace Unavailable
          </h1>
          <p className="text-sm text-red-700">{error || 'Failed to initialize WorkOS AI.'}</p>
          <button
            onClick={loadWorkspace}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const currentUser =
    workspace.people.find((p) => p.id === currentUserId) || workspace.people[0];
  const canEditTasks = currentUser.role !== 'Guest';
  const canManageProjects = currentUser.role === 'Admin' || currentUser.role === 'Manager';
  const canApprove = currentUser.role === 'Admin' || currentUser.role === 'Manager';

  const pendingActionCount = workspace.meetings.reduce(
    (sum, m) => sum + m.actionItems.filter((a) => a.status === 'pending').length,
    0,
  );

  const selectedTask = selectedTaskId
    ? workspace.tasks.find((t) => t.id === selectedTaskId) || null
    : null;

  const handleCreateProject = async (payload: Partial<Project> & { templateId?: string }) => {
    await withErrorCatch(async () => {
      const { project, createdTasks } = await api.createProject(payload);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              projects: [project, ...prev.projects],
              tasks: [...createdTasks, ...prev.tasks],
            }
          : prev,
      );
    });
  };

  const handleUpdateProject = async (id: string, payload: Partial<Project>) => {
    await withErrorCatch(async () => {
      const updated = await api.updateProject(id, payload);
      setWorkspace((prev) =>
        prev
          ? { ...prev, projects: prev.projects.map((p) => (p.id === id ? updated : p)) }
          : prev,
      );
    });
  };

  const handleCreateTask = async (payload: Partial<Task>) => {
    await withErrorCatch(async () => {
      const created = await api.createTask(payload);
      setWorkspace((prev) => (prev ? { ...prev, tasks: [created, ...prev.tasks] } : prev));
    });
  };

  const handleUpdateTask = async (id: string, payload: Partial<Task>) => {
    await withErrorCatch(async () => {
      const updated = await api.updateTask(id, payload);
      setWorkspace((prev) =>
        prev ? { ...prev, tasks: prev.tasks.map((t) => (t.id === id ? updated : t)) } : prev,
      );
    });
  };

  const handleDeleteTask = async (id: string) => {
    await withErrorCatch(async () => {
      await api.deleteTask(id);
      setWorkspace((prev) =>
        prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) } : prev,
      );
    });
  };

  const handleAddComment = async (taskId: string, body: string) => {
    await withErrorCatch(async () => {
      const updated = await api.addTaskComment(taskId, body, currentUser.id);
      setWorkspace((prev) =>
        prev ? { ...prev, tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)) } : prev,
      );
    });
  };

  const handleCreatePerson = async (payload: Partial<Person>) => {
    await withErrorCatch(async () => {
      const created = await api.createPerson(payload);
      setWorkspace((prev) => (prev ? { ...prev, people: [...prev.people, created] } : prev));
    });
  };

  const handleCreateClient = async (payload: Partial<Client>) => {
    await withErrorCatch(async () => {
      const created = await api.createClient(payload);
      setWorkspace((prev) => (prev ? { ...prev, clients: [created, ...prev.clients] } : prev));
    });
  };

  const handleAddClientNote = async (clientId: string, body: string) => {
    await withErrorCatch(async () => {
      const updated = await api.addClientNote(clientId, body, currentUser.id);
      setWorkspace((prev) =>
        prev
          ? { ...prev, clients: prev.clients.map((c) => (c.id === clientId ? updated : c)) }
          : prev,
      );
    });
  };

  const handleExtractMeeting = async (payload: {
    title: string;
    transcript: string;
    projectId?: string;
    clientId?: string;
  }) => {
    const created = await api.extractMeeting(payload);
    setWorkspace((prev) => (prev ? { ...prev, meetings: [created, ...prev.meetings] } : prev));
    return created;
  };

  const handleApproveActionItem = async (
    meetingId: string,
    itemId: string,
    action: 'approve' | 'dismiss',
    overrides?: { assigneeId?: string; priority?: Task['priority'] },
  ) => {
    await withErrorCatch(async () => {
      const { meeting, createdTask } = await api.approveActionItem(meetingId, itemId, {
        action,
        assigneeId: overrides?.assigneeId,
        priority: overrides?.priority,
      });
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          meetings: prev.meetings.map((m) => (m.id === meetingId ? meeting : m)),
          tasks: createdTask ? [createdTask, ...prev.tasks] : prev.tasks,
        };
      });
    });
  };

  const handleCreateDoc = async (payload: {
    title: string;
    category: string;
    content: string;
    clientId?: string;
  }) => {
    await withErrorCatch(async () => {
      const created = await api.createKnowledgeDoc({ ...payload, authorId: currentUser.id });
      setWorkspace((prev) => (prev ? { ...prev, knowledge: [created, ...prev.knowledge] } : prev));
    });
  };

  const handleToggleWorkflow = async (id: string) => {
    await withErrorCatch(async () => {
      const updated = await api.toggleWorkflow(id);
      setWorkspace((prev) =>
        prev
          ? { ...prev, workflows: prev.workflows.map((w) => (w.id === id ? updated : w)) }
          : prev,
      );
    });
  };

  const handleRunWorkflow = async (id: string) => {
    await withErrorCatch(async () => {
      const updated = await api.runWorkflow(id);
      setWorkspace((prev) =>
        prev
          ? { ...prev, workflows: prev.workflows.map((w) => (w.id === id ? updated : w)) }
          : prev,
      );
    });
  };

  const handleCreateWorkflow = async (payload: Partial<Workflow>) => {
    await withErrorCatch(async () => {
      const created = await api.createWorkflow(payload);
      setWorkspace((prev) => (prev ? { ...prev, workflows: [created, ...prev.workflows] } : prev));
    });
  };

  const handleToggleIntegration = async (id: string) => {
    await withErrorCatch(async () => {
      const updated = await api.toggleIntegration(id);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              integrations: prev.integrations.map((i) => (i.id === id ? updated : i)),
            }
          : prev,
      );
    });
  };

  const handleUpdateOrganisation = async (payload: Partial<Organisation>) => {
    await withErrorCatch(async () => {
      const updated = await api.updateOrganisation(payload);
      setWorkspace((prev) => (prev ? { ...prev, organisation: updated } : prev));
    });
  };

  const handleResetWorkspace = async () => {
    await withErrorCatch(async () => {
      const reset = await api.resetWorkspace();
      setWorkspace(reset);
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      <Sidebar
        orgName={workspace.organisation.name}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentUser={currentUser}
        allUsers={workspace.people}
        onSwitchUser={setCurrentUserId}
        pendingActionCount={pendingActionCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          orgName={workspace.organisation.name}
          activeTab={activeTab}
          tasks={workspace.tasks}
          projects={workspace.projects}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenCommandBar={() => setCommandBarOpen(true)}
          onOpenAssistant={() => setAssistantOpen(true)}
          onOpenNewTask={() => setNewTaskOpen(true)}
          onSelectTask={(t) => setSelectedTaskId(t.id)}
          canCreate={canEditTasks}
        />

        {bannerError && (
          <div className="mx-6 mt-4 px-4 py-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center justify-between">
            <span>{bannerError}</span>
            <button onClick={() => setBannerError(null)} className="font-medium underline ml-4">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              workspace={workspace}
              currentUser={currentUser}
              onNavigate={setActiveTab}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onApproveActionItem={(mId, itemId, action) =>
                handleApproveActionItem(mId, itemId, action)
              }
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              projects={workspace.projects}
              tasks={workspace.tasks}
              people={workspace.people}
              clients={workspace.clients}
              templates={workspace.templates}
              departments={workspace.organisation.departments}
              canEdit={canManageProjects}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={workspace.tasks}
              projects={workspace.projects}
              people={workspace.people}
              canEdit={canEditTasks}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onUpdateTask={handleUpdateTask}
              onOpenNewTask={() => setNewTaskOpen(true)}
            />
          )}

          {activeTab === 'meetings' && (
            <MeetingsView
              meetings={workspace.meetings}
              projects={workspace.projects}
              people={workspace.people}
              canApprove={canApprove}
              onExtractMeeting={handleExtractMeeting}
              onApproveActionItem={handleApproveActionItem}
            />
          )}

          {activeTab === 'people' && (
            <PeopleView
              people={workspace.people}
              tasks={workspace.tasks}
              departments={workspace.organisation.departments}
              canManage={canManageProjects}
              onCreatePerson={handleCreatePerson}
            />
          )}

          {activeTab === 'clients' && (
            <ClientsKnowledgeView
              clients={workspace.clients}
              projects={workspace.projects}
              tasks={workspace.tasks}
              meetings={workspace.meetings}
              knowledge={workspace.knowledge}
              people={workspace.people}
              templates={workspace.templates}
              canEdit={canEditTasks}
              canManage={canManageProjects}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onCreateClient={handleCreateClient}
              onAddClientNote={handleAddClientNote}
              onCreateDoc={handleCreateDoc}
              onCreateProject={handleCreateProject}
              onExtractMeeting={handleExtractMeeting}
            />
          )}

          {activeTab === 'automation' && (
            <AutomationView
              workflows={workspace.workflows}
              integrations={workspace.integrations}
              canManage={canManageProjects}
              onToggleWorkflow={handleToggleWorkflow}
              onRunWorkflow={handleRunWorkflow}
              onCreateWorkflow={handleCreateWorkflow}
              onToggleIntegration={handleToggleIntegration}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              organisation={workspace.organisation}
              currentUser={currentUser}
              onUpdateOrganisation={handleUpdateOrganisation}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>
      </div>

      {selectedTask && (
        <TaskDetailDrawer
          task={selectedTask}
          projects={workspace.projects}
          people={workspace.people}
          allTasks={workspace.tasks}
          currentUser={currentUser}
          canEdit={canEditTasks}
          onClose={() => setSelectedTaskId(null)}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onAddComment={handleAddComment}
        />
      )}

      {newTaskOpen && (
        <NewTaskModal
          projects={workspace.projects}
          people={workspace.people}
          onClose={() => setNewTaskOpen(false)}
          onCreateTask={handleCreateTask}
        />
      )}

      {commandBarOpen && (
        <CommandBarModal
          workspace={workspace}
          onClose={() => setCommandBarOpen(false)}
          onNavigate={setActiveTab}
          onSelectTask={(t) => setSelectedTaskId(t.id)}
          onCreateTaskDraft={async (draft) => {
            await handleCreateTask({
              title: draft.title || 'New AI-drafted task',
              projectId: draft.projectId || workspace.projects[0]?.id,
              assigneeId: draft.assigneeId || currentUser.id,
              priority: draft.priority || 'medium',
              source: 'ai',
            });
            setActiveTab('tasks');
          }}
        />
      )}

      {assistantOpen && (
        <AIAssistantPanel
          orgName={workspace.organisation.name}
          onClose={() => setAssistantOpen(false)}
        />
      )}
    </div>
  );
}
