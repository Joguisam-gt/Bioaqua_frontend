import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';

import { env } from '~/config/env';

/** Token que se envía en desarrollo cuando no hay site key (el backend solo lo acepta con secreto de prueba). */
export const DEV_TURNSTILE_TOKEN = 'dev-sin-turnstile';

type TurnstileRenderOptions = {
  sitekey: string;
  action?: string;
  language?: string;
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: (code?: string) => void;
  'timeout-callback'?: () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise: Promise<TurnstileApi> | null = null;

/** Carga el script de Turnstile una sola vez. */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Sin ventana'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile no disponible'));
    script.onerror = () => {
      scriptPromise = null; // permite reintentar
      reject(new Error('No se pudo cargar Turnstile'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export type TurnstileHandle = { reset: () => void };

type Props = {
  action: 'distributor' | 'contact';
  /** Token vigente, o `null` si expiró, falló o se reseteó. */
  onToken: (token: string | null) => void;
  ref?: Ref<TurnstileHandle>;
  /** Clave del sitio; por defecto `VITE_TURNSTILE_SITE_KEY`. */
  siteKey?: string;
};

/** ¿Se puede enviar? Con clave siempre; sin clave solo en desarrollo. */
export const isTurnstileAvailable = (siteKey: string = env.turnstileSiteKey) =>
  Boolean(siteKey) || import.meta.env.DEV;

export function Turnstile({ action, onToken, ref, siteKey = env.turnstileSiteKey }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    onTokenRef.current = onToken;
  });

  useImperativeHandle(ref, () => ({
    reset() {
      onTokenRef.current(null);
      setStatus('');
      if (widgetId.current !== null) window.turnstile?.reset(widgetId.current);
    },
  }));

  useEffect(() => {
    if (!siteKey) {
      if (import.meta.env.DEV) onTokenRef.current(DEV_TURNSTILE_TOKEN);
      return;
    }
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        widgetId.current = api.render(containerRef.current, {
          sitekey: siteKey,
          action,
          language: 'es',
          callback: (token) => {
            setStatus('');
            onTokenRef.current(token);
          },
          'expired-callback': () => {
            setStatus('La verificación expiró. Complétala de nuevo.');
            onTokenRef.current(null);
          },
          'timeout-callback': () => {
            setStatus('La verificación tardó demasiado. Inténtalo de nuevo.');
            onTokenRef.current(null);
          },
          'error-callback': () => {
            setStatus(
              'No se pudo completar la verificación. Recarga la página o inténtalo de nuevo.',
            );
            onTokenRef.current(null);
          },
        });
      })
      .catch(() => {
        if (!cancelled)
          setStatus(
            'No se pudo cargar la verificación anti-spam. Revisa tu conexión y recarga la página.',
          );
      });
    return () => {
      cancelled = true;
      if (widgetId.current !== null) {
        window.turnstile?.remove(widgetId.current);
        widgetId.current = null;
      }
    };
  }, [siteKey, action]);

  if (!siteKey) {
    return import.meta.env.DEV ? (
      <p role="note" className="border border-line bg-surface p-3 text-sm text-muted">
        Desarrollo: falta VITE_TURNSTILE_SITE_KEY, se enviará un token de prueba. Usa la clave de
        prueba de Cloudflare (ver .env.example).
      </p>
    ) : (
      <p role="alert" className="border-2 border-destructive p-3 text-sm text-destructive">
        El formulario no está disponible por ahora. Escríbenos por otro medio o inténtalo más tarde.
      </p>
    );
  }

  return (
    <div>
      <div ref={containerRef} />
      <p role="status" aria-live="polite" className="mt-1 text-sm text-destructive">
        {status}
      </p>
    </div>
  );
}
