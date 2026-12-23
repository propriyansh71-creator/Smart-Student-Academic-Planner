import {
  CalendarPlus,
  Download,
  ExternalLink,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AcademicTask,
  Course,
  ManualPriority,
  SubTask,
  TASK_TYPE_LABELS,
  TaskType,
} from '../types/planner';
import { toDateKey } from '../utils/dates';
import {
  buildGoogleCalendarTemplateUrl,
  downloadIcsFile,
  generateIcsContent,
} from '../utils/ics';
import { calculatePriority, getPriorityTierStyles } from '../utils/priority';

interface TaskDrawerProps {
  open: boolean;
  editingTask: AcademicTask | null;
  defaultType?: TaskType;
  defaultCourseId?: string;
  courses: Course[];
  isGoogleConnected: boolean;
  onClose: () => void;
  onSave: (
    data: Omit<AcademicTask, 'id' | 'loggedMinutes' | 'completedAt'>,
    existingId?: string
  ) => void;
  onRequestDelete: (task: AcademicTask) => void;
  onScheduleStudy: (task: AcademicTask) => void;
  onStartFocus: (task: AcademicTask) => void;
  onRequestSyncTaskToGoogle: (task: AcademicTask) => void;
  onRequestRemoveTaskFromGoogle: (task: AcademicTask) => void;
  onOpenCalendarSync: () => void;
  onNotify: (msg: string) => void;
}

