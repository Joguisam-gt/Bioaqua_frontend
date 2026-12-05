import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';

import { submitContactLead } from '~/api/leads';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import {
  contactFormSchema,
  toContactBody,
  type ContactFormInput,
  type ContactFormValues,
} from '~/lib/schemas/leads';

import { FormSuccess } from './FormSuccess';
import { GlobalError } from './GlobalError';
import { Honeypot } from './Honeypot';
import { PrivacyConsent } from './PrivacyConsent';
import { Turnstile, type TurnstileHandle } from './Turnstile';
import { useLeadSubmit } from './useLeadSubmit';

const FIELDS = ['fullName', 'email', 'phone', 'message', 'acceptsPrivacy'] as const;

export function ContactForm() {
  const form = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { fullName: '', email: '', phone: '', message: '', website: '' },
  });
  const { register, handleSubmit, formState } = form;
  const { errors, isSubmitting } = formState;
  const turnstile = useRef<TurnstileHandle>(null);
  const lead = useLeadSubmit({
    turnstile,
    form,
    fields: FIELDS,
    send: (values, token) => submitContactLead(toContactBody(values, token)),
  });

  if (lead.successMessage !== null) {
    return (
      <FormSuccess
        title="Mensaje recibido"
        message={`${lead.successMessage}. Te responderemos lo antes posible.`}
        onReset={lead.again}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit(lead.onValid)}
      noValidate
      aria-label="Formulario de contacto"
      className="relative flex flex-col gap-6"
    >
      <p className="text-sm text-muted">Los campos con * son obligatorios.</p>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormField label="Nombre completo" required error={errors.fullName?.message}>
          {(p) => <Input {...p} autoComplete="name" {...register('fullName')} />}
        </FormField>
        <FormField label="Correo electrónico" required error={errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" {...register('email')} />}
        </FormField>
        <FormField
          label="Teléfono"
          hint="Opcional. De 8 a 15 dígitos."
          error={errors.phone?.message}
          className="sm:col-span-2 sm:max-w-sm"
        >
          {(p) => <Input {...p} type="tel" autoComplete="tel" {...register('phone')} />}
        </FormField>
      </div>
      <FormField
        label="Mensaje"
        required
        hint="Máximo 2000 caracteres."
        error={errors.message?.message}
      >
        {(p) => <Textarea {...p} rows={6} {...register('message')} />}
      </FormField>

      <Honeypot registration={register('website')} />
      <PrivacyConsent
        registration={register('acceptsPrivacy')}
        error={errors.acceptsPrivacy?.message}
      />
      <Turnstile action="contact" ref={turnstile} onToken={lead.setToken} />
      <GlobalError message={lead.globalError} />
      <div>
        <Button type="submit" size="lg" loading={isSubmitting} disabled={!lead.available}>
          {isSubmitting ? 'Enviando…' : 'Enviar mensaje'}
        </Button>
      </div>
    </form>
  );
}
