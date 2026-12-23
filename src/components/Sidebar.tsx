import {
  CalendarDays,
  CalendarSync,
  CheckSquare,
  GraduationCap,
  LayoutGrid,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { AppView, COURSE_COLORS, Course } from '../types/planner';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  courses: Course[];
  selectedCourseFilter: string;
  onSelectCourseFilter: (courseId: string) => void;
  coursePendingCounts: Record<string, number>;
  examCount: number;
  pendingTaskCount: number;
  completedTaskCount: number;
  semesterName: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'tasks', label: 'Tasks & Deadlines', icon: CheckSquare },
  { id: 'exams', label: 'Exams & Prep', icon: GraduationCap },
  { id: 'schedule', label: 'Study Schedule', icon: CalendarDays },
  { id: 'sync', label: 'Calendar Sync', icon: CalendarSync },
];

export function Sidebar({
  activeView,
  onSelectView,
  courses,
  selectedCourseFilter,
  onSelectCourseFilter,
  coursePendingCounts,
  examCount,
  pendingTaskCount,
  completedTaskCount,
  semesterName,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const totalTasks = pendingTaskCount + completedTaskCount;
  const completionPct = totalTasks > 0 ? Math.round((completedTaskCount / totalTasks) * 100) : 0;

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F1520]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5">
        <button
          type="button"
          onClick={() => {
            onSelectView('overview');
            onSelectCourseFilter('all');
            onCloseMobile();
          }}
          className="font-display text-xl font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 dark:text-[#F3F4F6]"
        >
          Termdesk
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-[#5F6B7A] hover:bg-[#F3F4F6] lg:hidden dark:text-[#9CA3AF] dark:hover:bg-[#1F2937]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary nav */}
      <nav aria-label="Primary navigation" className="px-3 pt-2">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const count =
              item.id === 'tasks'
                ? pendingTaskCount
                : item.id === 'exams'
                  ? examCount
                  : null;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView(item.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#EEF2FF] text-[#1D3FB0] dark:bg-[#1C2847] dark:text-[#A5B8FF]'
                      : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#192231] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {count !== null && count > 0 && (
                    <span className="font-mono text-xs tabular-nums text-[#5F6B7A] dark:text-[#9CA3AF]">
                      {count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Course list */}
      <div className="mt-7 flex-1 overflow-y-auto px-3">
        <div className="flex items-center justify-between px-3 pb-2">
          <span className="text-xs font-medium text-[#5F6B7A] dark:text-[#9CA3AF]">Courses</span>
          {selectedCourseFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCourseFilter('all')}
              className="text-xs font-medium text-[#254EDB] hover:underline dark:text-[#6B8AFD]"
            >
              Show all
            </button>
          )}
        </div>
        <ul className="space-y-0.5">
          {courses.map((course) => {
            const palette = COURSE_COLORS[course.color] || COURSE_COLORS.cobalt;
            const pending = coursePendingCounts[course.id] || 0;
            const isSelected = selectedCourseFilter === course.id;
            return (
              <li key={course.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCourseFilter(isSelected ? 'all' : course.id);
                    if (activeView === 'overview' || activeView === 'sync') {
                      onSelectView('tasks');
                    }
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-[#F3F4F6] font-medium text-[#111827] dark:bg-[#192231] dark:text-[#F3F4F6]'
                      : 'text-[#4B5563] hover:bg-[#F7F8FA] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#151D2B] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${palette.dot}`} aria-hidden="true" />
                    <span className="truncate">{course.code}</span>
                  </span>
                  {pending > 0 && (
                    <span className="font-mono text-xs tabular-nums text-[#5F6B7A] dark:text-[#6B7280]">
                      {pending}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {courses.length === 0 && (
            <li className="px-3 py-2 text-xs text-[#5F6B7A] dark:text-[#6B7280]">
              No courses added yet.
            </li>
          )}
        </ul>
      </div>

      {/* Semester progress + theme footer */}
      <div className="border-t border-[#E4E7EC] px-4 py-4 dark:border-[#1F2937]">
        <div className="mb-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">{semesterName}</span>
            <span className="font-mono tabular-nums text-[#5F6B7A] dark:text-[#9CA3AF]">
              {completionPct}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEF2] dark:bg-[#1F2937]">
            <div
              className="h-full rounded-full bg-[#254EDB] transition-all duration-300 dark:bg-[#6B8AFD]"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            {completedTaskCount} of {totalTasks} tasks completed
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-[#E4E7EC] px-3 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#243041] dark:text-[#D1D5DB] dark:hover:bg-[#192231]"
        >
          <span>{theme === 'light' ? 'Dark appearance' : 'Light appearance'}</span>
          {theme === 'light' ? (
            <Moon className="h-3.5 w-3.5 text-[#5F6B7A]" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-[#FCD34D]" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E4E7EC] lg:block dark:border-[#1F2937]">
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B0F17]/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#E4E7EC] shadow-xl dark:border-[#1F2937]">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
