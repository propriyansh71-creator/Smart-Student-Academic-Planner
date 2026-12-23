import {
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  Plus,
  Timer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AcademicTask,
  AppView,
  COURSE_COLORS,
  Course,
  SortMode,
  StudyBlock,
  TASK_TYPE_LABELS,
} from '../types/planner';
import {
  formatCountdown,
  formatDuration,
  formatFullDate,
  formatMinutesAsClock,
  formatRelativeDue,
  getCalendarDayDiff,
  toDateKey,
} from '../utils/dates';
import {
  calculatePriority,
  getPriorityTierStyles,
  sortTasks,
} from '../utils/priority';

interface OverviewViewProps {
  courses: Course[];
  tasks: AcademicTask[];
  studyBlocks: StudyBlock[];
  dailyGoalMinutes: number;
  onNavigate: (view: AppView) => void;
  onToggleTask: (id: string) => void;
  onEditTask: (task: AcademicTask) => void;
  onNewTask: () => void;
  onToggleStudyBlock: (id: string) => void;
  onEditStudyBlock: (block: StudyBlock) => void;
  onNewStudyBlock: (date: string) => void;
  onStartFocus: (opts: { title: string; taskId?: string; courseCode?: string }) => void;
}

const DESK_IMAGE_URL = '/src/assets/images/academic_desk_calm_1797998460057.jpg';

