import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { cn } from '~/lib/utils';

type Kind = 'success' | 'error';
type Toast = { id: number; kind: Kind; message: string };
type Notify = (message: string, kind?: Kind) => void;

const NotifyContext = createContext<Notify | null>(null);

/**
 * Avisos del panel. Cada mensaje se pinta en una región `role="status"` (éxitos, cortés) o
 * `role="alert"` (errores, asertivo) siempre montada, para que los lectores de pantalla lo anuncien.
 */
export function NotifyProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notify = useCallback<Notify>(
    (message, kind = 'success') => {
      counter.current += 1;
      const id = counter.current;
      setToasts((t) => [...t.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), kind === 'error' ? 10_000 : 6_000);
    },
    [dismiss],
  );

  const value = useMemo(() => notify, [notify]);
  const byKind = (kind: Kind) => toasts.filter((t) => t.kind === kind);

  return (
    <NotifyContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {(['success', 'error'] as const).map((kind) => (
          <div
            key={kind}
            role={kind === 'error' ? 'alert' : 'status'}
            aria-live={kind === 'error' ? 'assertive' : 'polite'}
            className="flex flex-col gap-2"
          >
            {byKind(kind).map((t) => (
              <p
                key={t.id}
                className={cn(
                  'pointer-events-auto flex items-start justify-between gap-3 border bg-surface p-3 text-sm shadow-md',
                  kind === 'error'
                    ? 'border-destructive text-destructive'
                    : 'border-success text-success',
                )}
              >
                <span>{t.message}</span>
                <button
                  type="button"
                  className="-m-2 inline-flex size-9 shrink-0 items-center justify-center text-lg leading-none"
                  aria-label="Cerrar aviso"
                  onClick={() => dismiss(t.id)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </p>
            ))}
          </div>
        ))}
      </div>
    </NotifyContext.Provider>
  );
}

/** Sin proveedor (p. ej. en una prueba aislada) los avisos se ignoran. */
export function useNotify(): Notify {
  return useContext(NotifyContext) ?? (() => undefined);
}
