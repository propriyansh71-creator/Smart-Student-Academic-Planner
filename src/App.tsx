import { User } from 'firebase/auth';
import { Menu, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarSyncView } from './components/CalendarSyncView';
import { ConfirmModal } from './components/ConfirmModal';
import { ExamsView } from './components/ExamsView';
import { FocusSessionTarget, FocusTimer } from './components/FocusTimer';
import { OverviewView } from './components/OverviewView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { StudyBlockModal } from './components/StudyBlockModal';
import { TaskDrawer } from './components/TaskDrawer';
import { TasksView } from './components/TasksView';
import { Toast, ToastMessage } from './components/Toast';
import { usePlanner } from './hooks/usePlanner';
import {
  clearCachedAccessToken,
  initGoogleAuth,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
} from './lib/googleAuth';
import {
  CalendarApiError,
  GoogleCalendarEvent,
  buildStudyBlockEventPayload,
  buildTaskEventPayload,
  createGoogleEvent,
  deleteGoogleEvent,
  fetchUpcomingGoogleEvents,
  updateGoogleEvent,
} from './lib/googleCalendar';
import {
  AcademicTask,
  AppView,
  Course,
  StudyBlock,
  TaskType,
} from './types/planner';
import { getCalendarDayDiff, toDateKey } from './utils/dates';

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  tasks: 'Tasks & Deadlines',
  exams: 'Exams & Prep',
  schedule: 'Study Schedule',
  sync: 'Calendar Sync',
};