export function OverviewView({
  courses,
  tasks,
  studyBlocks,
  dailyGoalMinutes,
  onNavigate,
  onToggleTask,
  onEditTask,
  onNewTask,
  onToggleStudyBlock,
  onEditStudyBlock,
  onNewStudyBlock,
  onStartFocus,
}: OverviewViewProps) {
  const [sortMode, setSortMode] = useState<SortMode>('smart');
  const [imgFailed, setImgFailed] = useState(false);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const courseCodeMap = useMemo(
    () => Object.fromEntries(courses.map((c) => [c.id, c.code])),
    [courses]
  );

  const todayKey = toDateKey(new Date());
  const todayLabel = formatFullDate(new Date());

  const activeTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const completedCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const dueSoonCount = useMemo(
    () => activeTasks.filter((t) => getCalendarDayDiff(t.dueDate) <= 7).length,
    [activeTasks]
  );
  const overdueCount = useMemo(
    () => activeTasks.filter((t) => getCalendarDayDiff(t.dueDate) < 0).length,
    [activeTasks]
  );

  const upcomingExams = useMemo(
    () =>
      activeTasks
        .filter((t) => t.type === 'exam' && getCalendarDayDiff(t.dueDate) >= 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [activeTasks]
  );

  const todayBlocks = useMemo(
    () =>
      studyBlocks
        .filter((b) => b.date === todayKey)
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [studyBlocks, todayKey]
  );

  const todayPlannedMinutes = useMemo(
    () => todayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0),
    [todayBlocks]
  );
  const todayDoneMinutes = useMemo(
    () => todayBlocks.filter((b) => b.completed).reduce((acc, b) => acc + b.durationMinutes, 0),
    [todayBlocks]
  );

  const prioritizedQueue = useMemo(
    () => sortTasks(activeTasks, sortMode, courseCodeMap).slice(0, 6),
    [activeTasks, sortMode, courseCodeMap]
  );

  const nextExam = upcomingExams[0];
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Calm editorial banner */}
      <section className="relative overflow-hidden rounded-xl border border-[#E4E7EC] bg-[#EEF2F6] dark:border-[#1F2937] dark:bg-[#121926]">
        {!imgFailed && (
          <img
            src={DESK_IMAGE_URL}
            alt="Quiet daylight study desk with open notebook and textbook"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-40 dark:opacity-20"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/35 dark:from-[#0F1520]/95 dark:via-[#0F1520]/85 dark:to-[#0F1520]/45"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-6 p-6 md:flex-row md:items-end md:justify-between md:p-8">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">
              {todayLabel}
            </p>
            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-balance text-[#111827] md:text-3xl dark:text-[#F3F4F6]">
              {overdueCount > 0
                ? `${overdueCount} overdue item${overdueCount > 1 ? 's' : ''} and ${dueSoonCount} deadlines this week.`
                : dueSoonCount > 0
                  ? `${dueSoonCount} deadlines ahead this week, sorted by urgency.`
                  : 'All caught up for the week ahead.'}
            </h1>
            <p className="mt-2 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
              Tasks are ranked automatically by due date, grade weight, and remaining effort.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('sync')}
              className="whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white/90 px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-white dark:border-[#2A3441] dark:bg-[#161E2E]/90 dark:text-[#F3F4F6] dark:hover:bg-[#1F2937]"
            >
              Sync calendar
            </button>
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
            >
              <Plus className="h-4 w-4" />
              Add task
            </button>
          </div>
        </div>
      </section>

      {/* 4-column unboxed hairline KPI strip */}
      <section
        aria-label="Academic summary metrics"
        className="grid grid-cols-2 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#111827]"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">Due within 7 days</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
            {dueSoonCount}
          </p>
          <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            {overdueCount > 0 ? `${overdueCount} overdue` : 'No overdue items'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">Next exam</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
            {nextExam ? formatCountdown(nextExam.dueDate, nextExam.dueTime) : 'None'}
          </p>
          <p className="mt-1 truncate text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            {nextExam ? `${courseMap.get(nextExam.courseId)?.code || ''} · ${nextExam.title}` : 'No exams scheduled'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">Study planned today</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
            {formatDuration(todayPlannedMinutes)}
          </p>
          <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            {formatDuration(todayDoneMinutes)} done · goal {formatDuration(dailyGoalMinutes)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">Completion rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
            {completionPct}%
          </p>
          <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            {completedCount} of {tasks.length} tasks finished
          </p>
        </div>
      </section>

      {/* Main 2-column workspace: Priority Queue + Today's Study Blocks */}
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-12">
        {/* Priority Queue */}
        <section className="xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Priority queue
              </h2>
              <p className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                Highest-impact work first
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg bg-[#ECEEF2] p-0.5 dark:bg-[#192231]">
                {([
                  { id: 'smart', label: 'Smart' },
                  { id: 'due', label: 'Due date' },
                  { id: 'weight', label: 'Weight' },
                ] as { id: SortMode; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortMode(opt.id)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      sortMode === opt.id
                        ? 'bg-white text-[#111827] shadow-sm dark:bg-[#273244] dark:text-[#F3F4F6]'
                        : 'text-[#5F6B7A] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[#254EDB] hover:underline dark:text-[#6B8AFD]"
              >
                All tasks
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#111827]">
            {prioritizedQueue.map((task) => {
              const course = courseMap.get(task.courseId);
              const palette = course ? COURSE_COLORS[course.color] : COURSE_COLORS.slate;
              const prio = calculatePriority(task);
              const pStyle = getPriorityTierStyles(prio.tier);
              const dayDiff = getCalendarDayDiff(task.dueDate);

              return (
                <div
                  key={task.id}
                  className="group flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#161E2E]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={`Mark ${task.title} complete`}
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] text-transparent transition-colors hover:border-[#254EDB] dark:border-[#475569] dark:hover:border-[#6B8AFD]"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="text-sm font-medium text-[#111827] group-hover:text-[#254EDB] dark:text-[#F3F4F6] dark:group-hover:text-[#93ADFF]">
                        {task.title}
                      </span>
                      <span className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${pStyle.text}`}>
                        {prio.tier} · {prio.score}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {course && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#374151] dark:text-[#D1D5DB]">
                          <span className={`h-1.5 w-1.5 rounded-full ${palette.dot}`} aria-hidden="true" />
                          {course.code}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{TASK_TYPE_LABELS[task.type]}</span>
                      <span aria-hidden="true">·</span>
                      <span className={dayDiff < 0 ? 'font-medium text-[#B91C1C] dark:text-[#FCA5A5]' : ''}>
                        {formatRelativeDue(task.dueDate, task.dueTime)}
                      </span>
                      {task.gradeWeight > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{task.gradeWeight}% grade</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDuration(task.estimatedMinutes)}</span>
                    </div>
                  </button>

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
                    className="mt-0.5 shrink-0 rounded-lg p-1.5 text-[#5F6B7A] opacity-70 transition-opacity hover:bg-[#EEF2FF] hover:text-[#254EDB] group-hover:opacity-100 dark:text-[#9CA3AF] dark:hover:bg-[#1E2949] dark:hover:text-[#A5B8FF]"
                  >
                    <Timer className="h-4 w-4" />
                  </button>
                </div>
              );
            })}

            {prioritizedQueue.length === 0 && (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                  No active deadlines right now
                </p>
                <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                  Add an assignment, exam, or import your calendar .ics file to populate your queue.
                </p>
                <button
                  type="button"
                  onClick={onNewTask}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#254EDB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D3FB0]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add first task
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Today's Study Schedule */}
        <section className="xl:col-span-5">
          <div className="flex items-center justify-between gap-3 pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Today's study plan
              </h2>
              <p className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                {todayBlocks.length} session{todayBlocks.length !== 1 ? 's' : ''} · {formatDuration(todayPlannedMinutes)} scheduled
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNewStudyBlock(todayKey)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Add block
            </button>
          </div>

          <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#111827]">
            {todayBlocks.map((block) => {
              const course = courseMap.get(block.courseId);
              const palette = course ? COURSE_COLORS[course.color] : COURSE_COLORS.slate;
              return (
                <div
                  key={block.id}
                  className="group flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#161E2E]"
                >
                  <div className="w-[74px] shrink-0 pt-0.5 text-right font-mono text-xs tabular-nums text-[#5F6B7A] dark:text-[#9CA3AF]">
                    <div>{formatMinutesAsClock(block.startMinutes)}</div>
                    <div className="text-[11px] opacity-75">{formatDuration(block.durationMinutes)}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleStudyBlock(block.id)}
                    aria-label={`Mark ${block.title} completed`}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      block.completed
                        ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#166534]'
                        : 'border-[#CBD5E1] text-transparent hover:border-[#254EDB] dark:border-[#475569]'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditStudyBlock(block)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p
                      className={`text-sm font-medium ${
                        block.completed
                          ? 'text-[#9CA3AF] line-through'
                          : 'text-[#111827] group-hover:text-[#254EDB] dark:text-[#F3F4F6] dark:group-hover:text-[#93ADFF]'
                      }`}
                    >
                      {block.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {course && (
                        <>
                          <span className={`h-1.5 w-1.5 rounded-full ${palette.dot}`} aria-hidden="true" />
                          <span>{course.code}</span>
                        </>
                      )}
                      {block.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{block.notes}</span>
                        </>
                      )}
                    </p>
                  </button>

                  {!block.completed && (
                    <button
                      type="button"
                      onClick={() =>
                        onStartFocus({
                          title: block.title,
                          taskId: block.linkedTaskId,
                          courseCode: course?.code,
                        })
                      }
                      aria-label={`Start focus timer for ${block.title}`}
                      className="mt-0.5 shrink-0 rounded-lg p-1.5 text-[#5F6B7A] opacity-70 hover:bg-[#EEF2FF] hover:text-[#254EDB] group-hover:opacity-100 dark:text-[#9CA3AF] dark:hover:bg-[#1E2949] dark:hover:text-[#A5B8FF]"
                    >
                      <Clock className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}

            {todayBlocks.length === 0 && (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                  No study blocks planned for today
                </p>
                <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                  Reserve focused blocks for your top-priority tasks.
                </p>
                <button
                  type="button"
                  onClick={() => onNewStudyBlock(todayKey)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] px-3.5 py-2 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Schedule a session
                </button>
              </div>
            )}
          </div>

          <div className="mt-3 text-right">
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#254EDB] hover:underline dark:text-[#6B8AFD]"
            >
              Open weekly schedule
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
