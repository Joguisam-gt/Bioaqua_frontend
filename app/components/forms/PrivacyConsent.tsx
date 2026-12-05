import { useId } from 'react';
import { Link } from 'react-router';
import type { UseFormRegisterReturn } from 'react-hook-form';

export function PrivacyConsent({
  registration,
  error,
}: {
  registration: UseFormRegisterReturn<'acceptsPrivacy'>;
  error?: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          className="mt-1 size-5 shrink-0 accent-ink"
          aria-required="true"
          // Nombre explícito: algunos lectores omiten el texto del enlace anidado en el label.
          aria-label="He leído y acepto la política de privacidad"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...registration}
        />
        <label htmlFor={id} className="text-sm leading-relaxed">
          He leído y acepto la{' '}
          <Link
            to="/privacidad"
            className="underline underline-offset-4"
            target="_blank"
            rel="noopener noreferrer"
          >
            política de privacidad
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </Link>
          .<span aria-hidden="true"> *</span>
        </label>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
