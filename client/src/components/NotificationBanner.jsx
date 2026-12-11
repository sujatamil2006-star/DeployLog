import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function NotificationBanner({ type = 'error', message, onClose }) {
  if (!message) return null;

  const isSuccess = type === 'success';
  const styles = isSuccess
    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
    : 'bg-rose-500/10 border-rose-500/40 text-rose-200';

  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${styles}`}>
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="opacity-75 hover:opacity-100 transition-opacity"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
