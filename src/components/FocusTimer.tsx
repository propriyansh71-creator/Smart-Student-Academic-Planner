import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface FocusSessionTarget {
  title: string;
  taskId?: string;
  courseCode?: string;
  suggestedMinutes?: number;
}

interface FocusTimerProps {
  target: FocusSessionTarget | null;
  onClose: () => void;
  onLogMinutes: (taskId: string | undefined, minutes: number) => void;
}

const PRESETS = [
  { id: 'focus', label: '25 min', minutes: 25 },
  { id: 'deep', label: '50 min', minutes: 50 },
  { id: 'break', label: '5 min', minutes: 5 },
] as const;

export function FocusTimer({ target, onClose, onLogMinutes }: FocusTimerProps) {
  const [selectedPreset, setSelectedPreset] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);

  useEffect(() => {
    if (!target) return;
    const mins = target.suggestedMinutes === 50 ? 50 : 25;
    setSelectedPreset(mins);
    setSecondsLeft(mins * 60);
    setRunning(false);
  }, [target]);

  useEffect(() => {
    if (!running || !target) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (selectedPreset >= 15) {
            onLogMinutes(target.taskId, selectedPreset);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, target, selectedPreset, onLogMinutes]);

  if (!target) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const elapsedMinutes = Math.floor((selectedPreset * 60 - secondsLeft) / 60);
  const progress = Math.min(100, Math.round(((selectedPreset * 60 - secondsLeft) / (selectedPreset * 60)) * 100));

  const switchPreset = (minutes: number) => {
    setRunning(false);
    setSelectedPreset(minutes);
    setSecondsLeft(minutes * 60);
  };

  return (
    <div
      className="fixed bottom-5 left-5 z-40 w-[310px] rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-xl dark:border-[#2A3441] dark:bg-[#111827]"
      role="region"
      aria-label="Study focus timer"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-[#5F6B7A] dark:text-[#9CA3AF]">
            <Timer className="h-3.5 w-3.5 text-[#254EDB] dark:text-[#6B8AFD]" />
            <span>{target.courseCode ? `${target.courseCode} · Focus session` : 'Focus session'}</span>
          </div>
          <p className="mt-0.5 truncate text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
            {target.title}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close focus timer"
          className="rounded-lg p-1 text-[#5F6B7A] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937] dark:hover:text-[#F3F4F6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Presets */}
      <div className="mt-3 flex items-center gap-1 rounded-lg bg-[#F3F4F6] p-1 dark:bg-[#1A2232]">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => switchPreset(p.minutes)}
            className={`flex-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors ${
              selectedPreset === p.minutes
                ? 'bg-white text-[#111827] shadow-sm dark:bg-[#273244] dark:text-[#F3F4F6]'
                : 'text-[#5F6B7A] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Countdown */}
      <div className="mt-4 flex items-end justify-between">
        <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#111827] dark:text-[#F3F4F6]">
          {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(selectedPreset * 60);
            }}
            aria-label="Reset timer"
            className="rounded-lg border border-[#E4E7EC] p-2 text-[#5F6B7A] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] dark:border-[#2A3441] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937] dark:hover:text-[#F3F4F6]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#254EDB] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D3FB0] dark:bg-[#4F73F6] dark:hover:bg-[#3E63EA]"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{running ? 'Pause' : secondsLeft === 0 ? 'Done' : 'Start'}</span>
          </button>
        </div>
      </div>

      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#ECEEF2] dark:bg-[#1F2937]">
        <div
          className="h-full rounded-full bg-[#254EDB] transition-all duration-300 dark:bg-[#6B8AFD]"
          style={{ width: `${progress}%` }}
        />
      </div>

      {elapsedMinutes > 0 && target.taskId && (
        <button
          type="button"
          onClick={() => {
            onLogMinutes(target.taskId, elapsedMinutes);
            setRunning(false);
            setSecondsLeft(selectedPreset * 60);
          }}
          className="mt-3 w-full rounded-lg border border-[#E4E7EC] py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F7F8FA] dark:border-[#2A3441] dark:text-[#D1D5DB] dark:hover:bg-[#1A2232]"
        >
          Log {elapsedMinutes} min to task
        </button>
      )}
    </div>
  );
}
