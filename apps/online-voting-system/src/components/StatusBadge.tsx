import { cn } from '@project/components/lib/utils';

const styles: Record<string, string> = {
  Draft: 'bg-muted text-muted-foreground',
  Active: 'bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]',
  Closed: 'bg-[hsl(var(--warning)/0.14)] text-[hsl(var(--warning))]',
  Declared: 'bg-secondary text-secondary-foreground',
  Pending: 'bg-[hsl(var(--warning)/0.14)] text-[hsl(var(--warning))]',
  Approved: 'bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]',
  Rejected: 'bg-destructive/10 text-destructive',
};

export default function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', styles[status] ?? styles.Draft, className)}>
      {status}
    </span>
  );
}
