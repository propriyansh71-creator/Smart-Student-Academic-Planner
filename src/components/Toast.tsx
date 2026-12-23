import { CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  kind?: 'success' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 text-sm text-[#111827] shadow-lg dark:border-[#2A3441] dark:bg-[#161E2E] dark:text-[#F3F4F6]"
    >
      {toast.kind === 'info' ? (
        <Info className="h-4 w-4 shrink-0 text-[#254EDB] dark:text-[#6B8AFD]" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#4ADE80]" />
      )}
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 shrink-0 rounded p-1 text-[#5F6B7A] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2937] dark:hover:text-[#F3F4F6]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
