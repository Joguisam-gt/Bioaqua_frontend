import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';

import {
  adminCatalogKeys,
  adminLinesQuery,
  adminProductQuery,
  createProduct,
  setProductAvailability,
  updateProduct,
  type AdminProduct,
} from '~/api/queries/admin/catalog';
import { catalogKeys } from '~/api/queries/catalog';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { AvailabilitySwitch } from '~/components/admin/catalog/AvailabilitySwitch';
import { CatalogSubNav } from '~/components/admin/catalog/CatalogSubNav';
import { useNotify } from '~/components/admin/notify';
import { TagInput } from '~/components/admin/TagInput';
import { useUnsavedChangesGuard } from '~/components/admin/useUnsavedChangesGuard';
import { ErrorState, LoadingBlock } from '~/components/common/states';
import { GlobalError } from '~/components/forms/GlobalError';
import { ImageUploader } from '~/components/media/ImageUploader';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { Textarea } from '~/components/ui/textarea';
import { describeFormError } from '~/lib/apiErrors';
import {
  MAX_IMAGES,
  MAX_NEEDS,
  PRODUCT_FIELDS,
  productFormSchema,
  toProductCreateBody,
  toProductUpdateBody,
  type ProductFormInput,
  type ProductFormValues,
} from '~/lib/schemas/catalog';
import { slugify } from '~/lib/slug';

function defaultsOf(product: AdminProduct | undefined): ProductFormInput {
  return {
    lineId: product?.lineId ?? '',
    sku: product?.sku ?? '',
    name: product?.name ?? '',
    shortDescription: product?.shortDescription ?? '',
    benefits: product?.benefits ?? '',
    usageInstructions: product?.usageInstructions ?? '',
    activeIngredients: product?.activeIngredients ?? '',
    needs: product?.needs ?? [],
    images: (product?.images ?? []).map((i) => ({ key: i.key ?? '', alt: i.alt ?? '' })),
  };
}

