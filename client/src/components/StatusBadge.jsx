const VARIANT_STYLES = {
  // Service health
  healthy: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  critical: 'bg-rose-500/15 text-rose-300 border-rose-500/35',

  // Environments
  development: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  staging: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
  production: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',

  // Deployment outcomes
  SUCCESS: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  FAILED: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  ROLLED_BACK: 'bg-amber-500/15 text-amber-300 border-amber-500/35',

  // Incident severity
  LOW: 'bg-slate-500/20 text-slate-300 border-slate-500/35',
  MEDIUM: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  HIGH: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  CRITICAL: 'bg-rose-500/20 text-rose-300 border-rose-500/45',

  // Incident status
  OPEN: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  INVESTIGATING: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  RESOLVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',

  // Inactive
  inactive: 'bg-slate-700/40 text-slate-400 border-slate-600/40',
};

export default function StatusBadge({ value, label = null }) {
  const style = VARIANT_STYLES[value] || 'bg-navy-700 text-slate-300 border-navy-600';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${style}`}
    >
      {label || String(value || '').replace(/_/g, ' ')}
    </span>
  );
}
