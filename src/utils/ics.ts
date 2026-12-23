import { AcademicTask, Course, StudyBlock, TASK_TYPE_LABELS } from '../types/planner';
import { minutesToHHMM, parseDateTime, toDateKey } from './dates';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function formatIcsLocalDateTime(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}`;
}

function formatIcsUtcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function generateIcsContent(
  tasks: AcademicTask[],
  studyBlocks: StudyBlock[],
  courses: Course[],
  calendarName = 'Termdesk Academic Planner'
): string {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const dtStamp = formatIcsUtcStamp(new Date());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Termdesk//Academic Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const task of tasks) {
    const course = courseMap.get(task.courseId);
    const start = parseDateTime(task.dueDate, task.dueTime || '23:59');
    const durationMin = task.type === 'exam' ? Math.max(60, task.estimatedMinutes || 120) : 45;
    // Exams start at the listed time; assignment deadlines represent the due block ending at dueTime
    const eventStart =
      task.type === 'exam' ? start : new Date(start.getTime() - durationMin * 60 * 1000);
    const eventEnd =
      task.type === 'exam' ? new Date(start.getTime() + durationMin * 60 * 1000) : start;

    const prefix = course ? `[${course.code}] ` : '';
    const summary = `${prefix}${task.title}${task.type === 'exam' ? ' (Exam)' : ''}`;
    const descLines = [
      `${TASK_TYPE_LABELS[task.type]}${course ? ` — ${course.name}` : ''}`,
      task.gradeWeight > 0 ? `Grade weight: ${task.gradeWeight}%` : '',
      task.notes ? `\n${task.notes}` : '',
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:termdesk-task-${task.id}@termdesk.local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${formatIcsLocalDateTime(eventStart)}`);
    lines.push(`DTEND:${formatIcsLocalDateTime(eventEnd)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (descLines.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descLines.join('\n'))}`);
    }
    if (task.location) {
      lines.push(`LOCATION:${escapeIcsText(task.location)}`);
    }
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`TRIGGER:${task.type === 'exam' ? '-P1D' : '-PT3H'}`);
    lines.push(`DESCRIPTION:${escapeIcsText(`Upcoming: ${summary}`)}`);
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }

  for (const block of studyBlocks) {
    const course = courseMap.get(block.courseId);
    const start = parseDateTime(block.date, minutesToHHMM(block.startMinutes));
    const end = new Date(start.getTime() + block.durationMinutes * 60 * 1000);
    const prefix = course ? `[${course.code} Study] ` : '[Study] ';

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:termdesk-block-${block.id}@termdesk.local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${formatIcsLocalDateTime(start)}`);
    lines.push(`DTEND:${formatIcsLocalDateTime(end)}`);
    lines.push(`SUMMARY:${escapeIcsText(`${prefix}${block.title}`)}`);
    if (block.notes) {
      lines.push(`DESCRIPTION:${escapeIcsText(block.notes)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(content: string, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.ics') ? filename : `${filename}.ics`;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildGoogleCalendarTemplateUrl(task: AcademicTask, course?: Course): string {
  const start = parseDateTime(task.dueDate, task.dueTime || '23:59');
  const durationMin = task.type === 'exam' ? Math.max(60, task.estimatedMinutes || 120) : 60;
  const eventStart =
    task.type === 'exam' ? start : new Date(start.getTime() - durationMin * 60 * 1000);
  const eventEnd =
    task.type === 'exam' ? new Date(start.getTime() + durationMin * 60 * 1000) : start;

  const title = `${course ? `[${course.code}] ` : ''}${task.title}`;
  const details = [
    `${TASK_TYPE_LABELS[task.type]}${course ? ` · ${course.name}` : ''}`,
    task.gradeWeight > 0 ? `Grade weight: ${task.gradeWeight}%` : '',
    task.notes || '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatIcsLocalDateTime(eventStart)}/${formatIcsLocalDateTime(eventEnd)}`,
    details,
  });
  if (task.location) {
    params.set('location', task.location);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export interface ParsedIcsEvent {
  uid: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMinutes: number;
  description: string;
  location?: string;
  suggestedType: 'exam' | 'assignment' | 'project' | 'reading' | 'study';
}

function parseIcsDateValue(raw: string): { date: Date; isAllDay: boolean } | null {
  const clean = raw.trim();
  // YYYYMMDD
  if (/^\d{8}$/.test(clean)) {
    const y = Number(clean.slice(0, 4));
    const m = Number(clean.slice(4, 6));
    const d = Number(clean.slice(6, 8));
    return { date: new Date(y, m - 1, d, 23, 59, 0), isAllDay: true };
  }
  // YYYYMMDDTHHMMSS(Z)
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!match) return null;
  const [, ys, ms, ds, hhs, mms, sss, isUtc] = match;
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  const hh = Number(hhs);
  const mm = Number(mms);
  const ss = Number(sss || '0');
  if (isUtc) {
    return { date: new Date(Date.UTC(y, m - 1, d, hh, mm, ss)), isAllDay: false };
  }
  return { date: new Date(y, m - 1, d, hh, mm, ss), isAllDay: false };
}

function classifyEventType(title: string): ParsedIcsEvent['suggestedType'] {
  const lower = title.toLowerCase();
  if (/(exam|midterm|final|quiz|test)\b/.test(lower)) return 'exam';
  if (/(study|review|prep|revision|session)\b/.test(lower)) return 'study';
  if (/(project|presentation|capstone|demo|paper)\b/.test(lower)) return 'project';
  if (/(read|reading|chapter|lecture)\b/.test(lower)) return 'reading';
  return 'assignment';
}

export function parseIcsFile(rawText: string): ParsedIcsEvent[] {
  // Unfold RFC 5545 folded lines (CRLF/LF followed by space or tab)
  const unfolded = rawText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events: ParsedIcsEvent[] = [];
  let inEvent = false;
  let current: Record<string, string> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      if (inEvent && current.SUMMARY && current.DTSTART) {
        const startParsed = parseIcsDateValue(current.DTSTART);
        if (startParsed) {
          const endParsed = current.DTEND ? parseIcsDateValue(current.DTEND) : null;
          let durationMinutes = 60;
          if (endParsed && !startParsed.isAllDay) {
            const diff = Math.round((endParsed.date.getTime() - startParsed.date.getTime()) / 60000);
            if (diff >= 15 && diff <= 720) durationMinutes = diff;
          }
          const title = unescapeIcsText(current.SUMMARY).trim();
          const hh = String(startParsed.date.getHours()).padStart(2, '0');
          const mm = String(startParsed.date.getMinutes()).padStart(2, '0');
          events.push({
            uid: current.UID || `${Date.now()}-${events.length}`,
            title,
            date: toDateKey(startParsed.date),
            startTime: `${hh}:${mm}`,
            durationMinutes,
            description: current.DESCRIPTION ? unescapeIcsText(current.DESCRIPTION) : '',
            location: current.LOCATION ? unescapeIcsText(current.LOCATION) : undefined,
            suggestedType: classifyEventType(title),
          });
        }
      }
      inEvent = false;
      current = {};
      continue;
    }

    if (!inEvent) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx);
    const valPart = line.slice(colonIdx + 1);
    const baseKey = keyPart.split(';')[0].toUpperCase();
    if (!current[baseKey]) {
      current[baseKey] = valPart;
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}
