import {
  Check,
  Download,
  Plus,
  Search,
  Timer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AcademicTask,
  COURSE_COLORS,
  Course,
  SortMode,
  TASK_TYPE_LABELS,
  TaskType,
} from '../types/planner';
import {
  formatDuration,
  formatRelativeDue,
  getCalendarDayDiff,
} from '../utils/dates';
import { downloadIcsFile, generateIcsContent } from '../utils/ics';
import {
  calculatePriority,
  getPriorityTierStyles,
  sortTasks,
} from '../utils/priority';

interface TasksViewProps {
  courses: Course[];
  tasks: AcademicTask[];
  courseFilter: string;
  onCourseFilterChange: (courseId: string) => void;
  onToggleTask: (id: string) => void;
  onEditTask: (task: AcademicTask) => void;
  onNewTask: (defaultType?: TaskType) => void;
  onStartFocus: (opts: { title: string; taskId?: string; courseCode?: string }) => void;
  onNotify: (msg: string) => void;
}

type TypeFilter = 'all' | 'active' | 'done' | TaskType;

const FILTER_TABS: { id: TypeFilter; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'assignment', label: 'Assignments' },
  { id: 'exam', label: 'Exams' },
  { id: 'project', label: 'Projects' },
  { id: 'reading', label: 'Reading' },
  { id: 'done', label: 'Completed' },
  { id: 'all', label: 'All' },
];

