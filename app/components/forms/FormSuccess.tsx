import { useEffect, useRef } from 'react';

import { Button } from '~/components/ui/button';

/** Confirmación tras el 202: mueve el foco al mensaje y ofrece enviar otro. */
export function FormSuccess({
  title,
  message,
  onReset,
}: {
  title: string;
  message: string;
  onReset: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="status"
      className="border border-line bg-surface p-8 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <h2 className="text-3xl">{title}</h2>
      <p className="mt-3 max-w-prose leading-relaxed">{message}</p>
      <Button variant="secondary" className="mt-6" onClick={onReset}>
        Enviar otro
      </Button>
    </div>
  );
}
