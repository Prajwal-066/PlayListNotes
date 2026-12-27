const STATUS_STYLES = {
  QUEUED: {
    label: 'Queued',
    textClasses: 'text-muted-foreground',
    dotClasses: 'bg-muted-foreground/50',
  },
  RUNNING: {
    label: 'Running',
    textClasses: 'text-primary',
    dotClasses: 'bg-primary animate-pulse',
  },
  DONE: {
    label: 'Ready',
    textClasses: 'text-foreground',
    dotClasses: 'bg-[#2f6f4e] dark:bg-[#5eb886]',
  },
  FAILED: {
    label: 'Failed',
    textClasses: 'text-destructive',
    dotClasses: 'bg-destructive',
  },
};

export function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.QUEUED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-wide ${config.textClasses}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full shrink-0 ${config.dotClasses}`}
      />
      {config.label}
    </span>
  );
}
