import { useCallback, useEffect, useState } from 'react';
import { createInitialSeedState } from '../data/seed';
import { AcademicTask, Course, PlannerState, StudyBlock } from '../types/planner';
import { ParsedIcsEvent } from '../utils/ics';

const STORAGE_KEY = 'termdesk_planner_v2';
const THEME_KEY = 'termdesk_theme_v1';

function loadInitialState(): PlannerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlannerState;
      if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.tasks) && Array.isArray(parsed.studyBlocks)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed if storage is unavailable or corrupted
  }
  return createInitialSeedState();
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function usePlanner() {
  const [state, setState] = useState<PlannerState>(loadInitialState);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Tasks CRUD
  const addTask = useCallback((taskInput: Omit<AcademicTask, 'id' | 'loggedMinutes' | 'completedAt'>) => {
    const next: AcademicTask = {
      ...taskInput,
      id: makeId('t'),
      loggedMinutes: 0,
      completedAt: taskInput.completed ? new Date().toISOString() : undefined,
    };
    setState((prev) => ({ ...prev, tasks: [next, ...prev.tasks] }));
    return next;
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<AcademicTask>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const toggleTaskCompleted = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const completed = !t.completed;
        return {
          ...t,
          completed,
          completedAt: completed ? new Date().toISOString() : undefined,
        };
      }),
    }));
  }, []);

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s)),
        };
      }),
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
      studyBlocks: prev.studyBlocks.map((b) =>
        b.linkedTaskId === id ? { ...b, linkedTaskId: undefined } : b
      ),
    }));
  }, []);

  const logTaskMinutes = useCallback((taskId: string, minutes: number) => {
    if (minutes <= 0) return;
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, loggedMinutes: (t.loggedMinutes || 0) + minutes } : t
      ),
    }));
  }, []);

  // Study Blocks CRUD
  const addStudyBlock = useCallback((input: Omit<StudyBlock, 'id'>) => {
    const next: StudyBlock = { ...input, id: makeId('b') };
    setState((prev) => ({ ...prev, studyBlocks: [...prev.studyBlocks, next] }));
    return next;
  }, []);

  const updateStudyBlock = useCallback((id: string, patch: Partial<StudyBlock>) => {
    setState((prev) => ({
      ...prev,
      studyBlocks: prev.studyBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }, []);

  const toggleStudyBlockCompleted = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      studyBlocks: prev.studyBlocks.map((b) =>
        b.id === id ? { ...b, completed: !b.completed } : b
      ),
    }));
  }, []);

  const deleteStudyBlock = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      studyBlocks: prev.studyBlocks.filter((b) => b.id !== id),
    }));
  }, []);

  // Courses CRUD
  const addCourse = useCallback((input: Omit<Course, 'id'>) => {
    const next: Course = { ...input, id: makeId('c') };
    setState((prev) => ({ ...prev, courses: [...prev.courses, next] }));
    return next;
  }, []);

  const updateCourse = useCallback((id: string, patch: Partial<Course>) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const deleteCourse = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== id),
      tasks: prev.tasks.filter((t) => t.courseId !== id),
      studyBlocks: prev.studyBlocks.filter((b) => b.courseId !== id),
    }));
  }, []);

  const importIcsEvents = useCallback(
    (
      events: ParsedIcsEvent[],
      defaultCourseId: string,
      source: 'ics-import' | 'google-calendar' = 'ics-import'
    ) => {
      setState((prev) => {
        const targetCourseId =
          prev.courses.find((c) => c.id === defaultCourseId)?.id || prev.courses[0]?.id || 'general';
        const existingTaskGIds = new Set(
          prev.tasks.map((t) => t.googleEventId).filter(Boolean) as string[]
        );
        const existingBlockGIds = new Set(
          prev.studyBlocks.map((b) => b.googleEventId).filter(Boolean) as string[]
        );
        const newTasks: AcademicTask[] = [];
        const newBlocks: StudyBlock[] = [];

        for (const evt of events) {
          if (source === 'google-calendar') {
            if (existingTaskGIds.has(evt.uid) || existingBlockGIds.has(evt.uid)) {
              continue;
            }
          }
          if (evt.suggestedType === 'study') {
            const [hh, mm] = evt.startTime.split(':').map(Number);
            newBlocks.push({
              id: makeId('b'),
              title: evt.title,
              courseId: targetCourseId,
              date: evt.date,
              startMinutes: Math.max(7 * 60, Math.min(21 * 60, (hh || 9) * 60 + (mm || 0))),
              durationMinutes: Math.max(30, Math.min(240, evt.durationMinutes)),
              completed: false,
              notes: evt.description || undefined,
              googleEventId: source === 'google-calendar' ? evt.uid : undefined,
              googleSyncedAt: source === 'google-calendar' ? new Date().toISOString() : undefined,
            });
          } else {
            newTasks.push({
              id: makeId('t'),
              title: evt.title,
              courseId: targetCourseId,
              type: evt.suggestedType,
              dueDate: evt.date,
              dueTime: evt.startTime || '23:59',
              estimatedMinutes: evt.suggestedType === 'exam' ? Math.max(90, evt.durationMinutes) : 90,
              gradeWeight: evt.suggestedType === 'exam' ? 15 : 5,
              manualPriority: 'auto',
              completed: false,
              notes: evt.description || '',
              location: evt.location,
              subtasks: [],
              loggedMinutes: 0,
              source,
              googleEventId: source === 'google-calendar' ? evt.uid : undefined,
              googleSyncedAt: source === 'google-calendar' ? new Date().toISOString() : undefined,
            });
          }
        }

        return {
          ...prev,
          tasks: [...newTasks, ...prev.tasks],
          studyBlocks: [...newBlocks, ...prev.studyBlocks],
          lastCalendarSync: new Date().toISOString(),
        };
      });
    },
    []
  );

  const markCalendarExported = useCallback(() => {
    setState((prev) => ({ ...prev, lastCalendarSync: new Date().toISOString() }));
  }, []);

  const updateSemesterSettings = useCallback((patch: { semesterName?: string; dailyGoalMinutes?: number }) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const restoreJsonState = useCallback((nextState: PlannerState) => {
    setState(nextState);
  }, []);

  const resetSampleData = useCallback(() => {
    setState(createInitialSeedState());
  }, []);

  const clearAllData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      tasks: [],
      studyBlocks: [],
      lastCalendarSync: undefined,
    }));
  }, []);

  return {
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
    updateCourse,
    deleteCourse,
    importIcsEvents,
    markCalendarExported,
    updateSemesterSettings,
    restoreJsonState,
    resetSampleData,
    clearAllData,
  };
}
