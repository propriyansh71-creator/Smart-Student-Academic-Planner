export type TaskType = 'assignment' | 'exam' | 'project' | 'reading';

export type ManualPriority = 'auto' | 'critical' | 'high' | 'medium' | 'low';

export type PriorityTier = 'Critical' | 'High' | 'Medium' | 'Low';

export type SortMode = 'smart' | 'due' | 'weight' | 'effort' | 'course';

export type AppView = 'overview' | 'tasks' | 'exams' | 'schedule' | 'sync';

export type CourseColorId = 'cobalt' | 'teal' | 'amber' | 'rose' | 'slate' | 'emerald' | 'violet';

export interface Course {
  id: string;
  code: string;
  name: string;
  instructor: string;
  credits: number;
  color: CourseColorId;
}

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface AcademicTask {
  id: string;
  title: string;
  courseId: string;
  type: TaskType;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM (24h)
  estimatedMinutes: number;
  gradeWeight: number; // 0-100 (% of final grade)
  manualPriority: ManualPriority;
  completed: boolean;
  completedAt?: string;
  notes: string;
  location?: string; // room number / submission portal
  subtasks: SubTask[];
  loggedMinutes: number;
  source?: 'manual' | 'ics-import' | 'google-calendar';
  googleEventId?: string;
  googleSyncedAt?: string;
}

export interface StudyBlock {
  id: string;
  title: string;
  courseId: string;
  linkedTaskId?: string;
  date: string; // YYYY-MM-DD
  startMinutes: number; // minutes since midnight (e.g. 540 = 09:00)
  durationMinutes: number; // e.g. 60, 90, 120
  completed: boolean;
  notes?: string;
  googleEventId?: string;
  googleSyncedAt?: string;
}

export interface PriorityResult {
  score: number; // 0 - 100
  tier: PriorityTier;
  reason: string;
  urgencyPoints: number;
  impactPoints: number;
  effortPoints: number;
}

export interface PlannerState {
  courses: Course[];
  tasks: AcademicTask[];
  studyBlocks: StudyBlock[];
  dailyGoalMinutes: number;
  semesterName: string;
  lastCalendarSync?: string;
}

export const COURSE_COLORS: Record<
  CourseColorId,
  {
    label: string;
    dot: string;
    softBg: string;
    softText: string;
    border: string;
  }
> = {
  cobalt: {
    label: 'Cobalt',
    dot: 'bg-[#254EDB] dark:bg-[#6B8AFD]',
    softBg: 'bg-[#EEF2FF] dark:bg-[#1E2949]',
    softText: 'text-[#1D3FB0] dark:text-[#A5B8FF]',
    border: 'border-[#C7D4FE] dark:border-[#34467D]',
  },
  teal: {
    label: 'Teal',
    dot: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    softBg: 'bg-[#F0FDFA] dark:bg-[#132C2A]',
    softText: 'text-[#0F766E] dark:text-[#7CE8DC]',
    border: 'border-[#99F6E4] dark:border-[#1E504B]',
  },
  amber: {
    label: 'Amber',
    dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
    softBg: 'bg-[#FFFBEB] dark:bg-[#312412]',
    softText: 'text-[#B45309] dark:text-[#FCD34D]',
    border: 'border-[#FDE68A] dark:border-[#593E18]',
  },
  rose: {
    label: 'Crimson',
    dot: 'bg-[#DC2626] dark:bg-[#F87171]',
    softBg: 'bg-[#FEF2F2] dark:bg-[#34181A]',
    softText: 'text-[#B91C1C] dark:text-[#FCA5A5]',
    border: 'border-[#FECACA] dark:border-[#5E282B]',
  },
  emerald: {
    label: 'Forest',
    dot: 'bg-[#15803D] dark:bg-[#4ADE80]',
    softBg: 'bg-[#F0FDF4] dark:bg-[#14291E]',
    softText: 'text-[#166534] dark:text-[#86EFAC]',
    border: 'border-[#BBF7D0] dark:border-[#214C34]',
  },
  violet: {
    label: 'Plum',
    dot: 'bg-[#6D28D9] dark:bg-[#A78BFA]',
    softBg: 'bg-[#F5F3FF] dark:bg-[#241B3B]',
    softText: 'text-[#5B21B6] dark:text-[#C4B5FD]',
    border: 'border-[#DDD6FE] dark:border-[#42316B]',
  },
  slate: {
    label: 'Slate',
    dot: 'bg-[#475569] dark:bg-[#94A3B8]',
    softBg: 'bg-[#F1F5F9] dark:bg-[#1E2532]',
    softText: 'text-[#334155] dark:text-[#CBD5E1]',
    border: 'border-[#CBD5E1] dark:border-[#374151]',
  },
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  assignment: 'Assignment',
  exam: 'Exam',
  project: 'Project',
  reading: 'Reading',
};
