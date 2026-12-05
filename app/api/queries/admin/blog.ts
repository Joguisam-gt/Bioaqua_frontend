import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type { PostCreateBody, PostUpdateBody } from '~/lib/schemas/blog';

export type PostStatus = components['schemas']['PostStatus'];
export type AdminPostSummary = components['schemas']['AdminPostSummary'];
export type AdminPost = components['schemas']['AdminPost'];

export type PostAdminFilters = { status?: PostStatus; q?: string; page: number };

export const adminBlogKeys = {
  all: ['admin', 'blog'] as const,
  posts: (filters: object) => [...adminBlogKeys.all, 'posts', filters] as const,
  postsAll: () => [...adminBlogKeys.all, 'posts'] as const,
  post: (id: string) => [...adminBlogKeys.all, 'post', id] as const,
};

export async function fetchAdminPosts(
  filters: PostAdminFilters & { limit?: number },
): Promise<Paginated<AdminPostSummary>> {
  return unwrapPaginated<AdminPostSummary>(
    await api.GET('/api/v1/blog/admin', {
      params: {
        query: {
          status: filters.status,
          q: filters.q,
          page: filters.page,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchAdminPost(id: string): Promise<AdminPost> {
  return unwrap<AdminPost>(await api.GET('/api/v1/blog/admin/{id}', { params: { path: { id } } }));
}

export const adminPostsQuery = (filters: PostAdminFilters) =>
  queryOptions({
    queryKey: adminBlogKeys.posts(filters),
    queryFn: () => fetchAdminPosts(filters),
    placeholderData: keepPreviousData,
  });

export const adminPostQuery = (id: string) =>
  queryOptions({ queryKey: adminBlogKeys.post(id), queryFn: () => fetchAdminPost(id) });

export async function createPost(body: PostCreateBody): Promise<AdminPost> {
  return unwrap<AdminPost>(await api.POST('/api/v1/blog/admin', { body }));
}

export async function updatePost(id: string, body: PostUpdateBody): Promise<AdminPost> {
  return unwrap<AdminPost>(
    await api.PATCH('/api/v1/blog/admin/{id}', { params: { path: { id } }, body }),
  );
}

export async function setPostStatus(id: string, status: PostStatus): Promise<AdminPost> {
  return unwrap<AdminPost>(
    await api.PATCH('/api/v1/blog/admin/{id}/status', {
      params: { path: { id } },
      body: { status },
    }),
  );
}
