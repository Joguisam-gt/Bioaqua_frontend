import { describe, expect, it } from 'vitest';

import {
  hasContent,
  postFormSchema,
  toPostCreateBody,
  toPostUpdateBody,
  type PostFormInput,
} from './blog';
import {
  lineFormSchema,
  MAX_IMAGES,
  PRODUCT_FIELDS,
  productFormSchema,
  toProductCreateBody,
  toProductUpdateBody,
  type ProductFormInput,
} from './catalog';
import { distributorFormSchema } from './distributors';

const UUID = '58ebd298-abca-4a03-a755-4972268789f5';
const product = (over: Partial<ProductFormInput> = {}): ProductFormInput => ({
  lineId: UUID,
  sku: ' bq-001 ',
  name: ' Crema ',
  shortDescription: '',
  benefits: '',
  usageInstructions: '',
  activeIngredients: '',
  needs: [],
  images: [],
  ...over,
});

describe('esquema de línea (espejo de catalog.validator.js)', () => {
  const base = { name: 'Hidratación', description: '', sortOrder: '0', isActive: true };
  it('acepta un caso válido y convierte el orden a número', () => {
    expect(lineFormSchema.parse({ ...base, sortOrder: '-5' }).sortOrder).toBe(-5);
  });
  it('rechaza nombre vacío o largo, y orden no entero o fuera de rango', () => {
    expect(lineFormSchema.safeParse({ ...base, name: '  ' }).success).toBe(false);
    expect(lineFormSchema.safeParse({ ...base, name: 'x'.repeat(121) }).success).toBe(false);
    expect(lineFormSchema.safeParse({ ...base, sortOrder: '1.5' }).success).toBe(false);
    expect(lineFormSchema.safeParse({ ...base, sortOrder: '100001' }).success).toBe(false);
    expect(lineFormSchema.safeParse({ ...base, description: 'x'.repeat(2001) }).success).toBe(
      false,
    );
  });
});

describe('esquema de producto', () => {
  it('SKU en mayúsculas, nombre recortado y necesidades como slug sin repetidas', () => {
    const v = productFormSchema.parse(
      product({ needs: ['Hidratación', 'hidratacion', 'Piel Seca'] }),
    );
    expect(v.sku).toBe('BQ-001');
    expect(v.name).toBe('Crema');
    expect(v.needs).toEqual(['hidratacion', 'piel-seca']);
  });

  it('exige línea (uuid), SKU y nombre', () => {
    const r = productFormSchema.safeParse(product({ lineId: '', sku: '', name: '' }));
    expect(r.success).toBe(false);
    const fields = r.success ? [] : r.error.issues.map((i) => String(i.path[0]));
    expect(fields).toEqual(expect.arrayContaining(['lineId', 'sku', 'name']));
  });

  it('respeta los límites de longitud del backend', () => {
    expect(productFormSchema.safeParse(product({ sku: 'x'.repeat(61) })).success).toBe(false);
    expect(productFormSchema.safeParse(product({ name: 'x'.repeat(161) })).success).toBe(false);
    expect(
      productFormSchema.safeParse(product({ shortDescription: 'x'.repeat(501) })).success,
    ).toBe(false);
    expect(productFormSchema.safeParse(product({ benefits: 'x'.repeat(4001) })).success).toBe(
      false,
    );
    expect(
      productFormSchema.safeParse(
        product({
          needs: Array(21)
            .fill('a')
            .map((a, i) => a + i),
        }),
      ).success,
    ).toBe(false);
  });

  it('imágenes: clave products/…, sin .. ni //, alt ≤ 200 y máximo 8', () => {
    const img = (key: string, alt = '') => ({ key, alt });
    expect(
      productFormSchema.safeParse(product({ images: [img('products/2026/11/a.png')] })).success,
    ).toBe(true);
    expect(productFormSchema.safeParse(product({ images: [img('blog/a.png')] })).success).toBe(
      false,
    );
    expect(
      productFormSchema.safeParse(product({ images: [img('products/../a.png')] })).success,
    ).toBe(false);
    expect(
      productFormSchema.safeParse(product({ images: [img('products/a//b.png')] })).success,
    ).toBe(false);
    expect(
      productFormSchema.safeParse(product({ images: [img('products/a.png', 'x'.repeat(201))] }))
        .success,
    ).toBe(false);
    const nine = Array.from({ length: MAX_IMAGES + 1 }, (_, i) => img(`products/${i}.png`));
    expect(productFormSchema.safeParse(product({ images: nine })).success).toBe(false);
  });

  it('cuerpo de creación: omite textos vacíos y nace no disponible; edición envía todo', () => {
    const v = productFormSchema.parse(product({ benefits: 'Suaviza' }));
    const create = toProductCreateBody(v);
    expect(create).toMatchObject({ benefits: 'Suaviza', isAvailable: false });
    expect(create).not.toHaveProperty('shortDescription');
    const update = toProductUpdateBody(v);
    expect(update).toMatchObject({ shortDescription: '', benefits: 'Suaviza' });
    expect(update).not.toHaveProperty('isAvailable');
  });

  it('los campos del formulario son los que el backend conoce (para mapear errores 400)', () => {
    expect(PRODUCT_FIELDS).toContain('images');
    expect(PRODUCT_FIELDS).toContain('needs');
  });
});

