import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Timer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AcademicTask,
  COURSE_COLORS,
  Course,
  StudyBlock,
} from '../types/planner';
import {
  addDays,
  formatDuration,
  formatMinutesAsClock,
  getMonthMatrix,
  getWeekDates,
  toDateKey,
} from '../utils/dates';
import { downloadIcsFile, generateIcsContent } from '../utils/ics';

import {
  GoogleCalendarEvent,
  getGoogleEventDateKey,
  getGoogleEventStartMinutes,
} from '../lib/googleCalendar';

interface ScheduleViewProps {
  courses: Course[];
  tasks: AcademicTask[];
  studyBlocks: StudyBlock[];
  googleEvents: GoogleCalendarEvent[];
  onNewStudyBlock: (date: string, startMinutes?: number) => void;
  onEditStudyBlock: (block: StudyBlock) => void;
  onToggleStudyBlock: (id: string) => void;
  onEditTask: (task: AcademicTask) => void;
  onStartFocus: (opts: { title: string; taskId?: string; courseCode?: string }) => void;
  onNotify: (msg: string) => void;
}

type CalendarMode = 'week' | 'day' | 'month';

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7 AM – 9 PM
const HOUR_ROW_PX = 56;

export function ScheduleView({
  courses,
  tasks,
  studyBlocks,
  googleEvents,
  onNewStudyBlock,
  onEditStudyBlock,
  onToggleStudyBlock,
  onEditTask,
  onStartFocus,
  onNotify,
}: ScheduleViewProps) {
  const [mode, setMode] = useState<CalendarMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const todayKey = toDateKey(new Date());
  const anchorKey = toDateKey(anchorDate);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthDates = useMemo(
    () => getMonthMatrix(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate]
  );

  const shiftPeriod = (dir: -1 | 1) => {
    if (mode === 'week') setAnchorDate((d) => addDays(d, dir * 7));
    else if (mode === 'day') setAnchorDate((d) => addDays(d, dir));
    else setAnchorDate((d) => new Date(d.getFullYear(), d.getMonth() + dir, 1));
  };

  const headingLabel = useMemo(() => {
    if (mode === 'day') {
      return anchorDate.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (mode === 'month') {
      return anchorDate.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      });
    }
    const start = weekDates[0];
    const end = weekDates[6];
    const sameMonth = start.getMonth() === end.getMonth();
    const startStr = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const endStr = sameMonth
      ? String(end.getDate())
      : end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `${startStr} – ${endStr}, ${end.getFullYear()}`;
  }, [mode, anchorDate, weekDates]);

  const handleExportWeekIcs = () => {
    const startKey = toDateKey(weekDates[0]);
    const endKey = toDateKey(weekDates[6]);
    const weekBlocks = studyBlocks.filter((b) => b.date >= startKey && b.date <= endKey);
    const weekTasks = tasks.filter((t) => !t.completed && t.dueDate >= startKey && t.dueDate <= endKey);
    const ics = generateIcsContent(weekTasks, weekBlocks, courses, `Termdesk Week ${startKey}`);
    downloadIcsFile(ics, `termdesk-week-${startKey}.ics`);
    onNotify(`Exported ${weekBlocks.length} study block(s) and ${weekTasks.length} deadline(s).`);
  };

  const blocksByDate = useMemo(() => {
    const map = new Map<string, StudyBlock[]>();
    for (const b of studyBlocks) {
      const list = map.get(b.date) || [];
      list.push(b);
      map.set(b.date, list);
    }
    return map;
  }, [studyBlocks]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, AcademicTask[]>();
    for (const t of tasks) {
      if (t.completed) continue;
      const list = map.get(t.dueDate) || [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [tasks]);

  const googleEventsByDate = useMemo(() => {
    const map = new Map<string, GoogleCalendarEvent[]>();
    const linkedIds = new Set([
      ...studyBlocks.map((b) => b.googleEventId).filter(Boolean),
      ...tasks.map((t) => t.googleEventId).filter(Boolean),
    ]);
    for (const ev of googleEvents) {
      if (linkedIds.has(ev.id)) continue;
      const key = getGoogleEventDateKey(ev);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [googleEvents, studyBlocks, tasks]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Study Schedule
          </h1>
          <p className="mt-1 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
            Click any time slot to schedule a study block alongside upcoming deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-lg bg-[#ECEEF2] p-0.5 dark:bg-[#161E2E]">
            {(['week', 'day', 'month'] as CalendarMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  mode === m
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#273244] dark:text-[#F3F4F6]'
                    : 'text-[#5F6B7A] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportWeekIcs}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
          >
            <Download className="h-3.5 w-3.5" />
            Export week .ics
          </button>

          <button
            type="button"
            onClick={() => onNewStudyBlock(anchorKey, 10 * 60)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add study block
          </button>
        </div>
      </div>

      {/* Period navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous period"
            className="rounded-lg border border-[#E4E7EC] bg-white p-1.5 text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(new Date())}
            className="whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label="Next period"
            className="rounded-lg border border-[#E4E7EC] bg-white p-1.5 text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <h2 className="ml-2 font-display text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
            {headingLabel}
          </h2>
        </div>
      </div>

      {/* WEEK VIEW */}
      {mode === 'week' && (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="min-w-[820px]">
            {/* Day headers + deadline row */}
            <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-[#E4E7EC] bg-[#F9FAFB] dark:border-[#1F2937] dark:bg-[#151D2B]">
              <div className="border-r border-[#E4E7EC] p-2 dark:border-[#1F2937]" />
              {weekDates.map((d) => {
                const key = toDateKey(d);
                const isToday = key === todayKey;
                const dueItems = tasksByDate.get(key) || [];
                return (
                  <div
                    key={key}
                    className={`border-r border-[#E4E7EC] px-2 py-2.5 last:border-r-0 dark:border-[#1F2937] ${
                      isToday ? 'bg-[#EEF2FF]/70 dark:bg-[#1C2847]/60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAnchorDate(d);
                        setMode('day');
                      }}
                      className="flex w-full items-center justify-between text-left"
                    >
                      <span className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                        {d.toLocaleDateString(undefined, { weekday: 'short' })}
                      </span>
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums ${
                          isToday
                            ? 'bg-[#254EDB] text-white dark:bg-[#6B8AFD] dark:text-[#0B0F17]'
                            : 'text-[#111827] dark:text-[#F3F4F6]'
                        }`}
                      >
                        {d.getDate()}
                      </span>
                    </button>

                    {dueItems.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {dueItems.map((t) => {
                          const isExam = t.type === 'exam';
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onEditTask(t)}
                              className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium ${
                                isExam
                                  ? 'bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#34181A] dark:text-[#FCA5A5]'
                                  : 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#312412] dark:text-[#FCD34D]'
                              }`}
                            >
                              {isExam ? 'Exam: ' : 'Due: '}
                              {t.title}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Time grid */}
            <div className="grid grid-cols-[64px_repeat(7,1fr)]">
              {/* Time labels */}
              <div className="border-r border-[#E4E7EC] dark:border-[#1F2937]">
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_ROW_PX }}
                    className="pr-2 pt-1 text-right font-mono text-[11px] tabular-nums text-[#9CA3AF]"
                  >
                    {formatMinutesAsClock(hour * 60)}
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {weekDates.map((d) => {
                const key = toDateKey(d);
                const dayBlocks = blocksByDate.get(key) || [];
                const isToday = key === todayKey;
                return (
                  <div
                    key={key}
                    className={`relative border-r border-[#E4E7EC] last:border-r-0 dark:border-[#1F2937] ${
                      isToday ? 'bg-[#EEF2FF]/25 dark:bg-[#1C2847]/15' : ''
                    }`}
                  >
                    {HOURS.map((hour) => (
                      <button
                        key={hour}
                        type="button"
                        aria-label={`Schedule study block on ${key} at ${formatMinutesAsClock(hour * 60)}`}
                        onClick={() => onNewStudyBlock(key, hour * 60)}
                        style={{ height: HOUR_ROW_PX }}
                        className="block w-full border-b border-[#ECEEF2] transition-colors hover:bg-[#F3F4F6]/60 dark:border-[#1B2432] dark:hover:bg-[#192231]/60"
                      />
                    ))}

                    {/* Positioned blocks */}
                    {dayBlocks.map((block) => {
                      const course = courseMap.get(block.courseId);
                      const palette = course ? COURSE_COLORS[course.color] : COURSE_COLORS.cobalt;
                      const topPx = Math.max(0, ((block.startMinutes - 7 * 60) / 60) * HOUR_ROW_PX);
                      const heightPx = Math.max(28, (block.durationMinutes / 60) * HOUR_ROW_PX - 3);
                      return (
                        <button
                          key={block.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditStudyBlock(block);
                          }}
                          style={{ top: topPx + 1, height: heightPx }}
                          className={`absolute left-1 right-1 overflow-hidden rounded-lg border px-2 py-1 text-left transition-transform hover:scale-[1.01] ${palette.softBg} ${palette.border} ${palette.softText} ${
                            block.completed ? 'opacity-55' : ''
                          }`}
                        >
                          <div className="truncate text-[11px] font-semibold leading-tight">
                            {block.completed ? '✓ ' : ''}
                            {block.title}
                          </div>
                          {heightPx >= 42 && (
                            <div className="mt-0.5 truncate font-mono text-[10px] opacity-80">
                              {formatMinutesAsClock(block.startMinutes)} · {formatDuration(block.durationMinutes)}
                            </div>
                          )}
                        </button>
                      );
                    })}

                    {/* Live Google Calendar events overlay */}
                    {(googleEventsByDate.get(key) || [])
                      .filter((ev) => Boolean(ev.start?.dateTime))
                      .map((ev) => {
                        const startMin = getGoogleEventStartMinutes(ev);
                        let duration = 60;
                        if (ev.start?.dateTime && ev.end?.dateTime) {
                          const diff = Math.round(
                            (new Date(ev.end.dateTime).getTime() - new Date(ev.start.dateTime).getTime()) /
                              60000
                          );
                          if (diff >= 15 && diff <= 480) duration = diff;
                        }
                        const topPx = Math.max(0, ((startMin - 7 * 60) / 60) * HOUR_ROW_PX);
                        const heightPx = Math.max(26, (duration / 60) * HOUR_ROW_PX - 3);
                        return (
                          <div
                            key={`gcal-${ev.id}`}
                            style={{ top: topPx + 1, height: heightPx }}
                            className="pointer-events-none absolute left-1 right-1 overflow-hidden rounded-lg border border-dashed border-[#94A3B8]/60 bg-[#F1F5F9]/85 px-2 py-1 text-left text-[#334155] dark:border-[#475569] dark:bg-[#1E2532]/85 dark:text-[#CBD5E1]"
                          >
                            <div className="truncate text-[11px] font-medium leading-tight">
                              {ev.summary || 'Calendar event'}
                            </div>
                            {heightPx >= 42 && (
                              <div className="truncate font-mono text-[10px] opacity-75">
                                GCal · {formatMinutesAsClock(startMin)}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DAY VIEW */}
      {mode === 'day' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#111827]">
              {(blocksByDate.get(anchorKey) || [])
                .sort((a, b) => a.startMinutes - b.startMinutes)
                .map((block) => {
                  const course = courseMap.get(block.courseId);
                  const palette = course ? COURSE_COLORS[course.color] : COURSE_COLORS.slate;
                  return (
                    <div
                      key={block.id}
                      className="flex items-start gap-4 px-5 py-4 hover:bg-[#F9FAFB] dark:hover:bg-[#161E2E]"
                    >
                      <div className="w-20 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-[#5F6B7A] dark:text-[#9CA3AF]">
                        <div>{formatMinutesAsClock(block.startMinutes)}</div>
                        <div className="opacity-75">{formatDuration(block.durationMinutes)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleStudyBlock(block.id)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          block.completed
                            ? 'border-[#15803D] bg-[#15803D] text-white'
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
                        <p className={`text-sm font-medium ${block.completed ? 'line-through text-[#9CA3AF]' : 'text-[#111827] dark:text-[#F3F4F6]'}`}>
                          {block.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                          {course && (
                            <>
                              <span className={`h-2 w-2 rounded-full ${palette.dot}`} />
                              <span>{course.code}</span>
                            </>
                          )}
                          {block.notes && <span>· {block.notes}</span>}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onStartFocus({
                            title: block.title,
                            taskId: block.linkedTaskId,
                            courseCode: course?.code,
                          })
                        }
                        className="rounded-lg border border-[#E4E7EC] p-2 text-[#5F6B7A] hover:bg-[#EEF2FF] hover:text-[#254EDB] dark:border-[#243041] dark:text-[#9CA3AF]"
                        aria-label={`Start focus timer for ${block.title}`}
                      >
                        <Timer className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              {(blocksByDate.get(anchorKey) || []).length === 0 && (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                    No study blocks scheduled for this day
                  </p>
                  <button
                    type="button"
                    onClick={() => onNewStudyBlock(anchorKey, 10 * 60)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#254EDB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D3FB0]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add study block
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 dark:border-[#1F2937] dark:bg-[#111827]">
              <h3 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Due on this day
              </h3>
              <div className="mt-3 space-y-2.5">
                {(tasksByDate.get(anchorKey) || []).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onEditTask(t)}
                    className="block w-full rounded-lg border border-[#E4E7EC] p-3 text-left text-sm hover:bg-[#F9FAFB] dark:border-[#1F2937] dark:hover:bg-[#161E2E]"
                  >
                    <div className="font-medium text-[#111827] dark:text-[#F3F4F6]">{t.title}</div>
                    <div className="mt-0.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {courseMap.get(t.courseId)?.code} · {t.dueTime}
                    </div>
                  </button>
                ))}
                {(tasksByDate.get(anchorKey) || []).length === 0 && (
                  <p className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">No deadlines due on this date.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MONTH VIEW */}
      {mode === 'month' && (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 border-b border-[#E4E7EC] bg-[#F9FAFB] text-center text-xs font-medium text-[#5F6B7A] dark:border-[#1F2937] dark:bg-[#151D2B] dark:text-[#9CA3AF]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
                <div key={wd} className="border-r border-[#E4E7EC] py-2.5 last:border-r-0 dark:border-[#1F2937]">
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDates.map((d) => {
                const key = toDateKey(d);
                const inMonth = d.getMonth() === anchorDate.getMonth();
                const isToday = key === todayKey;
                const dueItems = tasksByDate.get(key) || [];
                const dayBlocks = blocksByDate.get(key) || [];

                return (
                  <div
                    key={key}
                    onClick={() => onNewStudyBlock(key, 10 * 60)}
                    className={`min-h-[104px] cursor-pointer border-b border-r border-[#E4E7EC] p-2 transition-colors hover:bg-[#F9FAFB] last:border-r-0 dark:border-[#1F2937] dark:hover:bg-[#161E2E] ${
                      !inMonth ? 'bg-[#F9FAFB]/60 text-[#9CA3AF] dark:bg-[#0D131D]/60 dark:text-[#4B5563]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums ${
                          isToday
                            ? 'bg-[#254EDB] font-semibold text-white dark:bg-[#6B8AFD] dark:text-[#0B0F17]'
                            : ''
                        }`}
                      >
                        {d.getDate()}
                      </span>
                      {dayBlocks.length > 0 && (
                        <span className="font-mono text-[10px] text-[#5F6B7A] dark:text-[#9CA3AF]">
                          {dayBlocks.length}blk
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {dueItems.slice(0, 2).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditTask(t);
                          }}
                          className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium ${
                            t.type === 'exam'
                              ? 'bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#34181A] dark:text-[#FCA5A5]'
                              : 'bg-[#EEF2FF] text-[#1D3FB0] dark:bg-[#1E2949] dark:text-[#A5B8FF]'
                          }`}
                        >
                          {t.title}
                        </button>
                      ))}
                      {dueItems.length > 2 && (
                        <div className="px-1 text-[10px] text-[#5F6B7A]">+{dueItems.length - 2} more</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
