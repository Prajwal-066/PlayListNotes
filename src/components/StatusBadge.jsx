import { Badge } from '@/components/ui/badge';

const STATUS_STYLES = {
  QUEUED: {
    label: 'Queued',
    classes: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    dotClasses: 'bg-slate-400 dark:bg-slate-500',
  },
  RUNNING: {
    label: 'Running',
    classes: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    dotClasses: 'bg-blue-500 animate-pulse',
  },
  DONE: {
    label: 'Done',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    dotClasses: 'bg-emerald-500',
  },
  FAILED: {
    label: 'Failed',
    classes: 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300',
    dotClasses: 'bg-red-500',
  },
};

export function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.QUEUED;

  return (
    <Badge
      variant="outline"
      className={config.classes}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${config.dotClasses}`}
      />
      {config.label}
    </Badge>
  );
}