export function TasksView({
  courses,
  tasks,
  courseFilter,
  onCourseFilterChange,
  onToggleTask,
  onEditTask,
  onNewTask,
  onStartFocus,
  onNotify,
}: TasksViewProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('active');
  const [sortMode, setSortMode] = useState<SortMode>('smart');
  const [searchQuery, setSearchQuery] = useState('');

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const courseCodeMap = useMemo(
    () => Object.fromEntries(courses.map((c) => [c.id, c.code])),
    [courses]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (courseFilter !== 'all' && t.courseId !== courseFilter) return false;
      if (typeFilter === 'active' && t.completed) return false;
      if (typeFilter === 'done' && !t.completed) return false;
      if (
        typeFilter !== 'all' &&
        typeFilter !== 'active' &&
        typeFilter !== 'done' &&
        t.type !== typeFilter
      ) {
        return false;
      }
      if (q) {
        const course = courseMap.get(t.courseId);
        const hay = `${t.title} ${t.notes} ${course?.code || ''} ${course?.name || ''} ${TASK_TYPE_LABELS[t.type]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortTasks(list, sortMode, courseCodeMap);
  }, [tasks, courseFilter, typeFilter, searchQuery, sortMode, courseMap, courseCodeMap]);

  const handleExportTask = (task: AcademicTask) => {
    const ics = generateIcsContent([task], [], courses, task.title);
    downloadIcsFile(
      ics,
      `${task.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.ics`
    );
    onNotify(`Exported "${task.title}" to .ics calendar file.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Tasks & Deadlines
          </h1>
          <p className="mt-1 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
            {filteredTasks.length} item{filteredTasks.length !== 1 ? 's' : ''} shown · sorted by{' '}
            {sortMode === 'smart'
              ? 'smart priority score'
              : sortMode === 'due'
                ? 'due date'
                : sortMode === 'weight'
                  ? 'grade weight'
                  : sortMode === 'effort'
                    ? 'estimated effort'
                    : 'course code'}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNewTask(
              typeFilter === 'exam' ||
                typeFilter === 'project' ||
                typeFilter === 'reading' ||
                typeFilter === 'assignment'
                ? typeFilter
                : 'assignment'
            )
          }
          className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
        >
          <Plus className="h-4 w-4" />
          Add task
        </button>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#ECEEF2] p-1 dark:bg-[#161E2E]">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === tab.id
                  ? 'bg-white text-[#111827] shadow-sm dark:bg-[#273244] dark:text-[#F3F4F6]'
                  : 'text-[#5F6B7A] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-full rounded-lg border border-[#E4E7EC] bg-white py-1.5 pl-9 pr-3 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none dark:border-[#243041] dark:bg-[#111827] dark:text-[#F3F4F6]"
            />
          </div>

          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => onCourseFilterChange(e.target.value)}
            className="rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] focus:border-[#254EDB] focus:outline-none dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB]"
          >
            <option value="all">All courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort tasks"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] focus:border-[#254EDB] focus:outline-none dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB]"
          >
            <option value="smart">Sort: Smart priority</option>
            <option value="due">Sort: Due date</option>
            <option value="weight">Sort: Grade weight</option>
            <option value="effort">Sort: Estimated effort</option>
            <option value="course">Sort: Course</option>
          </select>
        </div>
      </div>

      {/* Data table */}
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white dark:border-[#1F2937] dark:bg-[#111827]">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#5F6B7A] dark:border-[#1F2937] dark:bg-[#151D2B] dark:text-[#9CA3AF]">
              <th className="w-11 px-4 py-3">
                <span className="sr-only">Done</span>
              </th>
              <th className="px-3 py-3">Task</th>
              <th className="px-3 py-3">Course</th>
              <th className="px-3 py-3">Due</th>
              <th className="px-3 py-3">Priority</th>
              <th className="px-3 py-3 text-right">Weight</th>
              <th className="px-3 py-3 text-right">Effort</th>
              <th className="w-24 px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC] text-sm dark:divide-[#1F2937]">
            {filteredTasks.map((task) => {
              const course = courseMap.get(task.courseId);
              const palette = course ? COURSE_COLORS[course.color] : COURSE_COLORS.slate;
              const prio = calculatePriority(task);
              const pStyle = getPriorityTierStyles(prio.tier);
              const dayDiff = getCalendarDayDiff(task.dueDate);
              const doneSteps = task.subtasks.filter((s) => s.completed).length;

              return (
                <tr
                  key={task.id}
                  className="group transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#161E2E]"
                >
                  <td className="px-4 py-3 align-middle">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={`Toggle ${task.title}`}
                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                        task.completed
                          ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#166534]'
                          : 'border-[#CBD5E1] text-transparent hover:border-[#254EDB] dark:border-[#475569] dark:hover:border-[#6B8AFD]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="text-left"
                    >
                      <div
                        className={`font-medium ${
                          task.completed
                            ? 'text-[#9CA3AF] line-through'
                            : 'text-[#111827] group-hover:text-[#254EDB] dark:text-[#F3F4F6] dark:group-hover:text-[#93ADFF]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                        <span>{TASK_TYPE_LABELS[task.type]}</span>
                        {task.subtasks.length > 0 && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {doneSteps}/{task.subtasks.length} steps
                            </span>
                          </>
                        )}
                        {task.source === 'ics-import' && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>Imported</span>
                          </>
                        )}
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-3 align-middle text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                    {course ? (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className={`h-2 w-2 rounded-full ${palette.dot}`} aria-hidden="true" />
                        {course.code}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td
                    className={`px-3 py-3 align-middle text-xs whitespace-nowrap ${
                      !task.completed && dayDiff < 0
                        ? 'font-medium text-[#B91C1C] dark:text-[#FCA5A5]'
                        : 'text-[#4B5563] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {formatRelativeDue(task.dueDate, task.dueTime)}
                  </td>
                  <td className="px-3 py-3 align-middle">
                    {task.completed ? (
                      <span className="text-xs text-[#5F6B7A] dark:text-[#6B7280]">Done</span>
                    ) : (
                      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${pStyle.text}`}>
                        <span>{prio.tier}</span>
                        <span className="font-mono tabular-nums opacity-75">{prio.score}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 align-middle text-right font-mono text-xs tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
                    {task.gradeWeight > 0 ? `${task.gradeWeight}%` : '—'}
                  </td>
                  <td className="px-3 py-3 align-middle text-right font-mono text-xs tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
                    {formatDuration(task.estimatedMinutes)}
                  </td>
                  <td className="px-4 py-3 align-middle text-right">
                    <div className="inline-flex items-center gap-1">
                      {!task.completed && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartFocus({
                              title: task.title,
                              taskId: task.id,
                              courseCode: course?.code,
                            })
                          }
                          title="Start focus session"
                          aria-label={`Start focus timer for ${task.title}`}
                          className="rounded-md p-1.5 text-[#5F6B7A] hover:bg-[#EEF2FF] hover:text-[#254EDB] dark:text-[#9CA3AF] dark:hover:bg-[#1E2949] dark:hover:text-[#A5B8FF]"
                        >
                          <Timer className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleExportTask(task)}
                        title="Export to .ics calendar"
                        aria-label={`Export ${task.title} as calendar file`}
                        className="rounded-md p-1.5 text-[#5F6B7A] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937] dark:hover:text-[#F3F4F6]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredTasks.length === 0 && (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
              No matching tasks found
            </p>
            <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
              Try adjusting your filter or add a new assignment or exam.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
