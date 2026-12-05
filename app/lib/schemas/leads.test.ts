import { describe, expect, it } from 'vitest';

import {
  contactFormSchema,
  contactLeadSchema,
  distributorFormSchema,
  distributorLeadSchema,
  toContactBody,
  toDistributorBody,
} from './leads';

const distributor = {
  fullName: 'María López',
  email: 'Maria@Example.com ',
  phone: '5555 1234',
  department: 'Guatemala',
  municipality: 'Mixco',
  businessType: 'Farmacia',
  acceptsPrivacy: true as const,
  turnstileToken: 'tok',
};
const contact = {
  fullName: 'Juan',
  email: 'juan@example.com',
  message: 'Hola',
  acceptsPrivacy: true as const,
  turnstileToken: 'tok',
};

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe('distributorLeadSchema (espejo del backend)', () => {
  it('acepta un cuerpo válido y normaliza correo y vacíos', () => {
    const r = distributorLeadSchema.safeParse({
      ...distributor,
      companyName: '   ',
      message: '',
    });
    expect(r.success).toBe(true);
    expect(r.data?.email).toBe('maria@example.com');
    expect(r.data?.companyName).toBeUndefined();
    expect(r.data?.message).toBeUndefined();
  });

  it.each([
    ['fullName', '', 'El nombre es obligatorio'],
    ['fullName', 'x'.repeat(161), 'El nombre es demasiado largo (máx. 160)'],
    ['email', 'no-es-correo', 'Correo inválido'],
    ['phone', 'abc', 'El teléfono solo admite dígitos, espacios, + y -'],
    ['phone', '1234567', 'El teléfono debe tener entre 8 y 15 dígitos'],
    ['phone', '1'.repeat(16), 'El teléfono debe tener entre 8 y 15 dígitos'],
    ['department', '', 'El departamento es obligatorio'],
    ['municipality', 'x'.repeat(81), 'El municipio es demasiado largo (máx. 80)'],
    ['businessType', '', 'El tipo de negocio es obligatorio'],
    ['estimatedVolume', 'x'.repeat(121), 'El volumen estimado es demasiado largo (máx. 120)'],
    ['message', 'x'.repeat(2001), 'El mensaje es demasiado largo (máx. 2000)'],
    ['acceptsPrivacy', false, 'Debes aceptar el aviso de privacidad'],
    ['turnstileToken', '', 'El token anti-spam es obligatorio'],
  ])('rechaza %s inválido', (field, value, expected) => {
    const r = distributorLeadSchema.safeParse({ ...distributor, [field]: value });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain(expected);
  });

  it('exige teléfono y rechaza claves desconocidas', () => {
    const { phone: _phone, ...sinTelefono } = distributor;
    void _phone;
    expect(distributorLeadSchema.safeParse(sinTelefono).success).toBe(false);
    expect(distributorLeadSchema.safeParse({ ...distributor, extra: 1 }).success).toBe(false);
  });

  it('el esquema del formulario no pide el token y arma el cuerpo con honeypot vacío', () => {
    const { turnstileToken: _t, ...values } = distributor;
    void _t;
    const r = distributorFormSchema.safeParse(values);
    expect(r.success).toBe(true);
    const body = toDistributorBody(r.data!, 'abc');
    expect(body).toMatchObject({ turnstileToken: 'abc', website: '', phone: '5555 1234' });
  });
});

describe('contactLeadSchema (espejo del backend)', () => {
  it('acepta sin teléfono y trata "" como ausente en el formulario', () => {
    expect(contactLeadSchema.safeParse(contact).success).toBe(true);
    const { turnstileToken: _t, ...values } = contact;
    void _t;
    const r = contactFormSchema.safeParse({ ...values, phone: '' });
    expect(r.success).toBe(true);
    expect(r.data?.phone).toBeUndefined();
    expect(toContactBody(r.data!, 'abc').turnstileToken).toBe('abc');
  });

  it('valida el teléfono opcional si viene', () => {
    expect(contactLeadSchema.safeParse({ ...contact, phone: '12' }).success).toBe(false);
    expect(contactLeadSchema.safeParse({ ...contact, phone: '+502 5555-1234' }).success).toBe(true);
  });

  it('el mensaje es obligatorio y se recorta', () => {
    expect(messages(contactLeadSchema.safeParse({ ...contact, message: '   ' }))).toContain(
      'El mensaje es obligatorio',
    );
    expect(contactLeadSchema.safeParse({ ...contact, message: 'x'.repeat(2001) }).success).toBe(
      false,
    );
  });
});