describe('esquema de artículo (espejo de blog.validator.js)', () => {
  const post = (over: Partial<PostFormInput> = {}): PostFormInput => ({
    title: 'Cuidado de la piel',
    slug: '',
    excerpt: '',
    content: '<p>Hola</p>',
    coverImageKey: null,
    tags: [],
    productIds: [],
    ...over,
  });

  it('título de 3 a 200 caracteres', () => {
    expect(postFormSchema.safeParse(post({ title: 'ab' })).success).toBe(false);
    expect(postFormSchema.safeParse(post({ title: 'x'.repeat(201) })).success).toBe(false);
  });

  it('el contenido vacío del editor (<p></p>) no cuenta como contenido', () => {
    expect(hasContent('<p></p>')).toBe(false);
    expect(hasContent('<p>&nbsp;</p>')).toBe(false);
    expect(hasContent('<p>a</p>')).toBe(true);
    expect(hasContent('<img src="https://x/y.png">')).toBe(true);
    expect(postFormSchema.safeParse(post({ content: '<p></p>' })).success).toBe(false);
  });

  it('etiquetas en minúsculas sin repetir (máx. 10, ≤ 40 caracteres)', () => {
    expect(postFormSchema.parse(post({ tags: ['Piel', 'piel', ' Sol '] })).tags).toEqual([
      'piel',
      'sol',
    ]);
    expect(postFormSchema.safeParse(post({ tags: ['x'.repeat(41)] })).success).toBe(false);
    expect(
      postFormSchema.safeParse(post({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }))
        .success,
    ).toBe(false);
  });

  it('portada con prefijo blog/, extracto ≤ 300, slug válido y productos únicos (máx. 10)', () => {
    expect(postFormSchema.safeParse(post({ coverImageKey: 'products/a.png' })).success).toBe(false);
    expect(postFormSchema.safeParse(post({ coverImageKey: 'blog/2026/a.png' })).success).toBe(true);
    expect(postFormSchema.safeParse(post({ excerpt: 'x'.repeat(301) })).success).toBe(false);
    expect(postFormSchema.safeParse(post({ slug: 'Slug Malo' })).success).toBe(false);
    expect(postFormSchema.safeParse(post({ slug: 'slug-bueno' })).success).toBe(true);
    expect(postFormSchema.safeParse(post({ productIds: [UUID, UUID] })).success).toBe(false);
    expect(postFormSchema.safeParse(post({ productIds: ['no-uuid'] })).success).toBe(false);
  });

  it('cuerpos: la creación omite extracto vacío; la edición solo manda el slug si cambió', () => {
    const v = postFormSchema.parse(post({ slug: 'nuevo-slug', productIds: [UUID] }));
    expect(toPostCreateBody(v)).not.toHaveProperty('excerpt');
    expect(toPostUpdateBody(v, { slug: 'nuevo-slug' })).not.toHaveProperty('slug');
    expect(toPostUpdateBody(v, { slug: 'otro' })).toHaveProperty('slug', 'nuevo-slug');
    expect(toPostUpdateBody(v, { slug: 'otro' }).productIds).toEqual([UUID]);
  });
});

describe('esquema de distribuidor (espejo de distributors.validator.js)', () => {
  const base = {
    businessName: 'Farmacia',
    department: 'Guatemala',
    municipality: 'Mixco',
    address: '',
    phone: '',
    whatsapp: '',
  };
  it('teléfono y WhatsApp vacíos son válidos (borran el valor)', () => {
    expect(distributorFormSchema.safeParse(base).success).toBe(true);
  });
  it('teléfono: solo dígitos, espacios, + y -, entre 8 y 15 dígitos', () => {
    expect(distributorFormSchema.safeParse({ ...base, phone: '+502 5555-0100' }).success).toBe(
      true,
    );
    expect(distributorFormSchema.safeParse({ ...base, phone: 'abc' }).success).toBe(false);
    expect(distributorFormSchema.safeParse({ ...base, whatsapp: '1234567' }).success).toBe(false);
    expect(distributorFormSchema.safeParse({ ...base, whatsapp: '1'.repeat(16) }).success).toBe(
      false,
    );
  });
  it('obligatorios y límites', () => {
    expect(distributorFormSchema.safeParse({ ...base, businessName: '' }).success).toBe(false);
    expect(distributorFormSchema.safeParse({ ...base, municipality: 'x'.repeat(81) }).success).toBe(
      false,
    );
    expect(distributorFormSchema.safeParse({ ...base, address: 'x'.repeat(251) }).success).toBe(
      false,
    );
  });
});