function ProductForm({ product }: { product?: AdminProduct }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notify = useNotify();
  const lines = useQuery(adminLinesQuery());
  const [globalError, setGlobalError] = useState('');
  // Vistas previas: la URL pública de R2 (si existe) o el archivo local recién subido.
  const [previews, setPreviews] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (product?.images ?? []).flatMap((i) => (i.key && i.url ? [[i.key, i.url]] : [])),
    ),
  );

  const form = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: defaultsOf(product),
  });
  const { register, handleSubmit, control, setError, reset, formState } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const images = useFieldArray({ control, name: 'images' });
  const guard = useUnsavedChangesGuard(isDirty);

  const onValid = async (values: ProductFormValues) => {
    setGlobalError('');
    try {
      const saved = product?.id
        ? await updateProduct(product.id, toProductUpdateBody(values))
        : await createProduct(toProductCreateBody(values));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminCatalogKeys.all }),
        queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
      ]);
      notify(
        product ? 'Producto actualizado.' : 'Producto creado. Está marcado como no disponible.',
      );
      reset(values); // deja de estar "sucio" para que la guarda no bloquee la navegación
      if (!product && saved.id) {
        guard.allowNext();
        navigate(`/admin/catalogo/productos/${saved.id}`, { replace: true });
      }
    } catch (error) {
      const failure = describeFormError(error, PRODUCT_FIELDS, {
        action: 'guardar el producto',
        codeMessages: { DUPLICATE_RESOURCE: 'Ya existe un producto con ese SKU.' },
      });
      setGlobalError(failure.message);
      for (const f of failure.fieldErrors) {
        setError(f.field as (typeof PRODUCT_FIELDS)[number], {
          type: 'server',
          message: f.message,
        });
      }
      if (error instanceof Error && 'code' in error && error.code === 'DUPLICATE_RESOURCE') {
        setError('sku', { type: 'server', message: 'Ya existe un producto con ese SKU.' });
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      aria-label={product ? `Editar producto ${product.name}` : 'Nuevo producto'}
      className="mt-8 flex max-w-3xl flex-col gap-6"
    >
      <GlobalError message={globalError} />

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField label="Línea" required error={errors.lineId?.message}>
          {(a) => (
            <Select {...a} {...register('lineId')}>
              <option value="">Elige una línea…</option>
              {(lines.data ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                  {l.isActive ? '' : ' (inactiva)'}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField
          label="SKU"
          required
          hint="Único. Se guarda en mayúsculas."
          error={errors.sku?.message}
        >
          {(a) => <Input {...a} maxLength={60} {...register('sku')} />}
        </FormField>
      </div>

      <FormField
        label="Nombre"
        required
        hint={
          product
            ? `Dirección pública: /productos/${product.slug}. No cambia al renombrar el producto.`
            : 'La dirección pública (slug) se genera sola a partir del nombre y no se puede editar.'
        }
        error={errors.name?.message}
      >
        {(a) => <Input {...a} maxLength={160} {...register('name')} />}
      </FormField>

      <FormField
        label="Descripción corta"
        hint="Hasta 500 caracteres."
        error={errors.shortDescription?.message}
      >
        {(a) => <Textarea {...a} rows={2} maxLength={500} {...register('shortDescription')} />}
      </FormField>
      <FormField label="Beneficios" error={errors.benefits?.message}>
        {(a) => <Textarea {...a} rows={4} maxLength={4000} {...register('benefits')} />}
      </FormField>
      <FormField label="Modo de uso" error={errors.usageInstructions?.message}>
        {(a) => <Textarea {...a} rows={4} maxLength={4000} {...register('usageInstructions')} />}
      </FormField>
      <FormField label="Ingredientes activos" error={errors.activeIngredients?.message}>
        {(a) => <Textarea {...a} rows={3} maxLength={4000} {...register('activeIngredients')} />}
      </FormField>

      <FormField
        label="Necesidades"
        hint={`Etiquetas para filtrar el catálogo (ej. hidratación). Se guardan sin tildes ni mayúsculas. Máximo ${MAX_NEEDS}.`}
        error={errors.needs?.message}
      >
        {(a) => (
          <Controller
            control={control}
            name="needs"
            render={({ field }) => (
              <TagInput
                id={a.id}
                values={field.value}
                onChange={(next) => field.onChange(next)}
                normalize={slugify}
                max={MAX_NEEDS}
                describedBy={a['aria-describedby']}
                invalid={a['aria-invalid']}
                itemLabel="necesidad"
                placeholder="Escribe y presiona Enter"
              />
            )}
          />
        )}
      </FormField>

      <fieldset className="flex flex-col gap-4 border border-line bg-surface p-5">
        <legend className="px-2 text-lg">Imágenes</legend>
        {images.fields.length === 0 && (
          <p className="text-sm text-muted">Este producto aún no tiene imágenes.</p>
        )}
        {images.fields.length > 0 && (
          <ul className="flex flex-col gap-4">
            {images.fields.map((field, index) => (
              <li
                key={field.id}
                className="flex flex-wrap items-start gap-4 border-b border-line pb-4"
              >
                {previews[field.key] ? (
                  <img
                    src={previews[field.key]}
                    alt=""
                    className="size-20 border border-line object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex size-20 items-center justify-center border border-line bg-background text-xs text-muted"
                  >
                    Sin vista previa
                  </div>
                )}
                <div className="flex min-w-48 flex-1 flex-col gap-2">
                  <p className="break-all text-xs text-muted">{field.key}</p>
                  <FormField
                    label={`Texto alternativo de la imagen ${index + 1}`}
                    error={errors.images?.[index]?.alt?.message}
                  >
                    {(a) => <Input {...a} maxLength={200} {...register(`images.${index}.alt`)} />}
                  </FormField>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={index === 0}
                    onClick={() => images.move(index, index - 1)}
                    aria-label={`Subir la imagen ${index + 1}`}
                  >
                    Subir
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={index === images.fields.length - 1}
                    onClick={() => images.move(index, index + 1)}
                    aria-label={`Bajar la imagen ${index + 1}`}
                  >
                    Bajar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => images.remove(index)}
                    aria-label={`Quitar la imagen ${index + 1}`}
                  >
                    Quitar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {errors.images?.message && (
          <p role="alert" className="text-sm text-destructive">
            {errors.images.message}
          </p>
        )}
        {errors.images?.root?.message && (
          <p role="alert" className="text-sm text-destructive">
            {errors.images.root.message}
          </p>
        )}
        <ImageUploader
          folder="products"
          label="Agregar imagen"
          disabled={images.fields.length >= MAX_IMAGES}
          hint={`JPG, PNG o WebP, máximo 5 MB. Hasta ${MAX_IMAGES} imágenes (${images.fields.length} agregadas).`}
          onUploaded={({ key, publicUrl, previewUrl }) => {
            images.append({ key, alt: '' });
            const preview = previewUrl ?? publicUrl;
            if (preview) setPreviews((p) => ({ ...p, [key]: preview }));
          }}
        />
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? 'Guardando…' : product ? 'Guardar cambios' : 'Crear producto'}
        </Button>
        <Button type="button" variant="ghost" asChild>
          <Link to="/admin/catalogo">Volver al listado</Link>
        </Button>
      </div>
      {guard.dialog}
    </form>
  );
}

function AvailabilityBox({ product }: { product: AdminProduct }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const mutation = useMutation({
    mutationFn: (isAvailable: boolean) => setProductAvailability(product.id ?? '', isAvailable),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminCatalogKeys.all }),
        queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
      ]);
      notify(`Producto ${updated.isAvailable ? 'disponible' : 'no disponible'} este mes.`);
    },
    onError: (error) =>
      notify(
        describeFormError(error, [], { action: 'cambiar la disponibilidad' }).message,
        'error',
      ),
  });
  return (
    <div className="mt-6 flex flex-wrap items-center gap-4 border border-line bg-surface p-4">
      <p className="text-sm">
        Disponibilidad mensual (se guarda al instante, no depende del formulario):
      </p>
      <AvailabilitySwitch
        name={product.name ?? ''}
        checked={Boolean(product.isAvailable)}
        disabled={mutation.isPending}
        onToggle={(next) => mutation.mutate(next)}
      />
    </div>
  );
}

export function ProductFormPage() {
  const { id } = useParams();
  const query = useQuery({ ...adminProductQuery(id ?? ''), enabled: Boolean(id) });
  const isNew = !id;

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Catálogo"
        title={isNew ? 'Nuevo producto' : (query.data?.name ?? 'Editar producto')}
      />
      <CatalogSubNav />
      {isNew ? (
        <ProductForm />
      ) : query.isPending ? (
        <div className="mt-8">
          <LoadingBlock label="Cargando producto…" />
        </div>
      ) : query.isError ? (
        <div className="mt-8">
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        </div>
      ) : (
        <>
          <AvailabilityBox product={query.data} />
          {/* La clave rehace el formulario si el producto cambia de id (navegación entre productos). */}
          <ProductForm key={query.data.id} product={query.data} />
        </>
      )}
    </section>
  );
}
