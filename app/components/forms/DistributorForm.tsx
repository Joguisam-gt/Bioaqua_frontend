import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';

import { submitDistributorLead } from '~/api/leads';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { Textarea } from '~/components/ui/textarea';
import {
  DEPARTMENTS,
  distributorFormSchema,
  toDistributorBody,
  type DistributorFormInput,
  type DistributorFormValues,
} from '~/lib/schemas/leads';

import { FormSuccess } from './FormSuccess';
import { GlobalError } from './GlobalError';
import { Honeypot } from './Honeypot';
import { PrivacyConsent } from './PrivacyConsent';
import { Turnstile, type TurnstileHandle } from './Turnstile';
import { useLeadSubmit } from './useLeadSubmit';

const FIELDS = [
  'fullName',
  'email',
  'phone',
  'companyName',
  'department',
  'municipality',
  'businessType',
  'estimatedVolume',
  'message',
  'acceptsPrivacy',
] as const;

export function DistributorForm() {
  const form = useForm<DistributorFormInput, unknown, DistributorFormValues>({
    resolver: zodResolver(distributorFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      companyName: '',
      department: '',
      municipality: '',
      businessType: '',
      estimatedVolume: '',
      message: '',
      website: '',
    },
  });
  const { register, handleSubmit, formState } = form;
  const { errors, isSubmitting } = formState;
  const turnstile = useRef<TurnstileHandle>(null);
  const lead = useLeadSubmit({
    turnstile,
    form,
    fields: FIELDS,
    send: (values, token) => submitDistributorLead(toDistributorBody(values, token)),
  });

  if (lead.successMessage !== null) {
    return (
      <FormSuccess
        title="¡Gracias por tu interés!"
        message={`${lead.successMessage}. Nuestro equipo comercial revisará tus datos y te contactará pronto.`}
        onReset={lead.again}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit(lead.onValid)}
      noValidate
      aria-label="Solicitud para ser distribuidor"
      className="relative flex flex-col gap-6"
    >
      <p className="text-sm text-muted">Los campos con * son obligatorios.</p>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormField label="Nombre completo" required error={errors.fullName?.message}>
          {(p) => <Input {...p} autoComplete="name" {...register('fullName')} />}
        </FormField>
        <FormField label="Empresa o negocio" error={errors.companyName?.message}>
          {(p) => <Input {...p} autoComplete="organization" {...register('companyName')} />}
        </FormField>
        <FormField label="Correo electrónico" required error={errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" {...register('email')} />}
        </FormField>
        <FormField
          label="Teléfono"
          required
          hint="De 8 a 15 dígitos. También puede ser tu WhatsApp."
          error={errors.phone?.message}
        >
          {(p) => <Input {...p} type="tel" autoComplete="tel" {...register('phone')} />}
        </FormField>
        <FormField label="Departamento" required error={errors.department?.message}>
          {(p) => (
            <Select {...p} autoComplete="address-level1" {...register('department')}>
              <option value="">Selecciona…</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Municipio" required error={errors.municipality?.message}>
          {(p) => <Input {...p} autoComplete="address-level2" {...register('municipality')} />}
        </FormField>
        <FormField
          label="Tipo de negocio"
          required
          hint="Por ejemplo: farmacia, spa, tienda de belleza."
          error={errors.businessType?.message}
        >
          {(p) => <Input {...p} {...register('businessType')} />}
        </FormField>
        <FormField
          label="Volumen estimado"
          hint="Unidades al mes, si ya lo tienes en mente."
          error={errors.estimatedVolume?.message}
        >
          {(p) => <Input {...p} {...register('estimatedVolume')} />}
        </FormField>
      </div>
      <FormField
        label="Cuéntanos más"
        hint="Opcional. Máximo 2000 caracteres."
        error={errors.message?.message}
      >
        {(p) => <Textarea {...p} {...register('message')} />}
      </FormField>

      <Honeypot registration={register('website')} />
      <PrivacyConsent
        registration={register('acceptsPrivacy')}
        error={errors.acceptsPrivacy?.message}
      />
      <Turnstile action="distributor" ref={turnstile} onToken={lead.setToken} />
      <GlobalError message={lead.globalError} />
      <div>
        <Button type="submit" size="lg" loading={isSubmitting} disabled={!lead.available}>
          {isSubmitting ? 'Enviando…' : 'Enviar solicitud'}
        </Button>
      </div>
    </form>
  );
}