export function TaskDrawer({
  open,
  editingTask,
  defaultType = 'assignment',
  defaultCourseId,
  courses,
  isGoogleConnected,
  onClose,
  onSave,
  onRequestDelete,
  onScheduleStudy,
  onStartFocus,
  onRequestSyncTaskToGoogle,
  onRequestRemoveTaskFromGoogle,
  onOpenCalendarSync,
  onNotify,
}: TaskDrawerProps) {
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [type, setType] = useState<TaskType>('assignment');
  const [dueDate, setDueDate] = useState(toDateKey(new Date()));
  const [dueTime, setDueTime] = useState('23:59');
  const [estimatedMinutes, setEstimatedMinutes] = useState(90);
  const [gradeWeight, setGradeWeight] = useState(10);
  const [manualPriority, setManualPriority] = useState<ManualPriority>('auto');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);
  const [subtasks, setSubtasks] = useState<SubTask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setCourseId(editingTask.courseId);
      setType(editingTask.type);
      setDueDate(editingTask.dueDate);
      setDueTime(editingTask.dueTime || '23:59');
      setEstimatedMinutes(editingTask.estimatedMinutes);
      setGradeWeight(editingTask.gradeWeight);
      setManualPriority(editingTask.manualPriority);
      setLocation(editingTask.location || '');
      setNotes(editingTask.notes || '');
      setCompleted(editingTask.completed);
      setSubtasks(editingTask.subtasks || []);
    } else {
      setTitle('');
      setCourseId(defaultCourseId || courses[0]?.id || '');
      setType(defaultType);
      setDueDate(toDateKey(new Date()));
      setDueTime(defaultType === 'exam' ? '10:00' : '23:59');
      setEstimatedMinutes(defaultType === 'exam' ? 180 : 90);
      setGradeWeight(defaultType === 'exam' ? 20 : 10);
      setManualPriority('auto');
      setLocation('');
      setNotes('');
      setCompleted(false);
      setSubtasks([]);
    }
    setNewSubtask('');
  }, [open, editingTask, defaultType, defaultCourseId, courses]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const draftTask: AcademicTask = useMemo(
    () => ({
      id: editingTask?.id || 'draft',
      title: title || 'Untitled task',
      courseId,
      type,
      dueDate,
      dueTime,
      estimatedMinutes: Number(estimatedMinutes) || 0,
      gradeWeight: Number(gradeWeight) || 0,
      manualPriority,
      completed,
      notes,
      location,
      subtasks,
      loggedMinutes: editingTask?.loggedMinutes || 0,
    }),
    [editingTask, title, courseId, type, dueDate, dueTime, estimatedMinutes, gradeWeight, manualPriority, completed, notes, location, subtasks]
  );

  const previewPriority = useMemo(() => calculatePriority(draftTask), [draftTask]);
  const tierStyles = getPriorityTierStyles(previewPriority.tier);
  const selectedCourse = courses.find((c) => c.id === courseId);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        title: title.trim(),
        courseId: courseId || courses[0]?.id || '',
        type,
        dueDate,
        dueTime,
        estimatedMinutes: Math.max(15, Number(estimatedMinutes) || 60),
        gradeWeight: Math.max(0, Math.min(100, Number(gradeWeight) || 0)),
        manualPriority,
        completed,
        notes: notes.trim(),
        location: location.trim() || undefined,
        subtasks,
      },
      editingTask?.id
    );
    onClose();
  };

  const addSubtaskItem = () => {
    const clean = newSubtask.trim();
    if (!clean) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: clean, completed: false },
    ]);
    setNewSubtask('');
  };

  const handleExportSingleIcs = () => {
    const ics = generateIcsContent([draftTask], [], courses, draftTask.title);
    downloadIcsFile(ics, `${draftTask.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.ics`);
    onNotify('Downloaded .ics calendar file for this item.');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0B0F17]/40 backdrop-blur-[1px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingTask ? 'Edit academic task' : 'Add academic task'}
        className="flex h-full w-full max-w-lg flex-col border-l border-[#E4E7EC] bg-white shadow-2xl dark:border-[#1F2937] dark:bg-[#0F1520]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4 dark:border-[#1F2937]">
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
            {editingTask ? 'Edit task' : 'New academic task'}
          </h2>
          <div className="flex items-center gap-1.5">
            {editingTask && (
              <button
                type="button"
                onClick={() => onRequestDelete(editingTask)}
                aria-label="Delete task"
                className="rounded-lg p-2 text-[#5F6B7A] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:text-[#9CA3AF] dark:hover:bg-[#34181A] dark:hover:text-[#FCA5A5]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-lg p-2 text-[#5F6B7A] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937] dark:hover:text-[#F3F4F6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form id="task-drawer-form" onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Quick actions when editing */}
          {editingTask && (
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E4E7EC] pb-4 dark:border-[#1F2937]">
              <button
                type="button"
                onClick={() => {
                  onStartFocus(editingTask);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#161E2E] dark:text-[#E5E7EB] dark:hover:bg-[#1F2937]"
              >
                <Timer className="h-3.5 w-3.5 text-[#254EDB] dark:text-[#6B8AFD]" />
                Start focus timer
              </button>
              <button
                type="button"
                onClick={() => {
                  onScheduleStudy(editingTask);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#161E2E] dark:text-[#E5E7EB] dark:hover:bg-[#1F2937]"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Schedule study block
              </button>
              <button
                type="button"
                onClick={handleExportSingleIcs}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#161E2E] dark:text-[#E5E7EB] dark:hover:bg-[#1F2937]"
              >
                <Download className="h-3.5 w-3.5" />
                Export .ics
              </button>
              {isGoogleConnected ? (
                <>
                  <button
                    type="button"
                    onClick={() => onRequestSyncTaskToGoogle(draftTask)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D4FE] bg-[#EEF2FF] px-3 py-1.5 text-xs font-medium text-[#1D3FB0] transition-colors hover:bg-[#E0E7FF] dark:border-[#34467D] dark:bg-[#1E2949] dark:text-[#A5B8FF] dark:hover:bg-[#273661]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {editingTask.googleEventId ? 'Update in Google Calendar' : 'Sync to Google Calendar'}
                  </button>
                  {editingTask.googleEventId && (
                    <button
                      type="button"
                      onClick={() => onRequestRemoveTaskFromGoogle(editingTask)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] dark:border-[#5E282B] dark:bg-[#161E2E] dark:text-[#FCA5A5] dark:hover:bg-[#34181A]"
                    >
                      Remove from Google Calendar
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCalendarSync();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#161E2E] dark:text-[#E5E7EB] dark:hover:bg-[#1F2937]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Connect Google Calendar
                </button>
              )}
              <a
                href={buildGoogleCalendarTemplateUrl(draftTask, selectedCourse)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:bg-[#161E2E] dark:text-[#E5E7EB] dark:hover:bg-[#1F2937]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Template link
              </a>
            </div>
          )}

          {/* Title */}
          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              Title
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus={!editingTask}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Problem Set 5 or Organic Chemistry Midterm"
              className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none focus:ring-2 focus:ring-[#254EDB]/20 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6] dark:focus:border-[#6B8AFD]"
            />
          </div>

          {/* Course & Type */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-course" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Course
              </label>
              <select
                id="task-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none focus:ring-2 focus:ring-[#254EDB]/20 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="task-type" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Type
              </label>
              <select
                id="task-type"
                value={type}
                onChange={(e) => setType(e.target.value as TaskType)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none focus:ring-2 focus:ring-[#254EDB]/20 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              >
                {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((key) => (
                  <option key={key} value={key}>
                    {TASK_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-date" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                {type === 'exam' ? 'Exam date' : 'Due date'}
              </label>
              <input
                id="task-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none focus:ring-2 focus:ring-[#254EDB]/20 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
            <div>
              <label htmlFor="task-time" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                {type === 'exam' ? 'Start time' : 'Due time'}
              </label>
              <input
                id="task-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none focus:ring-2 focus:ring-[#254EDB]/20 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
          </div>

          {/* Weight, Estimated Time, Manual Priority */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="task-weight" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Grade weight %
              </label>
              <input
                id="task-weight"
                type="number"
                min={0}
                max={100}
                value={gradeWeight}
                onChange={(e) => setGradeWeight(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
            <div>
              <label htmlFor="task-effort" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Est. minutes
              </label>
              <input
                id="task-effort"
                type="number"
                min={15}
                step={15}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Priority
              </label>
              <select
                id="task-priority"
                value={manualPriority}
                onChange={(e) => setManualPriority(e.target.value as ManualPriority)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2 text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              >
                <option value="auto">Auto sort</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* Transparent live priority breakdown */}
          {!completed && (
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-3.5 dark:border-[#1F2937] dark:bg-[#151D2B]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">
                  Computed priority ranking
                </span>
                <span className={`font-semibold ${tierStyles.text}`}>
                  {previewPriority.tier} · <span className="font-mono tabular-nums">{previewPriority.score}</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                Urgency {previewPriority.urgencyPoints} · Impact {previewPriority.impactPoints} · Effort {previewPriority.effortPoints} — {previewPriority.reason}
              </p>
            </div>
          )}

          {/* Location / Portal */}
          <div>
            <label htmlFor="task-location" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              Location or submission portal
            </label>
            <input
              id="task-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={type === 'exam' ? 'e.g., Science Hall 204' : 'e.g., Canvas Upload'}
              className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
            />
          </div>

          {/* Subtasks / Prep checklist */}
          <div>
            <span className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              {type === 'exam' ? 'Study checklist' : 'Checklist steps'}
            </span>
            <div className="mt-2 space-y-1.5">
              {subtasks.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm dark:border-[#1F2937]"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={st.completed}
                      onChange={() =>
                        setSubtasks((prev) =>
                          prev.map((item) =>
                            item.id === st.id ? { ...item, completed: !item.completed } : item
                          )
                        )
                      }
                      className="h-4 w-4 rounded border-[#D1D5DB] text-[#254EDB] focus:ring-[#254EDB]"
                    />
                    <span
                      className={`truncate ${
                        st.completed
                          ? 'text-[#9CA3AF] line-through'
                          : 'text-[#111827] dark:text-[#E5E7EB]'
                      }`}
                    >
                      {st.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                    aria-label="Remove step"
                    className="rounded p-1 text-[#9CA3AF] hover:text-[#DC2626]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSubtaskItem();
                    }
                  }}
                  placeholder="Add a step or topic to review..."
                  className="flex-1 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
                />
                <button
                  type="button"
                  onClick={addSubtaskItem}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="task-notes" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              Notes & syllabus scope
            </label>
            <textarea
              id="task-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key chapters, rubric reminders, or links..."
              className="mt-1.5 w-full resize-none rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
            />
          </div>

          {/* Completed checkbox for edit */}
          {editingTask && (
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151] dark:text-[#D1D5DB]">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#254EDB] focus:ring-[#254EDB]"
              />
              Mark as completed
            </label>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E7EC] px-6 py-4 dark:border-[#1F2937]">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-lg border border-[#E4E7EC] px-4 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="task-drawer-form"
            className="whitespace-nowrap rounded-lg bg-[#254EDB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
          >
            {editingTask ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </div>
    </div>
  );
}
