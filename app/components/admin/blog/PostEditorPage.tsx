import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';

import {
  adminBlogKeys,
  adminPostQuery,
  createPost,
  setPostStatus,
  updatePost,
  type AdminPost,
  type PostStatus,
} from '~/api/queries/admin/blog';
import { blogKeys } from '~/api/queries/blog';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { ProductPicker, type PickedProduct } from '~/components/admin/blog/ProductPicker';
import { StatusBadge } from '~/components/admin/blog/StatusBadge';
import { ConfirmDialog } from '~/components/admin/ConfirmDialog';
import { useNotify } from '~/components/admin/notify';
import { TagInput } from '~/components/admin/TagInput';
import { useUnsavedChangesGuard } from '~/components/admin/useUnsavedChangesGuard';
import { RichTextEditor } from '~/components/blog/RichTextEditor';
import { ErrorState, LoadingBlock } from '~/components/common/states';
import { GlobalError } from '~/components/forms/GlobalError';
import { ImageUploader } from '~/components/media/ImageUploader';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import { describeFormError, errorMessage } from '~/lib/apiErrors';
import {
  MAX_TAGS,
  POST_FIELDS,
  postFormSchema,
  toPostCreateBody,
  toPostUpdateBody,
  type PostFormInput,
  type PostFormValues,
} from '~/lib/schemas/blog';

const POST_ERROR_CODES = {
  BLOG_SLUG_LOCKED:
    'El slug no se puede cambiar con el artículo publicado. Vuelve a borrador para editarlo.',
  BLOG_PRODUCT_NOT_FOUND:
    'Alguno de los productos ligados ya no existe. Quítalo e inténtalo de nuevo.',
  DUPLICATE_RESOURCE: 'Ya existe un artículo con ese slug.',
};

function defaultsOf(post: AdminPost | undefined): PostFormInput {
  return {
    title: post?.title ?? '',
    slug: post?.slug ?? '',
    excerpt: post?.excerpt ?? '',
    content: post?.content ?? '',
    coverImageKey: post?.coverImageKey ?? null,
    tags: post?.tags ?? [],
    productIds: post?.productIds ?? [],
  };
}

