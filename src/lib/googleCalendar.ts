import { AcademicTask, Course, StudyBlock, TASK_TYPE_LABELS } from '../types/planner';
import { addDays, minutesToHHMM, parseDateTime, toDateKey } from '../utils/dates';
import { ParsedIcsEvent } from '../utils/ics';

const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export class CalendarApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'CalendarApiError';
    this.status = status;
  }
}

export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
  extendedProperties?: {
    private?: {
      termdeskType?: string;
      termdeskId?: string;
    };
  };
}

interface GoogleEventWritePayload {
  summary: string;
  description?: string;
  location?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  reminders?: {
    useDefault: boolean;
    overrides?: { method: 'popup'; minutes: number }[];
  };
  extendedProperties?: {
    private: {
      termdeskType: 'task' | 'study';
      termdeskId: string;
    };
  };
}

function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.ok) {
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
  let detail = `Google Calendar request failed (${res.status}).`;
  try {
    const body = await res.json();
    if (body?.error?.message) {
      detail = body.error.message;
    }
  } catch {
    // keep default message
  }
  throw new CalendarApiError(detail, res.status);
}

export async function fetchUpcomingGoogleEvents(
  accessToken: string,
  daysPast = 3,
  daysAhead = 60
): Promise<GoogleCalendarEvent[]> {
  const timeMin = addDays(new Date(), -daysPast).toISOString();
  const timeMax = addDays(new Date(), daysAhead).toISOString();
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin,
    timeMax,
    maxResults: '100',
  });

  const res = await fetch(`${CALENDAR_BASE}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await handleResponse<{ items?: GoogleCalendarEvent[] }>(res);
  return data.items || [];
}

export function buildTaskEventPayload(
  task: AcademicTask,
  course?: Course
): GoogleEventWritePayload {
  const tz = getLocalTimeZone();
  const due = parseDateTime(task.dueDate, task.dueTime || '23:59');
  const durationMin = task.type === 'exam' ? Math.max(60, task.estimatedMinutes || 120) : 45;
  const start = task.type === 'exam' ? due : new Date(due.getTime() - durationMin * 60000);
  const end = task.type === 'exam' ? new Date(due.getTime() + durationMin * 60000) : due;

  const prefix = course ? `[${course.code}] ` : '';
  const summary = `${prefix}${task.title}${task.type === 'exam' ? ' (Exam)' : ''}`;
  const description = [
    `${TASK_TYPE_LABELS[task.type]}${course ? ` — ${course.name}` : ''}`,
    task.gradeWeight > 0 ? `Grade weight: ${task.gradeWeight}%` : '',
    task.notes ? `\n${task.notes}` : '',
    '\nSynced from Termdesk',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    summary,
    description,
    location: task.location || undefined,
    start: { dateTime: start.toISOString(), timeZone: tz },
    end: { dateTime: end.toISOString(), timeZone: tz },
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: task.type === 'exam' ? 24 * 60 : 180 }],
    },
    extendedProperties: {
      private: {
        termdeskType: 'task',
        termdeskId: task.id,
      },
    },
  };
}

export function buildStudyBlockEventPayload(
  block: StudyBlock,
  course?: Course
): GoogleEventWritePayload {
  const tz = getLocalTimeZone();
  const start = parseDateTime(block.date, minutesToHHMM(block.startMinutes));
  const end = new Date(start.getTime() + block.durationMinutes * 60000);
  const prefix = course ? `[${course.code} Study] ` : '[Study] ';

  return {
    summary: `${prefix}${block.title}`,
    description: [block.notes || '', 'Scheduled in Termdesk'].filter(Boolean).join('\n\n'),
    start: { dateTime: start.toISOString(), timeZone: tz },
    end: { dateTime: end.toISOString(), timeZone: tz },
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: 15 }],
    },
    extendedProperties: {
      private: {
        termdeskType: 'study',
        termdeskId: block.id,
      },
    },
  };
}

export async function createGoogleEvent(
  accessToken: string,
  payload: GoogleEventWritePayload
): Promise<GoogleCalendarEvent> {
  const res = await fetch(CALENDAR_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return handleResponse<GoogleCalendarEvent>(res);
}

export async function updateGoogleEvent(
  accessToken: string,
  eventId: string,
  payload: GoogleEventWritePayload
): Promise<GoogleCalendarEvent> {
  const res = await fetch(`${CALENDAR_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return handleResponse<GoogleCalendarEvent>(res);
}

export async function deleteGoogleEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404 || res.status === 410) return;
  await handleResponse<void>(res);
}

export function getGoogleEventDateKey(event: GoogleCalendarEvent): string | null {
  if (event.start?.date) return event.start.date;
  if (event.start?.dateTime) {
    const dt = new Date(event.start.dateTime);
    if (!Number.isNaN(dt.getTime())) return toDateKey(dt);
  }
  return null;
}

export function getGoogleEventStartMinutes(event: GoogleCalendarEvent): number {
  if (event.start?.dateTime) {
    const dt = new Date(event.start.dateTime);
    if (!Number.isNaN(dt.getTime())) return dt.getHours() * 60 + dt.getMinutes();
  }
  return 9 * 60;
}

export function googleEventToParsedEvent(event: GoogleCalendarEvent): ParsedIcsEvent | null {
  const title = event.summary?.trim();
  if (!title) return null;

  let startDate: Date | null = null;
  let durationMinutes = 60;

  if (event.start?.dateTime) {
    startDate = new Date(event.start.dateTime);
    if (event.end?.dateTime) {
      const endDate = new Date(event.end.dateTime);
      const diff = Math.round((endDate.getTime() - startDate.getTime()) / 60000);
      if (diff >= 15 && diff <= 720) durationMinutes = diff;
    }
  } else if (event.start?.date) {
    const [y, m, d] = event.start.date.split('-').map(Number);
    startDate = new Date(y, (m || 1) - 1, d || 1, 23, 59, 0);
  }

  if (!startDate || Number.isNaN(startDate.getTime())) return null;

  const lower = title.toLowerCase();
  let suggestedType: ParsedIcsEvent['suggestedType'] = 'assignment';
  if (/(exam|midterm|final|quiz|test)\b/.test(lower)) suggestedType = 'exam';
  else if (/(study|review|prep|revision|session)\b/.test(lower)) suggestedType = 'study';
  else if (/(project|presentation|capstone|demo|paper)\b/.test(lower)) suggestedType = 'project';
  else if (/(read|reading|chapter|lecture)\b/.test(lower)) suggestedType = 'reading';

  return {
    uid: event.id,
    title,
    date: toDateKey(startDate),
    startTime: `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`,
    durationMinutes,
    description: event.description || '',
    location: event.location,
    suggestedType,
  };
}
