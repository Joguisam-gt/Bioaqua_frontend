import { useState, type RefObject } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

import { describeSubmitError } from '~/lib/leadErrors';

import { isTurnstileAvailable, type TurnstileHandle } from './Turnstile';

/** Estado común de los formularios públicos: token Turnstile, error global y confirmación. */
export function useLeadSubmit<TIn extends FieldValues, TOut extends FieldValues>(config: {
  form: UseFormReturn<TIn, unknown, TOut>;
  fields: readonly string[];
  send: (values: TOut, token: string) => Promise<string>;
  turnstile: RefObject<TurnstileHandle | null>;
}) {
  const { form, fields, send, turnstile } = config;
  const [token, setToken] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const available = isTurnstileAvailable();

  const onValid = async (values: TOut) => {
    setGlobalError('');
    if (!token) {
      setGlobalError('Completa la verificación anti-spam antes de enviar.');
      return;
    }
    try {
      setSuccessMessage(await send(values, token));
      form.reset();
    } catch (error) {
      const failure = describeSubmitError(error, fields);
      setGlobalError(failure.message);
      failure.fieldErrors.forEach(({ field, message }, i) =>
        form.setError(field as Path<TIn>, { type: 'server', message }, { shouldFocus: i === 0 }),
      );
    } finally {
      // El token es de un solo uso: se pide uno nuevo tras cada intento.
      turnstile.current?.reset();
    }
  };

  return {
    available,
    token,
    setToken,
    globalError,
    successMessage,
    onValid,
    again: () => {
      setSuccessMessage(null);
      setGlobalError('');
    },
  };
}