function PostForm({ post }: { post?: AdminPost }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notify = useNotify();
  const uid = useId();
  const [globalError, setGlobalError] = useState('');
  const [preview, setPreview] = useState(false);
  const [statusTarget, setStatusTarget] = useState<PostStatus | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(post?.coverImageUrl ?? null);
  const [known, setKnown] = useState<Record<string, PickedProduct>>(() =>
    Object.fromEntries(
      (post?.products ?? []).flatMap((p) =>
        p.id
          ? [[p.id, { id: p.id, name: p.name ?? '', sku: p.sku, isAvailable: p.isAvailable }]]
          : [],
      ),
    ),
  );

  const form = useForm<PostFormInput, unknown, PostFormValues>({
    resolver: zodResolver(postFormSchema),
    defaultValues: defaultsOf(post),
  });
  const { register, handleSubmit, control, setError, reset, setValue, formState } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const guard = useUnsavedChangesGuard(isDirty);

  const status = post?.status;
  const published = status === 'PUBLICADO';
  const content = useWatch({ control, name: 'content' });
  const title = useWatch({ control, name: 'title' });
  const excerpt = useWatch({ control, name: 'excerpt' });
  const coverKey = useWatch({ control, name: 'coverImageKey' });

  const refreshAll = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminBlogKeys.all }),
      queryClient.invalidateQueries({ queryKey: blogKeys.all }),
    ]);

  const onValid = async (values: PostFormValues) => {
    setGlobalError('');
    try {
      const saved = post?.id
        ? await updatePost(post.id, toPostUpdateBody(values, { slug: post.slug ?? '' }))
        : await createPost(toPostCreateBody(values));
      await refreshAll();
      notify(post ? 'Artículo guardado.' : 'Borrador creado.');
      reset({ ...values, slug: saved.slug ?? values.slug });
      if (!post && saved.id) {
        guard.allowNext();
        navigate(`/admin/blog/${saved.id}`, { replace: true });
      }
    } catch (error) {
      const failure = describeFormError(error, POST_FIELDS, {
        action: 'guardar el artículo',
        codeMessages: POST_ERROR_CODES,
      });
      setGlobalError(failure.message);
      for (const f of failure.fieldErrors) {
        setError(f.field as (typeof POST_FIELDS)[number], { type: 'server', message: f.message });
      }
    }
  };

  const statusMutation = useMutation({
    mutationFn: (next: PostStatus) => setPostStatus(post?.id ?? '', next),
    onSuccess: async (updated) => {
      await refreshAll();
      notify(
        updated.status === 'PUBLICADO' ? 'Artículo publicado.' : 'El artículo volvió a borrador.',
      );
      setStatusTarget(null);
    },
    onError: (error) => {
      notify(errorMessage(error, 'cambiar el estado del artículo'), 'error');
      setStatusTarget(null);
    },
  });

  const nextStatus: PostStatus = published ? 'BORRADOR' : 'PUBLICADO';

  return (
    <>
      {post && (
        <div className="mt-6 flex flex-wrap items-center gap-4 border border-line bg-surface p-4">
          <p className="text-sm">
            Estado: <StatusBadge status={status} />
          </p>
          {post.readingMinutes ? (
            <p className="text-sm text-muted">
              Lectura: {post.readingMinutes} min (se calcula al guardar)
            </p>
          ) : null}
          <Button
            type="button"
            variant={published ? 'secondary' : 'primary'}
            size="sm"
            disabled={isDirty || statusMutation.isPending}
            onClick={() => setStatusTarget(nextStatus)}
          >
            {published ? 'Volver a borrador' : 'Publicar'}
          </Button>
          {isDirty && (
            <p className="text-sm text-muted">Guarda los cambios antes de cambiar el estado.</p>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onValid)}
        noValidate
        aria-label={post ? `Editar artículo ${post.title}` : 'Nuevo artículo'}
        className="mt-8 flex max-w-4xl flex-col gap-6"
      >
        <GlobalError message={globalError} />

        <FormField label="Título" required error={errors.title?.message}>
          {(a) => <Input {...a} maxLength={200} {...register('title')} />}
        </FormField>

        {post ? (
          <FormField
            label="Slug"
            hint={
              published
                ? 'Bloqueado con el artículo publicado: vuelve a borrador para cambiarlo.'
                : 'Dirección pública: /blog/<slug>. Solo minúsculas, números y guiones.'
            }
            error={errors.slug?.message}
          >
            {(a) => <Input {...a} maxLength={220} disabled={published} {...register('slug')} />}
          </FormField>
        ) : (
          <p className="text-sm text-muted">
            La dirección pública (slug) se genera a partir del título al crear el borrador; podrás
            editarla mientras sea borrador.
          </p>
        )}

        <FormField
          label="Extracto"
          hint={`${excerpt?.length ?? 0}/300 caracteres. Resumen que se muestra en los listados.`}
          error={errors.excerpt?.message}
        >
          {(a) => <Textarea {...a} rows={3} maxLength={300} {...register('excerpt')} />}
        </FormField>

        <FormField
          label="Etiquetas"
          hint={`Se guardan en minúsculas. Máximo ${MAX_TAGS}.`}
          error={errors.tags?.message}
        >
          {(a) => (
            <Controller
              control={control}
              name="tags"
              render={({ field }) => (
                <TagInput
                  id={a.id}
                  values={field.value}
                  onChange={(next) => field.onChange(next)}
                  normalize={(raw) => raw.trim().toLowerCase().slice(0, 40)}
                  max={MAX_TAGS}
                  describedBy={a['aria-describedby']}
                  invalid={a['aria-invalid']}
                  itemLabel="etiqueta"
                  placeholder="Escribe y presiona Enter"
                />
              )}
            />
          )}
        </FormField>

        <fieldset className="flex flex-col gap-4 border border-line bg-surface p-5">
          <legend className="px-2 text-lg">Portada</legend>
          {coverKey ? (
            <div className="flex flex-wrap items-center gap-4">
              {coverPreview ? (
                <img
                  src={coverPreview}
                  alt="Vista previa de la portada"
                  className="h-24 w-40 border border-line object-cover"
                />
              ) : (
                <p className="text-sm text-muted">Sin vista previa disponible.</p>
              )}
              <p className="break-all text-xs text-muted">{coverKey}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setValue('coverImageKey', null, { shouldDirty: true });
                  setCoverPreview(null);
                }}
              >
                Quitar portada
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted">Este artículo no tiene portada.</p>
          )}
          {errors.coverImageKey?.message && (
            <p role="alert" className="text-sm text-destructive">
              {errors.coverImageKey.message}
            </p>
          )}
          <ImageUploader
            folder="blog"
            label={coverKey ? 'Reemplazar portada' : 'Subir portada'}
            onUploaded={({ key, publicUrl, previewUrl }) => {
              setValue('coverImageKey', key, { shouldDirty: true });
              setCoverPreview(previewUrl ?? publicUrl);
            }}
          />
        </fieldset>

        <fieldset className="flex flex-col gap-4 border border-line bg-surface p-5">
          <legend className="px-2 text-lg">Productos ligados</legend>
          <Controller
            control={control}
            name="productIds"
            render={({ field }) => (
              <ProductPicker
                ids={field.value}
                known={known}
                onChange={(next) => field.onChange(next)}
                onLearn={(p) => setKnown((k) => ({ ...k, [p.id]: p }))}
              />
            )}
          />
          {errors.productIds?.message && (
            <p role="alert" className="text-sm text-destructive">
              {errors.productIds.message}
            </p>
          )}
        </fieldset>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label id={`${uid}-content-label`} htmlFor={`${uid}-content`}>
              Contenido <span aria-hidden="true">*</span>
            </Label>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-pressed={preview}
              onClick={() => setPreview((v) => !v)}
            >
              {preview ? 'Volver al editor' : 'Vista previa'}
            </Button>
          </div>
          {/* El editor se mantiene montado (oculto) para no perder el historial al alternar la vista previa. */}
          <div hidden={preview}>
            <Controller
              control={control}
              name="content"
              render={({ field }) => (
                <RichTextEditor
                  id={`${uid}-content`}
                  labelledBy={`${uid}-content-label`}
                  value={field.value}
                  onChange={(html) => field.onChange(html)}
                  invalid={errors.content ? true : undefined}
                  describedBy={errors.content ? `${uid}-content-error` : undefined}
                />
              )}
            />
          </div>
          {preview && (
            <article
              aria-label="Vista previa del artículo"
              className="border border-line bg-background p-6"
            >
              <h2 className="text-4xl">{title || 'Sin título'}</h2>
              {/* HTML generado por el propio editor (Tiptap solo emite los nodos de su esquema). El
                  servidor lo vuelve a sanear al guardar. */}
              <div
                className="prose-bioaqua mt-6"
                dangerouslySetInnerHTML={{ __html: content || '<p>Sin contenido.</p>' }}
              />
            </article>
          )}
          {errors.content?.message && (
            <p id={`${uid}-content-error`} role="alert" className="text-sm text-destructive">
              {errors.content.message}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? 'Guardando…' : post ? 'Guardar cambios' : 'Crear borrador'}
          </Button>
          <Button type="button" variant="ghost" asChild>
            <Link to="/admin/blog">Volver al listado</Link>
          </Button>
        </div>
      </form>

      {guard.dialog}
      <ConfirmDialog
        open={statusTarget !== null}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={statusTarget === 'PUBLICADO' ? 'Publicar el artículo' : 'Volver a borrador'}
        description={
          statusTarget === 'PUBLICADO'
            ? 'El artículo será visible en el sitio público y se fijará su slug.'
            : 'El artículo dejará de verse en el sitio público.'
        }
        confirmLabel={statusTarget === 'PUBLICADO' ? 'Publicar' : 'Volver a borrador'}
        busy={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate(statusTarget);
        }}
      />
    </>
  );
}

export function PostEditorPage() {
  const { id } = useParams();
  const query = useQuery({ ...adminPostQuery(id ?? ''), enabled: Boolean(id) });
  const isNew = !id;

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Blog"
        title={isNew ? 'Nuevo artículo' : (query.data?.title ?? 'Editar artículo')}
      />
      {isNew ? (
        <PostForm />
      ) : query.isPending ? (
        <div className="mt-8">
          <LoadingBlock label="Cargando artículo…" />
        </div>
      ) : query.isError ? (
        <div className="mt-8">
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        </div>
      ) : (
        <PostForm key={query.data.id} post={query.data} />
      )}
    </section>
  );
}