export default function App() {
  const {
    state,
    theme,
    toggleTheme,
    addTask,
    updateTask,
    toggleTaskCompleted,
    toggleSubtask,
    deleteTask,
    logTaskMinutes,
    addStudyBlock,
    updateStudyBlock,
    toggleStudyBlockCompleted,
    deleteStudyBlock,
    addCourse,
    deleteCourse,
    importIcsEvents,
    markCalendarExported,
    updateSemesterSettings,
    restoreJsonState,
    resetSampleData,
    clearAllData,
  } = usePlanner();

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Calendar Auth & Live Sync state (token kept strictly in memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [googleAuthNotice, setGoogleAuthNotice] = useState<string | null>(null);
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEvent[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);
  const [googleEventsError, setGoogleEventsError] = useState<string | null>(null);
  const [isPushingGoogle, setIsPushingGoogle] = useState(false);

  // Drawers & Modals
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AcademicTask | null>(null);
  const [defaultTaskType, setDefaultTaskType] = useState<TaskType>('assignment');

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<StudyBlock | null>(null);
  const [blockDefaultDate, setBlockDefaultDate] = useState<string>(toDateKey(new Date()));
  const [blockDefaultStart, setBlockDefaultStart] = useState<number>(10 * 60);
  const [blockLinkedTask, setBlockLinkedTask] = useState<AcademicTask | null>(null);

  const [focusTarget, setFocusTarget] = useState<FocusSessionTarget | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    action: () => void;
  } | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, kind: 'success' | 'info' = 'success') => {
    const id = String(Date.now());
    setToast({ id, text, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  const loadGoogleEvents = useCallback(async (accessToken: string) => {
    setIsLoadingGoogleEvents(true);
    setGoogleEventsError(null);
    try {
      const items = await fetchUpcomingGoogleEvents(accessToken, 3, 60);
      setGoogleEvents(items);
    } catch (err) {
      if (err instanceof CalendarApiError && (err.status === 401 || err.status === 403)) {
        clearCachedAccessToken();
        setGoogleToken(null);
        setGoogleEvents([]);
        setGoogleAuthNotice('Your Google Calendar session expired. Please sign in again.');
        setGoogleEventsError('Authorization expired. Click Reconnect to refresh access.');
      } else {
        setGoogleEventsError(
          err instanceof Error ? err.message : 'Unable to fetch Google Calendar events.'
        );
      }
    } finally {
      setIsLoadingGoogleEvents(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setGoogleUser(signedInUser);
        setGoogleToken(accessToken);
        setGoogleAuthNotice(null);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        setGoogleEvents([]);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsGoogleSigningIn(true);
    setGoogleAuthNotice(null);
    try {
      const { user, accessToken } = await signInWithGoogleCalendar();
      setGoogleUser(user);
      setGoogleToken(accessToken);
      notify(`Connected Google Calendar for ${user.email || 'your account'}.`);
      await loadGoogleEvents(accessToken);
    } catch (err) {
      console.error('Google sign-in error:', err);
      setGoogleAuthNotice(
        'Sign-in was cancelled or blocked. Allow pop-ups and try again to connect Google Calendar.'
      );
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleCalendar();
    setGoogleUser(null);
    setGoogleToken(null);
    setGoogleEvents([]);
    setGoogleEventsError(null);
    setGoogleAuthNotice(null);
    notify('Disconnected Google Calendar.', 'info');
  };

  const handleRefreshGoogleEvents = () => {
    if (!googleToken) return;
    loadGoogleEvents(googleToken);
  };

  // Explicit confirmation wrappers for every mutating Google Calendar operation
  const handleRequestPushUnsynced = () => {
    if (!googleToken) return;
    const unsyncedTasks = state.tasks.filter((t) => !t.completed && !t.googleEventId);
    const unsyncedBlocks = state.studyBlocks.filter((b) => !b.googleEventId);
    const total = unsyncedTasks.length + unsyncedBlocks.length;
    if (total === 0) return;

    setConfirmState({
      title: `Sync ${total} item${total > 1 ? 's' : ''} to Google Calendar?`,
      description: `This will create ${unsyncedTasks.length} deadline/exam event${unsyncedTasks.length !== 1 ? 's' : ''} and ${unsyncedBlocks.length} study block event${unsyncedBlocks.length !== 1 ? 's' : ''} on your primary Google Calendar with reminders.`,
      confirmLabel: 'Sync events',
      action: async () => {
        setConfirmState(null);
        setIsPushingGoogle(true);
        const courseMap = new Map(state.courses.map((c) => [c.id, c]));
        let syncedCount = 0;
        try {
          for (const task of unsyncedTasks) {
            const created = await createGoogleEvent(
              googleToken,
              buildTaskEventPayload(task, courseMap.get(task.courseId))
            );
            updateTask(task.id, {
              googleEventId: created.id,
              googleSyncedAt: new Date().toISOString(),
            });
            syncedCount += 1;
          }
          for (const block of unsyncedBlocks) {
            const created = await createGoogleEvent(
              googleToken,
              buildStudyBlockEventPayload(block, courseMap.get(block.courseId))
            );
            updateStudyBlock(block.id, {
              googleEventId: created.id,
              googleSyncedAt: new Date().toISOString(),
            });
            syncedCount += 1;
          }
          markCalendarExported();
          await loadGoogleEvents(googleToken);
          notify(`Synced ${syncedCount} event${syncedCount !== 1 ? 's' : ''} to Google Calendar.`);
        } catch (err) {
          if (err instanceof CalendarApiError && (err.status === 401 || err.status === 403)) {
            clearCachedAccessToken();
            setGoogleToken(null);
            setGoogleAuthNotice('Your Google Calendar session expired. Please reconnect and try again.');
          }
          notify(
            err instanceof Error ? err.message : 'Failed to sync some events to Google Calendar.',
            'info'
          );
        } finally {
          setIsPushingGoogle(false);
        }
      },
    });
  };

  const handleRequestSyncTaskToGoogle = (task: AcademicTask) => {
    if (!googleToken) return;
    const isUpdate = Boolean(task.googleEventId);
    const course = state.courses.find((c) => c.id === task.courseId);

    setConfirmState({
      title: isUpdate
        ? 'Update event in Google Calendar?'
        : 'Add event to Google Calendar?',
      description: isUpdate
        ? `Update "${task.title}" on your primary Google Calendar with its latest due date, notes, and grade weight?`
        : `Create a new event for "${task.title}" (${task.dueDate}) on your primary Google Calendar with an automatic reminder?`,
      confirmLabel: isUpdate ? 'Update event' : 'Add to calendar',
      action: async () => {
        setConfirmState(null);
        try {
          const payload = buildTaskEventPayload(task, course);
          const saved = isUpdate && task.googleEventId
            ? await updateGoogleEvent(googleToken, task.googleEventId, payload)
            : await createGoogleEvent(googleToken, payload);
          updateTask(task.id, {
            googleEventId: saved.id,
            googleSyncedAt: new Date().toISOString(),
          });
          setEditingTask((prev) =>
            prev && prev.id === task.id
              ? { ...prev, googleEventId: saved.id, googleSyncedAt: new Date().toISOString() }
              : prev
          );
          markCalendarExported();
          await loadGoogleEvents(googleToken);
          notify(
            isUpdate
              ? `Updated "${task.title}" in Google Calendar.`
              : `Added "${task.title}" to Google Calendar.`
          );
        } catch (err) {
          if (err instanceof CalendarApiError && (err.status === 401 || err.status === 403)) {
            clearCachedAccessToken();
            setGoogleToken(null);
            setGoogleAuthNotice('Your Google Calendar session expired. Please reconnect.');
          }
          notify(err instanceof Error ? err.message : 'Google Calendar sync failed.', 'info');
        }
      },
    });
  };

  const handleRequestRemoveTaskFromGoogle = (task: AcademicTask) => {
    if (!googleToken || !task.googleEventId) return;
    setConfirmState({
      title: 'Remove event from Google Calendar?',
      description: `Delete the synced event for "${task.title}" from your Google Calendar? Your task stays saved inside Termdesk.`,
      confirmLabel: 'Remove from calendar',
      destructive: true,
      action: async () => {
        setConfirmState(null);
        try {
          await deleteGoogleEvent(googleToken, task.googleEventId!);
          updateTask(task.id, { googleEventId: undefined, googleSyncedAt: undefined });
          setEditingTask((prev) =>
            prev && prev.id === task.id
              ? { ...prev, googleEventId: undefined, googleSyncedAt: undefined }
              : prev
          );
          await loadGoogleEvents(googleToken);
          notify(`Removed "${task.title}" from Google Calendar.`, 'info');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Could not delete event from Google Calendar.', 'info');
        }
      },
    });
  };

  const handleRequestDeleteGoogleEvent = (event: GoogleCalendarEvent) => {
    if (!googleToken) return;
    setConfirmState({
      title: 'Delete Google Calendar event?',
      description: `Permanently delete "${event.summary || 'Untitled event'}" from your Google Calendar? This action cannot be undone.`,
      confirmLabel: 'Delete event',
      destructive: true,
      action: async () => {
        setConfirmState(null);
        try {
          await deleteGoogleEvent(googleToken, event.id);
          await loadGoogleEvents(googleToken);
          notify(`Deleted "${event.summary || 'event'}" from Google Calendar.`, 'info');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Failed to delete Google Calendar event.', 'info');
        }
      },
    });
  };

  const coursePendingCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of state.tasks) {
      if (!t.completed) {
        counts[t.courseId] = (counts[t.courseId] || 0) + 1;
      }
    }
    return counts;
  }, [state.tasks]);

  const pendingTaskCount = useMemo(
    () => state.tasks.filter((t) => !t.completed).length,
    [state.tasks]
  );
  const completedTaskCount = useMemo(
    () => state.tasks.filter((t) => t.completed).length,
    [state.tasks]
  );
  const upcomingExamCount = useMemo(
    () =>
      state.tasks.filter(
        (t) => t.type === 'exam' && !t.completed && getCalendarDayDiff(t.dueDate) >= 0
      ).length,
    [state.tasks]
  );

  // Handlers
  const openNewTask = (type: TaskType = 'assignment') => {
    setEditingTask(null);
    setDefaultTaskType(type);
    setTaskDrawerOpen(true);
  };

  const openEditTask = (task: AcademicTask) => {
    setEditingTask(task);
    setDefaultTaskType(task.type);
    setTaskDrawerOpen(true);
  };

  const handleSaveTask = (
    data: Omit<AcademicTask, 'id' | 'loggedMinutes' | 'completedAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      updateTask(existingId, data);
      notify(`Updated "${data.title}".`);
    } else {
      addTask(data);
      notify(`Added "${data.title}".`);
    }
  };

  const requestDeleteTask = (task: AcademicTask) => {
    setConfirmState({
      title: 'Delete task?',
      description: `Remove "${task.title}" permanently from your academic planner? Linked study blocks will stay on your schedule.`,
      confirmLabel: 'Delete task',
      destructive: true,
      action: () => {
        deleteTask(task.id);
        setTaskDrawerOpen(false);
        setEditingTask(null);
        setConfirmState(null);
        notify(`Deleted "${task.title}".`, 'info');
      },
    });
  };

  const requestDeleteCourse = (course: Course) => {
    const taskCount = state.tasks.filter((t) => t.courseId === course.id).length;
    setConfirmState({
      title: `Remove ${course.code}?`,
      description: `This will also remove ${taskCount} linked task${taskCount !== 1 ? 's' : ''} and any study blocks for ${course.name}.`,
      confirmLabel: 'Remove course',
      destructive: true,
      action: () => {
        deleteCourse(course.id);
        if (courseFilter === course.id) setCourseFilter('all');
        setConfirmState(null);
        notify(`Removed ${course.code}.`, 'info');
      },
    });
  };

  const openNewStudyBlock = (date: string, startMinutes = 10 * 60, linked?: AcademicTask) => {
    setEditingBlock(null);
    setBlockDefaultDate(date);
    setBlockDefaultStart(startMinutes);
    setBlockLinkedTask(linked || null);
    setBlockModalOpen(true);
  };

  const openEditStudyBlock = (block: StudyBlock) => {
    setEditingBlock(block);
    setBlockLinkedTask(null);
    setBlockModalOpen(true);
  };

  const handleSaveStudyBlock = (data: Omit<StudyBlock, 'id'>, existingId?: string) => {
    if (existingId) {
      updateStudyBlock(existingId, data);
      notify('Study block updated.');
    } else {
      addStudyBlock(data);
      notify('Added study block to schedule.');
    }
  };

  const handleLogFocusMinutes = useCallback(
    (taskId: string | undefined, minutes: number) => {
      if (taskId) {
        logTaskMinutes(taskId, minutes);
        notify(`Logged ${minutes} focus minutes to task.`);
      } else {
        notify(`Completed ${minutes}-minute study session.`);
      }
    },
    [logTaskMinutes, notify]
  );

  const isGoogleConnected = Boolean(googleUser && googleToken);

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#111827] dark:bg-[#0B0F17] dark:text-[#F3F4F6]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        courses={state.courses}
        selectedCourseFilter={courseFilter}
        onSelectCourseFilter={setCourseFilter}
        coursePendingCounts={coursePendingCounts}
        examCount={upcomingExamCount}
        pendingTaskCount={pendingTaskCount}
        completedTaskCount={completedTaskCount}
        semesterName={state.semesterName}
        theme={theme}
        onToggleTheme={toggleTheme}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E4E7EC] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-[#1F2937] dark:bg-[#0F1520]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#4B5563] hover:bg-[#F3F4F6] lg:hidden dark:text-[#9CA3AF] dark:hover:bg-[#192231]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate font-display text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {VIEW_TITLES[activeView]}
            </span>
          </div>

          <button
            type="button"
            onClick={() => openNewTask(activeView === 'exams' ? 'exam' : 'assignment')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#254EDB] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{activeView === 'exams' ? 'Add exam' : 'Add task'}</span>
          </button>
        </header>

        {/* Main content viewport */}
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeView === 'overview' && (
            <OverviewView
              courses={state.courses}
              tasks={state.tasks}
              studyBlocks={state.studyBlocks}
              dailyGoalMinutes={state.dailyGoalMinutes}
              onNavigate={setActiveView}
              onToggleTask={toggleTaskCompleted}
              onEditTask={openEditTask}
              onNewTask={() => openNewTask('assignment')}
              onToggleStudyBlock={toggleStudyBlockCompleted}
              onEditStudyBlock={openEditStudyBlock}
              onNewStudyBlock={(date) => openNewStudyBlock(date, 10 * 60)}
              onStartFocus={(opts) => setFocusTarget(opts)}
            />
          )}

          {activeView === 'tasks' && (
            <TasksView
              courses={state.courses}
              tasks={state.tasks}
              courseFilter={courseFilter}
              onCourseFilterChange={setCourseFilter}
              onToggleTask={toggleTaskCompleted}
              onEditTask={openEditTask}
              onNewTask={(type) => openNewTask(type || 'assignment')}
              onStartFocus={(opts) => setFocusTarget(opts)}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {activeView === 'exams' && (
            <ExamsView
              courses={state.courses}
              tasks={state.tasks}
              studyBlocks={state.studyBlocks}
              onToggleSubtask={toggleSubtask}
              onEditTask={openEditTask}
              onNewExam={() => openNewTask('exam')}
              onScheduleStudyForExam={(exam) => openNewStudyBlock(toDateKey(new Date()), 14 * 60, exam)}
              onStartFocus={(opts) => setFocusTarget(opts)}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {activeView === 'schedule' && (
            <ScheduleView
              courses={state.courses}
              tasks={state.tasks}
              studyBlocks={state.studyBlocks}
              googleEvents={googleEvents}
              onNewStudyBlock={(date, start) => openNewStudyBlock(date, start)}
              onEditStudyBlock={openEditStudyBlock}
              onToggleStudyBlock={toggleStudyBlockCompleted}
              onEditTask={openEditTask}
              onStartFocus={(opts) => setFocusTarget(opts)}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {activeView === 'sync' && (
            <CalendarSyncView
              state={state}
              googleUser={googleUser}
              isGoogleConnected={isGoogleConnected}
              isGoogleSigningIn={isGoogleSigningIn}
              googleAuthNotice={googleAuthNotice}
              googleEvents={googleEvents}
              isLoadingGoogleEvents={isLoadingGoogleEvents}
              googleEventsError={googleEventsError}
              isPushingGoogle={isPushingGoogle}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleSignOut={handleGoogleSignOut}
              onRefreshGoogleEvents={handleRefreshGoogleEvents}
              onRequestPushUnsynced={handleRequestPushUnsynced}
              onRequestDeleteGoogleEvent={handleRequestDeleteGoogleEvent}
              onAddCourse={addCourse}
              onDeleteCourse={requestDeleteCourse}
              onImportIcsEvents={importIcsEvents}
              onMarkExported={markCalendarExported}
              onUpdateSettings={updateSemesterSettings}
              onRestoreJson={restoreJsonState}
              onRequestResetSample={() =>
                setConfirmState({
                  title: 'Reset to sample semester?',
                  description: 'This replaces your current courses, tasks, and study blocks with the default demo semester data.',
                  confirmLabel: 'Reset data',
                  action: () => {
                    resetSampleData();
                    setCourseFilter('all');
                    setConfirmState(null);
                    notify('Restored sample semester data.', 'info');
                  },
                })
              }
              onRequestClearAll={() =>
                setConfirmState({
                  title: 'Clear all tasks and study blocks?',
                  description: 'Your courses will stay intact, but every task, exam, and scheduled study block will be removed.',
                  confirmLabel: 'Clear all',
                  destructive: true,
                  action: () => {
                    clearAllData();
                    setConfirmState(null);
                    notify('Cleared all tasks and study blocks.', 'info');
                  },
                })
              }
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Overlays */}
      <TaskDrawer
        open={taskDrawerOpen}
        editingTask={editingTask}
        defaultType={defaultTaskType}
        defaultCourseId={courseFilter !== 'all' ? courseFilter : undefined}
        courses={state.courses}
        isGoogleConnected={isGoogleConnected}
        onClose={() => setTaskDrawerOpen(false)}
        onSave={handleSaveTask}
        onRequestDelete={requestDeleteTask}
        onScheduleStudy={(task) => openNewStudyBlock(toDateKey(new Date()), 14 * 60, task)}
        onStartFocus={(task) =>
          setFocusTarget({
            title: task.title,
            taskId: task.id,
            courseCode: state.courses.find((c) => c.id === task.courseId)?.code,
          })
        }
        onRequestSyncTaskToGoogle={handleRequestSyncTaskToGoogle}
        onRequestRemoveTaskFromGoogle={handleRequestRemoveTaskFromGoogle}
        onOpenCalendarSync={() => setActiveView('sync')}
        onNotify={(msg) => notify(msg)}
      />

      <StudyBlockModal
        open={blockModalOpen}
        editingBlock={editingBlock}
        defaultDate={blockDefaultDate}
        defaultStartMinutes={blockDefaultStart}
        linkedTask={blockLinkedTask}
        courses={state.courses}
        tasks={state.tasks}
        onClose={() => setBlockModalOpen(false)}
        onSave={handleSaveStudyBlock}
        onDelete={(id) => {
          deleteStudyBlock(id);
          notify('Removed study block.', 'info');
        }}
      />

      <FocusTimer
        target={focusTarget}
        onClose={() => setFocusTarget(null)}
        onLogMinutes={handleLogFocusMinutes}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        onConfirm={() => confirmState?.action()}
        onCancel={() => setConfirmState(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
