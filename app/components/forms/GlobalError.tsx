/** Región aria-live para errores globales del envío (siempre montada para que se anuncie). */
export function GlobalError({ message }: { message: string }) {
  return (
    <div role="alert" aria-live="assertive">
      {message && (
        <p className="border-2 border-destructive p-3 text-sm text-destructive">{message}</p>
      )}
    </div>
  );
}
