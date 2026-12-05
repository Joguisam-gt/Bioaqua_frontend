import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type { BlogFilters } from '~/lib/filters';

export type PostSummary = components['schemas']['PostSummary'];
export type Post = components['schemas']['Post'];
export type TagCount = { tag?: string; total?: number };

export const POSTS_PAGE_SIZE = 9;

type Api = typeof api;

export async function fetchPosts(
  filters: Partial<BlogFilters> & { limit?: number },
  client: Api = api,
): Promise<Paginated<PostSummary>> {
  return unwrapPaginated<PostSummary>(
    await client.GET('/api/v1/blog/posts', {
      params: {
        query: {
          tag: filters.tag,
          page: filters.page ?? 1,
          limit: filters.limit ?? POSTS_PAGE_SIZE,
        },
      },
    }),
  );
}

export async function fetchPost(slug: string, client: Api = api): Promise<Post> {
  return unwrap<Post>(
    await client.GET('/api/v1/blog/posts/{slug}', { params: { path: { slug } } }),
  );
}

export async function fetchTags(client: Api = api): Promise<TagCount[]> {
  return unwrap<TagCount[]>(await client.GET('/api/v1/blog/tags'));
}

export const blogKeys = {
  all: ['blog'] as const,
  tags: () => [...blogKeys.all, 'tags'] as const,
  posts: (filters: object) => [...blogKeys.all, 'posts', filters] as const,
  post: (slug: string) => [...blogKeys.all, 'post', slug] as const,
};

export const tagsQuery = () =>
  queryOptions({ queryKey: blogKeys.tags(), queryFn: () => fetchTags() });

export const postsQuery = (filters: Partial<BlogFilters> & { limit?: number }) =>
  queryOptions({
    queryKey: blogKeys.posts(filters),
    queryFn: () => fetchPosts(filters),
    placeholderData: keepPreviousData,
  });

export const postQuery = (slug: string) =>
  queryOptions({ queryKey: blogKeys.post(slug), queryFn: () => fetchPost(slug) });
