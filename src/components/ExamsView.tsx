import {
  CalendarPlus,
  Check,
  Download,
  MapPin,
  Plus,
  Timer,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  AcademicTask,
  COURSE_COLORS,
  Course,
  StudyBlock,
} from '../types/planner';
import {
  formatCountdown,
  formatDuration,
  formatShortDate,
  formatTime,
  getCalendarDayDiff,
} from '../utils/dates';
import { downloadIcsFile, generateIcsContent } from '../utils/ics';

interface ExamsViewProps {
  courses: Course[];
  tasks: AcademicTask[];
  studyBlocks: StudyBlock[];
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onEditTask: (task: AcademicTask) => void;
  onNewExam: () => void;
  onScheduleStudyForExam: (exam: AcademicTask) => void;
  onStartFocus: (opts: { title: string; taskId?: string; courseCode?: string }) => void;
  onNotify: (msg: string) => void;
}

export function ExamsView({
  courses,
  tasks,
  studyBlocks,
  onToggleSubtask,
  onEditTask,
  onNewExam,
  onScheduleStudyForExam,
  onStartFocus,
  onNotify,
}: ExamsViewProps) {
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const upcomingExams = useMemo(
    () =>
      tasks
        .filter((t) => t.type === 'exam' && !t.completed && getCalendarDayDiff(t.dueDate) >= 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.dueTime.localeCompare(b.dueTime)),
    [tasks]
  );

  const pastOrCompletedExams = useMemo(
    () =>
      tasks
        .filter((t) => t.type === 'exam' && (t.completed || getCalendarDayDiff(t.dueDate) < 0))
        .sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    [tasks]
  );

  const handleExportAllExams = () => {
    const ics = generateIcsContent(upcomingExams, [], courses, 'Termdesk Exams');
    downloadIcsFile(ics, 'termdesk-exams.ics');
    onNotify(`Exported ${upcomingExams.length} upcoming exam(s) to .ics file.`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Exams & Prep
          </h1>
          <p className="mt-1 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
            Countdowns, grade weight, and study checklists for upcoming exams.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {upcomingExams.length > 0 && (
            <button
              type="button"
              onClick={handleExportAllExams}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
            >
              <Download className="h-4 w-4" />
              Export exams .ics
            </button>
          )}
          <button
            type="button"
            onClick={onNewExam}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
          >
            <Plus className="h-4 w-4" />
            Add exam
          </button>
        </div>
      </div>

      {upcomingExams.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {upcomingExams.map((exam) => {
            const course = courseMap.get(exam.courseId);
            const palette = course ? COURSE_COLORS[course.color] : COURSE_COLORS.slate;
            const daysLeft = getCalendarDayDiff(exam.dueDate);
            const totalSteps = exam.subtasks.length;
            const doneSteps = exam.subtasks.filter((s) => s.completed).length;
            const readinessPct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
            const linkedMinutes = studyBlocks
              .filter((b) => b.linkedTaskId === exam.id)
              .reduce((sum, b) => sum + b.durationMinutes, 0);

            return (
              <article
                key={exam.id}
                className="flex flex-col rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {course && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#374151] dark:text-[#D1D5DB]">
                          <span className={`h-2 w-2 rounded-full ${palette.dot}`} aria-hidden="true" />
                          {course.code}
                        </span>
                      )}
                      {exam.gradeWeight > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{exam.gradeWeight}% of grade</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditTask(exam)}
                      className="mt-1.5 text-left font-display text-lg font-semibold text-[#111827] hover:text-[#254EDB] dark:text-[#F3F4F6] dark:hover:text-[#93ADFF]"
                    >
                      {exam.title}
                    </button>
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`font-mono text-xl font-semibold tabular-nums ${
                        daysLeft <= 3
                          ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                          : daysLeft <= 7
                            ? 'text-[#B45309] dark:text-[#FCD34D]'
                            : 'text-[#111827] dark:text-[#F3F4F6]'
                      }`}
                    >
                      {formatCountdown(exam.dueDate, exam.dueTime)}
                    </div>
                    <div className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {formatShortDate(exam.dueDate)} · {formatTime(exam.dueTime)}
                    </div>
                  </div>
                </div>

                {/* Room & notes */}
                <div className="mt-3 space-y-1.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                  {exam.location && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{exam.location}</span>
                    </div>
                  )}
                  {exam.notes && <p className="leading-relaxed">{exam.notes}</p>}
                </div>

                {/* Prep checklist */}
                <div className="mt-5 border-t border-[#E4E7EC] pt-4 dark:border-[#1F2937]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Preparation checklist
                    </span>
                    <span className="font-mono tabular-nums text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {totalSteps > 0 ? `${doneSteps}/${totalSteps} done (${readinessPct}%)` : 'No topics added'}
                    </span>
                  </div>
                  {totalSteps > 0 && (
                    <>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEF2] dark:bg-[#1F2937]">
                        <div
                          className="h-full rounded-full bg-[#254EDB] transition-all duration-300 dark:bg-[#6B8AFD]"
                          style={{ width: `${readinessPct}%` }}
                        />
                      </div>
                      <ul className="mt-3 space-y-2">
                        {exam.subtasks.map((st) => (
                          <li key={st.id}>
                            <button
                              type="button"
                              onClick={() => onToggleSubtask(exam.id, st.id)}
                              className="flex w-full items-center gap-2.5 text-left text-sm"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                  st.completed
                                    ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#166534]'
                                    : 'border-[#CBD5E1] text-transparent dark:border-[#475569]'
                                }`}
                              >
                                <Check className="h-3 w-3" />
                              </span>
                              <span
                                className={
                                  st.completed
                                    ? 'text-[#9CA3AF] line-through'
                                    : 'text-[#374151] dark:text-[#E5E7EB]'
                                }
                              >
                                {st.title}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
                  <span className="font-mono text-xs tabular-nums text-[#5F6B7A] dark:text-[#9CA3AF]">
                    {formatDuration(linkedMinutes)} scheduled · {formatDuration(exam.loggedMinutes)} logged
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onStartFocus({
                          title: exam.title,
                          taskId: exam.id,
                          courseCode: course?.code,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
                    >
                      <Timer className="h-3.5 w-3.5" />
                      Study now
                    </button>
                    <button
                      type="button"
                      onClick={() => onScheduleStudyForExam(exam)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF2FF] px-3 py-1.5 text-xs font-medium text-[#1D3FB0] hover:bg-[#E0E7FF] dark:bg-[#1E2949] dark:text-[#A5B8FF] dark:hover:bg-[#273661]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Schedule prep
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-14 text-center dark:border-[#1F2937] dark:bg-[#111827]">
          <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
            No upcoming exams tracked
          </p>
          <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            Add midterms, quizzes, or finals to track countdowns and build prep checklists.
          </p>
          <button
            type="button"
            onClick={onNewExam}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#254EDB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D3FB0]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add first exam
          </button>
        </div>
      )}

      {pastOrCompletedExams.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#374151] dark:text-[#D1D5DB]">
            Past & completed exams
          </h2>
          <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#111827]">
            {pastOrCompletedExams.map((exam) => {
              const course = courseMap.get(exam.courseId);
              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => onEditTask(exam)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left text-sm hover:bg-[#F9FAFB] dark:hover:bg-[#161E2E]"
                >
                  <div>
                    <span className="font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">{exam.title}</span>
                    {course && (
                      <span className="ml-2 text-xs text-[#9CA3AF]">· {course.code}</span>
                    )}
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#9CA3AF]">
                    {formatShortDate(exam.dueDate)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
