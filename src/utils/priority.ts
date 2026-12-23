import { AcademicTask, PriorityResult, PriorityTier, SortMode } from '../types/planner';
import { getCalendarDayDiff, parseDateTime } from './dates';

/**
 * Transparent academic priority scoring algorithm (0–100):
 * - Urgency (0–52 pts): based on days remaining until due date
 * - Impact (0–32 pts): based on grade weight % and task type (exams/projects weighted higher)
 * - Effort (0–16 pts): longer tasks need earlier runway
 * Manual overrides clamp the final score into the chosen tier while preserving tie-break order.
 */
export function calculatePriority(task: AcademicTask): PriorityResult {
  if (task.completed) {
    return {
      score: 0,
      tier: 'Low',
      reason: 'Completed',
      urgencyPoints: 0,
      impactPoints: 0,
      effortPoints: 0,
    };
  }

  const dayDiff = getCalendarDayDiff(task.dueDate);

  let urgencyPoints = 4;
  let urgencyNote = `Due in ${dayDiff}d`;
  if (dayDiff < 0) {
    urgencyPoints = 52;
    urgencyNote = `${Math.abs(dayDiff)}d overdue`;
  } else if (dayDiff === 0) {
    urgencyPoints = 48;
    urgencyNote = 'Due today';
  } else if (dayDiff === 1) {
    urgencyPoints = 43;
    urgencyNote = 'Due tomorrow';
  } else if (dayDiff <= 3) {
    urgencyPoints = 35;
    urgencyNote = `Due in ${dayDiff}d`;
  } else if (dayDiff <= 7) {
    urgencyPoints = 25;
    urgencyNote = `Due in ${dayDiff}d`;
  } else if (dayDiff <= 14) {
    urgencyPoints = 15;
    urgencyNote = `Due in ${dayDiff}d`;
  } else if (dayDiff <= 28) {
    urgencyPoints = 8;
    urgencyNote = `Due in ${dayDiff}d`;
  }

  const typeBonus =
    task.type === 'exam' ? 12 : task.type === 'project' ? 8 : task.type === 'assignment' ? 4 : 1;
  const weightPoints = Math.min(20, Math.round((task.gradeWeight || 0) * 0.65));
  const impactPoints = Math.min(32, typeBonus + weightPoints);

  const estHours = (task.estimatedMinutes || 30) / 60;
  const remainingRatio =
    task.subtasks.length > 0
      ? task.subtasks.filter((s) => !s.completed).length / task.subtasks.length
      : 1;
  const effortPoints = Math.min(16, Math.round(estHours * remainingRatio * 2.5));

  let score = Math.max(1, Math.min(100, urgencyPoints + impactPoints + effortPoints));
  let reasonParts: string[] = [urgencyNote];
  if (task.gradeWeight > 0) {
    reasonParts.push(`${task.gradeWeight}% of grade`);
  } else if (task.type === 'exam') {
    reasonParts.push('Exam prep');
  } else if (task.estimatedMinutes >= 120) {
    reasonParts.push(`${Math.round(task.estimatedMinutes / 60)}h est.`);
  }

  if (task.manualPriority !== 'auto') {
    const manualRanges: Record<Exclude<AcademicTask['manualPriority'], 'auto'>, [number, number, string]> = {
      critical: [85, 100, 'Pinned critical'],
      high: [65, 84, 'Pinned high'],
      medium: [40, 64, 'Pinned medium'],
      low: [10, 39, 'Pinned low'],
    };
    const [min, max, label] = manualRanges[task.manualPriority];
    score = Math.round(min + ((score / 100) * (max - min)));
    reasonParts = [label, urgencyNote];
  }

  let tier: PriorityTier = 'Low';
  if (score >= 76) tier = 'Critical';
  else if (score >= 56) tier = 'High';
  else if (score >= 34) tier = 'Medium';

  return {
    score,
    tier,
    reason: reasonParts.join(' · '),
    urgencyPoints,
    impactPoints,
    effortPoints,
  };
}

export function sortTasks(
  tasks: AcademicTask[],
  sortMode: SortMode,
  courseCodeById: Record<string, string> = {}
): AcademicTask[] {
  return [...tasks].sort((a, b) => {
    // Always keep completed items below active items when mixed
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    if (sortMode === 'smart') {
      const pa = calculatePriority(a).score;
      const pb = calculatePriority(b).score;
      if (pb !== pa) return pb - pa;
      return parseDateTime(a.dueDate, a.dueTime).getTime() - parseDateTime(b.dueDate, b.dueTime).getTime();
    }

    if (sortMode === 'due') {
      return parseDateTime(a.dueDate, a.dueTime).getTime() - parseDateTime(b.dueDate, b.dueTime).getTime();
    }

    if (sortMode === 'weight') {
      if (b.gradeWeight !== a.gradeWeight) return b.gradeWeight - a.gradeWeight;
      return parseDateTime(a.dueDate, a.dueTime).getTime() - parseDateTime(b.dueDate, b.dueTime).getTime();
    }

    if (sortMode === 'effort') {
      if (b.estimatedMinutes !== a.estimatedMinutes) return b.estimatedMinutes - a.estimatedMinutes;
      return parseDateTime(a.dueDate, a.dueTime).getTime() - parseDateTime(b.dueDate, b.dueTime).getTime();
    }

    if (sortMode === 'course') {
      const ca = courseCodeById[a.courseId] || '';
      const cb = courseCodeById[b.courseId] || '';
      if (ca !== cb) return ca.localeCompare(cb);
      return parseDateTime(a.dueDate, a.dueTime).getTime() - parseDateTime(b.dueDate, b.dueTime).getTime();
    }

    return 0;
  });
}

export function getPriorityTierStyles(tier: PriorityTier): {
  text: string;
  dot: string;
  bar: string;
} {
  switch (tier) {
    case 'Critical':
      return {
        text: 'text-[#B91C1C] dark:text-[#FCA5A5]',
        dot: 'bg-[#DC2626] dark:bg-[#F87171]',
        bar: 'bg-[#DC2626] dark:bg-[#F87171]',
      };
    case 'High':
      return {
        text: 'text-[#B45309] dark:text-[#FCD34D]',
        dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
        bar: 'bg-[#D97706] dark:bg-[#F59E0B]',
      };
    case 'Medium':
      return {
        text: 'text-[#1D3FB0] dark:text-[#93ADFF]',
        dot: 'bg-[#254EDB] dark:bg-[#6B8AFD]',
        bar: 'bg-[#254EDB] dark:bg-[#6B8AFD]',
      };
    default:
      return {
        text: 'text-[#5F6B7A] dark:text-[#9CA3AF]',
        dot: 'bg-[#94A3B8] dark:bg-[#64748B]',
        bar: 'bg-[#94A3B8] dark:bg-[#64748B]',
      };
  }
}
