import type { PostStatus } from '~/api/queries/admin/blog';
import { cn } from '~/lib/utils';

export function StatusBadge({ status }: { status: PostStatus | undefined }) {
  const published = status === 'PUBLICADO';
  return (
    <span
      className={cn(
        'inline-block border px-2 py-0.5 text-xs uppercase tracking-wide-nav',
        published ? 'border-success text-success' : 'border-input text-muted',
      )}
    >
      {published ? 'Publicado' : 'Borrador'}
    </span>
  );
}
