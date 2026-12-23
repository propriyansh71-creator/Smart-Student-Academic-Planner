import { Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AcademicTask, Course, StudyBlock } from '../types/planner';
import { minutesToHHMM, toDateKey } from '../utils/dates';

interface StudyBlockModalProps {
  open: boolean;
  editingBlock: StudyBlock | null;
  defaultDate?: string;
  defaultStartMinutes?: number;
  linkedTask?: AcademicTask | null;
  courses: Course[];
  tasks: AcademicTask[];
  onClose: () => void;
  onSave: (data: Omit<StudyBlock, 'id'>, existingId?: string) => void;
  onDelete: (id: string) => void;
}

const DURATION_OPTIONS = [30, 45, 60, 90, 120, 150, 180];

export function StudyBlockModal({
  open,
  editingBlock,
  defaultDate,
  defaultStartMinutes = 10 * 60,
  linkedTask,
  courses,
  tasks,
  onClose,
  onSave,
  onDelete,
}: StudyBlockModalProps) {
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [date, setDate] = useState(toDateKey(new Date()));
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingBlock) {
      setTitle(editingBlock.title);
      setCourseId(editingBlock.courseId);
      setLinkedTaskId(editingBlock.linkedTaskId || '');
      setDate(editingBlock.date);
      setStartTime(minutesToHHMM(editingBlock.startMinutes));
      setDurationMinutes(editingBlock.durationMinutes);
      setNotes(editingBlock.notes || '');
    } else if (linkedTask) {
      setTitle(`Study: ${linkedTask.title}`);
      setCourseId(linkedTask.courseId);
      setLinkedTaskId(linkedTask.id);
      setDate(defaultDate || toDateKey(new Date()));
      setStartTime(minutesToHHMM(defaultStartMinutes));
      setDurationMinutes(Math.min(120, Math.max(45, Math.round((linkedTask.estimatedMinutes || 60) / 30) * 30)));
      setNotes('');
    } else {
      setTitle('');
      setCourseId(courses[0]?.id || '');
      setLinkedTaskId('');
      setDate(defaultDate || toDateKey(new Date()));
      setStartTime(minutesToHHMM(defaultStartMinutes));
      setDurationMinutes(60);
      setNotes('');
    }
  }, [open, editingBlock, defaultDate, defaultStartMinutes, linkedTask, courses]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeTasks = tasks.filter((t) => !t.completed || t.id === linkedTaskId);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const [hh, mm] = startTime.split(':').map(Number);
    const startMinutes = Math.max(6 * 60, Math.min(22 * 60, (hh || 10) * 60 + (mm || 0)));
    onSave(
      {
        title: title.trim(),
        courseId: courseId || courses[0]?.id || '',
        linkedTaskId: linkedTaskId || undefined,
        date,
        startMinutes,
        durationMinutes,
        completed: editingBlock?.completed || false,
        notes: notes.trim() || undefined,
      },
      editingBlock?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={editingBlock ? 'Edit study block' : 'Schedule study block'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl dark:border-[#1F2937] dark:bg-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
            {editingBlock ? 'Edit study block' : 'Schedule study block'}
          </h3>
          <div className="flex items-center gap-1">
            {editingBlock && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingBlock.id);
                  onClose();
                }}
                aria-label="Delete study block"
                className="rounded-lg p-1.5 text-[#5F6B7A] hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:text-[#9CA3AF] dark:hover:bg-[#34181A]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-[#5F6B7A] hover:bg-[#F3F4F6] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="block-title" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              Session focus
            </label>
            <input
              id="block-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Practice Midterm Chapters 1–4"
              className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="block-course" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Course
              </label>
              <select
                id="block-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="block-duration" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Duration
              </label>
              <select
                id="block-duration"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} hr` : `${Math.floor(m / 60)}h ${m % 60}m`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="block-date" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Date
              </label>
              <input
                id="block-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
            <div>
              <label htmlFor="block-start" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Start time
              </label>
              <input
                id="block-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="block-task" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              Linked task (optional)
            </label>
            <select
              id="block-task"
              value={linkedTaskId}
              onChange={(e) => {
                const tid = e.target.value;
                setLinkedTaskId(tid);
                const found = activeTasks.find((t) => t.id === tid);
                if (found) {
                  setCourseId(found.courseId);
                  if (!title.trim()) setTitle(`Prep: ${found.title}`);
                }
              }}
              className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
            >
              <option value="">None</option>
              {activeTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="block-notes" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              Notes (optional)
            </label>
            <input
              id="block-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Location, chapters, or goals..."
              className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder-[#9CA3AF] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-[#E4E7EC] px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="whitespace-nowrap rounded-lg bg-[#254EDB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
            >
              {editingBlock ? 'Save block' : 'Add to schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
