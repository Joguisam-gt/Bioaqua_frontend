import { Link } from 'react-router';

import type { PostSummary } from '~/api/queries/blog';
import { formatDate } from '~/lib/format';

export function PostCard({ post }: { post: PostSummary }) {
  return (
    <article className="relative flex flex-col overflow-hidden border border-line bg-surface">
      <div className="aspect-16/9 w-full bg-linear-to-br from-[#e8dfcf] to-[#c9b48f]">
        {post.coverImageUrl && (
          <img
            src={post.coverImageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        )}
      </div>
      <div className="flex flex-col gap-2 p-5">
        <p className="eyebrow text-muted">
          {[post.tags?.[0], post.readingMinutes ? `${post.readingMinutes} min de lectura` : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <h3 className="font-display text-2xl leading-tight font-medium">
          <Link to={`/blog/${post.slug}`} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        {post.excerpt && <p className="text-muted">{post.excerpt}</p>}
        {post.publishedAt && (
          <p className="text-sm text-muted">
            <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          </p>
        )}
      </div>
    </article>
  );
}
