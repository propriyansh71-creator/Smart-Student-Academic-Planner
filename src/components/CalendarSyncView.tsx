import {
  Check,
  Download,
  ExternalLink,
  FileUp,
  Info,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { GoogleCalendarEvent, googleEventToParsedEvent } from '../lib/googleCalendar';
import {
  AcademicTask,
  COURSE_COLORS,
  Course,
  CourseColorId,
  PlannerState,
  StudyBlock,
} from '../types/planner';
import { formatShortDate } from '../utils/dates';
import {
  ParsedIcsEvent,
  downloadIcsFile,
  generateIcsContent,
  parseIcsFile,
} from '../utils/ics';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CalendarSyncViewProps {
  state: PlannerState;
  googleUser: User | null;
  isGoogleConnected: boolean;
  isGoogleSigningIn: boolean;
  googleAuthNotice: string | null;
  googleEvents: GoogleCalendarEvent[];
  isLoadingGoogleEvents: boolean;
  googleEventsError: string | null;
  isPushingGoogle: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onRefreshGoogleEvents: () => void;
  onRequestPushUnsynced: () => void;
  onRequestDeleteGoogleEvent: (event: GoogleCalendarEvent) => void;
  onAddCourse: (course: Omit<Course, 'id'>) => void;
  onDeleteCourse: (course: Course) => void;
  onImportIcsEvents: (
    events: ParsedIcsEvent[],
    defaultCourseId: string,
    source?: 'ics-import' | 'google-calendar'
  ) => void;
  onMarkExported: () => void;
  onUpdateSettings: (patch: { semesterName?: string; dailyGoalMinutes?: number }) => void;
  onRestoreJson: (state: PlannerState) => void;
  onRequestResetSample: () => void;
  onRequestClearAll: () => void;
  onNotify: (msg: string, kind?: 'success' | 'info') => void;
}

const COLOR_KEYS: CourseColorId[] = ['cobalt', 'teal', 'amber', 'emerald', 'violet', 'rose', 'slate'];

function formatGoogleEventWhen(event: GoogleCalendarEvent): string {
  if (event.start?.date) {
    return `${formatShortDate(event.start.date)} · All day`;
  }
  if (event.start?.dateTime) {
    const dt = new Date(event.start.dateTime);
    if (!Number.isNaN(dt.getTime())) {
      const dateStr = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const timeStr = dt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      return `${dateStr} · ${timeStr}`;
    }
  }
  return 'Scheduled';
}

export function CalendarSyncView({
  state,
  googleUser,
  isGoogleConnected,
  isGoogleSigningIn,
  googleAuthNotice,
  googleEvents,
  isLoadingGoogleEvents,
  googleEventsError,
  isPushingGoogle,
  onGoogleSignIn,
  onGoogleSignOut,
  onRefreshGoogleEvents,
  onRequestPushUnsynced,
  onRequestDeleteGoogleEvent,
  onAddCourse,
  onDeleteCourse,
  onImportIcsEvents,
  onMarkExported,
  onUpdateSettings,
  onRestoreJson,
  onRequestResetSample,
  onRequestClearAll,
  onNotify,
}: CalendarSyncViewProps) {
  const icsInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const [exportScope, setExportScope] = useState<'all' | 'deadlines' | 'exams' | 'schedule' | string>('all');
  const [importPreview, setImportPreview] = useState<ParsedIcsEvent[] | null>(null);
  const [importCourseId, setImportCourseId] = useState<string>(state.courses[0]?.id || '');
  const [importError, setImportError] = useState<string | null>(null);

  const [gcalImportCourseId, setGcalImportCourseId] = useState<string>(state.courses[0]?.id || '');
  const [selectedGcalIds, setSelectedGcalIds] = useState<Set<string>>(new Set());

  // Add course form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [credits, setCredits] = useState(3);
  const [color, setColor] = useState<CourseColorId>('cobalt');

  const unsyncedTaskCount = state.tasks.filter((t) => !t.completed && !t.googleEventId).length;
  const unsyncedBlockCount = state.studyBlocks.filter((b) => !b.googleEventId).length;
  const totalUnsynced = unsyncedTaskCount + unsyncedBlockCount;

  const importedGcalIds = new Set([
    ...state.tasks.map((t) => t.googleEventId).filter(Boolean),
    ...state.studyBlocks.map((b) => b.googleEventId).filter(Boolean),
  ]);

  const toggleSelectGcal = (id: string) => {
    setSelectedGcalIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImportSelectedGcal = () => {
    const selected = googleEvents.filter((ev) => selectedGcalIds.has(ev.id));
    const parsed = selected
      .map(googleEventToParsedEvent)
      .filter((item): item is ParsedIcsEvent => Boolean(item));
    if (parsed.length === 0) {
      onNotify('Select at least one Google Calendar event to import.', 'info');
      return;
    }
    onImportIcsEvents(parsed, gcalImportCourseId || state.courses[0]?.id || '', 'google-calendar');
    setSelectedGcalIds(new Set());
    onNotify(`Imported ${parsed.length} event${parsed.length > 1 ? 's' : ''} from Google Calendar.`);
  };

  const handleExportIcs = () => {
    let tasksToExport: AcademicTask[] = [];
    let blocksToExport: StudyBlock[] = [];
    let label = 'termdesk-calendar';

    if (exportScope === 'all') {
      tasksToExport = state.tasks.filter((t) => !t.completed);
      blocksToExport = state.studyBlocks;
      label = 'termdesk-full-schedule';
    } else if (exportScope === 'deadlines') {
      tasksToExport = state.tasks.filter((t) => !t.completed);
      label = 'termdesk-deadlines';
    } else if (exportScope === 'exams') {
      tasksToExport = state.tasks.filter((t) => !t.completed && t.type === 'exam');
      label = 'termdesk-exams';
    } else if (exportScope === 'schedule') {
      blocksToExport = state.studyBlocks;
      label = 'termdesk-study-blocks';
    } else {
      tasksToExport = state.tasks.filter((t) => !t.completed && t.courseId === exportScope);
      blocksToExport = state.studyBlocks.filter((b) => b.courseId === exportScope);
      const found = state.courses.find((c) => c.id === exportScope);
      label = `termdesk-${(found?.code || 'course').toLowerCase().replace(/\s+/g, '-')}`;
    }

    if (tasksToExport.length === 0 && blocksToExport.length === 0) {
      onNotify('Nothing to export in the selected calendar scope.', 'info');
      return;
    }

    const content = generateIcsContent(tasksToExport, blocksToExport, state.courses, `${state.semesterName} — Termdesk`);
    downloadIcsFile(content, `${label}.ics`);
    onMarkExported();
    onNotify(`Exported ${tasksToExport.length} deadline(s) and ${blocksToExport.length} study block(s).`);
  };

  const handleIcsFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const parsed = parseIcsFile(text);
        if (parsed.length === 0) {
          setImportError('No calendar events (VEVENT entries) were found in this .ics file.');
          setImportPreview(null);
        } else {
          setImportPreview(parsed);
          setImportCourseId(state.courses[0]?.id || '');
        }
      } catch {
        setImportError('Could not read this file. Make sure it is a valid .ics calendar export.');
        setImportPreview(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmImport = () => {
    if (!importPreview || importPreview.length === 0) return;
    const count = importPreview.length;
    onImportIcsEvents(importPreview, importCourseId, 'ics-import');
    setImportPreview(null);
    onNotify(`Imported ${count} event${count > 1 ? 's' : ''} into your planner.`);
  };

  const handleAddCourseSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    onAddCourse({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      instructor: instructor.trim() || 'TBA',
      credits: Math.max(1, Math.min(8, Number(credits) || 3)),
      color,
    });
    setCode('');
    setName('');
    setInstructor('');
    setCredits(3);
    onNotify(`Added course ${code.trim().toUpperCase()}.`);
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `termdesk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('Downloaded full JSON backup.');
  };

  const handleRestoreJsonFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as PlannerState;
        if (!Array.isArray(parsed.courses) || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.studyBlocks)) {
          throw new Error('Invalid format');
        }
        onRestoreJson(parsed);
        onNotify('Restored planner data from JSON backup.');
      } catch {
        onNotify('That file is not a valid Termdesk JSON backup.', 'info');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
          Calendar Sync & Courses
        </h1>
        <p className="mt-1 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
          Connect Google Calendar for live two-way event sync, or use standard .ics files with any calendar app.
        </p>
      </div>

      {/* LIVE GOOGLE CALENDAR SYNC */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
              Google Calendar
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
              {isGoogleConnected && googleUser
                ? `Connected as ${googleUser.displayName || googleUser.email} (${googleUser.email}). View upcoming events, import them as tasks or study sessions, and push deadlines directly to your primary calendar.`
                : 'Sign in with Google to view your real upcoming calendar events, import deadlines into Termdesk, and push exams and study blocks to Google Calendar with confirmation before every change.'}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isGoogleConnected ? (
              <>
                <button
                  type="button"
                  onClick={onRefreshGoogleEvents}
                  disabled={isLoadingGoogleEvents}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] disabled:opacity-60 dark:border-[#243041] dark:bg-[#161E2E] dark:text-[#D1D5DB] dark:hover:bg-[#1F2937]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingGoogleEvents ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={onRequestPushUnsynced}
                  disabled={totalUnsynced === 0 || isPushingGoogle}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D3FB0] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  {isPushingGoogle
                    ? 'Syncing...'
                    : totalUnsynced > 0
                      ? `Sync ${totalUnsynced} unsynced`
                      : 'All synced'}
                </button>
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E7EC] px-3 py-2 text-xs font-medium text-[#5F6B7A] hover:bg-[#F7F8FA] hover:text-[#111827] dark:border-[#243041] dark:text-[#9CA3AF] dark:hover:bg-[#1A2232]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Disconnect
                </button>
              </>
            ) : (
              <GoogleSignInButton onClick={onGoogleSignIn} disabled={isGoogleSigningIn} />
            )}
          </div>
        </div>

        {googleAuthNotice && (
          <p className="mt-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{googleAuthNotice}</p>
        )}

        {/* Authenticated Live Events List */}
        {isGoogleConnected && (
          <div className="mt-6 border-t border-[#E4E7EC] pt-5 dark:border-[#1F2937]">
            {googleEventsError && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C] dark:border-[#5E282B] dark:bg-[#34181A] dark:text-[#FCA5A5]">
                <span>{googleEventsError}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefreshGoogleEvents}
                    className="rounded border border-[#FECACA] bg-white px-2.5 py-1 font-medium text-[#B91C1C] dark:border-[#5E282B] dark:bg-[#221213] dark:text-[#FCA5A5]"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    className="rounded bg-[#B91C1C] px-2.5 py-1 font-medium text-white"
                  >
                    Reconnect
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
              <div className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                Upcoming events on your primary Google Calendar ({googleEvents.length})
              </div>
              {selectedGcalIds.size > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Course for imported events"
                    value={gcalImportCourseId}
                    onChange={(e) => setGcalImportCourseId(e.target.value)}
                    className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
                  >
                    {state.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleImportSelectedGcal}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#254EDB] px-3 py-1 text-xs font-medium text-white hover:bg-[#1D3FB0]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Import {selectedGcalIds.size} selected
                  </button>
                </div>
              )}
            </div>

            {isLoadingGoogleEvents ? (
              <div className="space-y-2.5">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-12 animate-pulse rounded-lg bg-[#F3F4F6] dark:bg-[#1A2232]"
                  />
                ))}
              </div>
            ) : googleEvents.length > 0 ? (
              <div className="max-h-80 divide-y divide-[#E4E7EC] overflow-y-auto rounded-lg border border-[#E4E7EC] dark:divide-[#1F2937] dark:border-[#1F2937]">
                {googleEvents.map((ev) => {
                  const alreadyInTermdesk = importedGcalIds.has(ev.id);
                  const checked = selectedGcalIds.has(ev.id);
                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm hover:bg-[#F9FAFB] dark:hover:bg-[#161E2E]"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          disabled={alreadyInTermdesk}
                          checked={checked}
                          onChange={() => toggleSelectGcal(ev.id)}
                          className="h-4 w-4 rounded border-[#CBD5E1] text-[#254EDB] disabled:opacity-40"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[#111827] dark:text-[#F3F4F6]">
                            {ev.summary || '(Untitled event)'}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                            <span className="font-mono tabular-nums">{formatGoogleEventWhen(ev)}</span>
                            {ev.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{ev.location}</span>
                              </>
                            )}
                            {alreadyInTermdesk && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#15803D] dark:text-[#4ADE80]">
                                  Linked in Termdesk
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </label>

                      <div className="flex shrink-0 items-center gap-1">
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open event in Google Calendar"
                            className="rounded p-1.5 text-[#5F6B7A] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onRequestDeleteGoogleEvent(ev)}
                          aria-label={`Delete ${ev.summary || 'event'} from Google Calendar`}
                          className="rounded p-1.5 text-[#5F6B7A] hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:text-[#9CA3AF] dark:hover:bg-[#34181A]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-[#E4E7EC] px-4 py-8 text-center text-xs text-[#5F6B7A] dark:border-[#1F2937] dark:text-[#9CA3AF]">
                No upcoming events found on your primary Google Calendar for the next 60 days.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Calendar Export / Import (.ics fallback) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Export */}
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
            Export to calendar (.ics)
          </h2>
          <p className="mt-1.5 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
            Download an iCalendar file with automatic reminders for Apple Calendar, Outlook, or offline backups.
          </p>

          <div className="mt-5">
            <label htmlFor="export-scope" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
              What to include
            </label>
            <select
              id="export-scope"
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#254EDB] focus:outline-none dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
            >
              <option value="all">Full schedule (all active deadlines + study blocks)</option>
              <option value="deadlines">All active deadlines & exams only</option>
              <option value="exams">Upcoming exams only</option>
              <option value="schedule">Study blocks only</option>
              {state.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  Course: {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
              {state.lastCalendarSync
                ? `Last synced ${new Date(state.lastCalendarSync).toLocaleDateString()}`
                : 'Not exported yet'}
            </span>
            <button
              type="button"
              onClick={handleExportIcs}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F7F8FA] dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6] dark:hover:bg-[#1F2937]"
            >
              <Download className="h-4 w-4" />
              Download .ics file
            </button>
          </div>
        </section>

        {/* Import */}
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
            Import calendar feed (.ics)
          </h2>
          <p className="mt-1.5 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
            Upload an .ics file exported from Canvas, Blackboard, Outlook, or Apple Calendar to turn events into priority-sorted tasks.
          </p>

          <input
            ref={icsInputRef}
            type="file"
            accept=".ics,text/calendar"
            onChange={handleIcsFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => icsInputRef.current?.click()}
            className="mt-5 flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F9FAFB] px-4 py-6 text-center transition-colors hover:border-[#254EDB] hover:bg-[#EEF2FF]/40 dark:border-[#2A3441] dark:bg-[#151D2B] dark:hover:border-[#6B8AFD]"
          >
            <FileUp className="h-5 w-5 text-[#254EDB] dark:text-[#6B8AFD]" />
            <span className="mt-2 text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
              Choose .ics file to import
            </span>
            <span className="mt-0.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
              Events are previewed before adding
            </span>
          </button>

          {importError && (
            <p className="mt-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{importError}</p>
          )}

          {importPreview && (
            <div className="mt-4 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-4 dark:border-[#243041] dark:bg-[#151D2B]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Ready to import {importPreview.length} event{importPreview.length > 1 ? 's' : ''}
                </span>
                <select
                  aria-label="Assign imported events to course"
                  value={importCourseId}
                  onChange={(e) => setImportCourseId(e.target.value)}
                  className="rounded border border-[#D1D5DB] bg-white px-2 py-1 text-xs dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
                >
                  {state.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                {importPreview.slice(0, 8).map((ev, i) => (
                  <li key={`${ev.uid}-${i}`} className="flex justify-between gap-2">
                    <span className="truncate">{ev.title}</span>
                    <span className="shrink-0 font-mono tabular-nums">{formatShortDate(ev.date)}</span>
                  </li>
                ))}
                {importPreview.length > 8 && (
                  <li className="text-[#5F6B7A]">+{importPreview.length - 8} more events</li>
                )}
              </ul>
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs font-medium text-[#374151] dark:border-[#2A3441] dark:text-[#D1D5DB]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmImport}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#254EDB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D3FB0]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Import events
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Course Manager */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
        <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]">
          Courses ({state.courses.length})
        </h2>
        <p className="mt-1 text-sm text-[#5F6B7A] dark:text-[#9CA3AF]">
          Organize assignments, exams, and study blocks by class.
        </p>

        <div className="mt-5 divide-y divide-[#E4E7EC] border-y border-[#E4E7EC] dark:divide-[#1F2937] dark:border-[#1F2937]">
          {state.courses.map((course) => {
            const palette = COURSE_COLORS[course.color] || COURSE_COLORS.slate;
            const taskCount = state.tasks.filter((t) => t.courseId === course.id && !t.completed).length;
            return (
              <div key={course.id} className="flex items-center justify-between gap-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${palette.dot}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        {course.code}
                      </span>
                      <span className="truncate text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                        {course.name}
                      </span>
                    </div>
                    <p className="text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {course.instructor} · {course.credits} credits · {taskCount} active task{taskCount !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCourse(course)}
                  aria-label={`Delete ${course.code}`}
                  className="shrink-0 rounded-lg p-1.5 text-[#9CA3AF] hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:hover:bg-[#34181A]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Add course form */}
        <form onSubmit={handleAddCourseSubmit} className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            type="text"
            required
            placeholder="Code (e.g. PHYS 102)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm uppercase md:col-span-2 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
          />
          <input
            type="text"
            required
            placeholder="Course title"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm md:col-span-4 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
          />
          <input
            type="text"
            placeholder="Instructor"
            value={instructor}
            onChange={(e) => setInstructor(e.target.value)}
            className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm md:col-span-3 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
          />
          <select
            aria-label="Course color"
            value={color}
            onChange={(e) => setColor(e.target.value as CourseColorId)}
            className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2 text-sm md:col-span-1 dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
          >
            {COLOR_KEYS.map((c) => (
              <option key={c} value={c}>
                {COURSE_COLORS[c].label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-3 py-2 text-sm font-medium text-white hover:bg-[#1D3FB0] md:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Add course
          </button>
        </form>
      </section>

      {/* Settings & Data */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
            Term preferences
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="semester-name" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Semester name
              </label>
              <input
                id="semester-name"
                type="text"
                value={state.semesterName}
                onChange={(e) => onUpdateSettings({ semesterName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
            <div>
              <label htmlFor="daily-goal" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                Daily study goal (minutes)
              </label>
              <input
                id="daily-goal"
                type="number"
                min={30}
                max={720}
                step={30}
                value={state.dailyGoalMinutes}
                onChange={(e) => onUpdateSettings({ dailyGoalMinutes: Math.max(30, Number(e.target.value) || 240) })}
                className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm tabular-nums dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleBackupJson}
              className="rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
            >
              Backup JSON
            </button>
            <input ref={jsonInputRef} type="file" accept="application/json" onChange={handleRestoreJsonFile} className="hidden" />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
            >
              Restore JSON
            </button>
            <button
              type="button"
              onClick={onRequestResetSample}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset sample data
            </button>
            <button
              type="button"
              onClick={onRequestClearAll}
              className="rounded-lg border border-[#FECACA] px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#5E282B] dark:text-[#FCA5A5] dark:hover:bg-[#34181A]"
            >
              Clear tasks & blocks
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#254EDB] dark:text-[#6B8AFD]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Calendar connection & privacy
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5F6B7A] dark:text-[#9CA3AF]">
                Google Calendar access is kept strictly in memory for your active session—tokens are never stored in browser storage, and every event created, updated, or deleted asks for your confirmation first.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
