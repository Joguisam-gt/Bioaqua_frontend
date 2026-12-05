import { useId, useRef, useState, type ChangeEvent } from 'react';

import {
  ACCEPT_IMAGES,
  MAX_IMAGE_BYTES,
  uploadImage,
  validateImageFile,
  type MediaFolder,
  type UploadedImage,
} from '~/api/media';
import { ApiError } from '~/api/errors';

export type UploadResult = UploadedImage & {
  /** Vista previa local del archivo subido (object URL), útil aunque R2 no tenga URL pública. */
  previewUrl: string | null;
};

/** Mensaje en español para un fallo al pedir la URL o al subir. */
export function describeUploadError(error: unknown): string {
  const e = error instanceof ApiError ? error : ApiError.network();
  if (e.code === 'STORAGE_NOT_CONFIGURED') {
    return 'El almacenamiento de imágenes no está configurado en este entorno. Puedes guardar sin imagen.';
  }
  if (e.code === 'INVALID_FILE') return e.message;
  if (e.code === 'UPLOAD_FAILED') {
    return 'El almacenamiento rechazó la subida (la URL pudo caducar). Inténtalo de nuevo.';
  }
  if (e.status === 0)
    return 'No pudimos conectar para subir la imagen. Revisa tu conexión e inténtalo de nuevo.';
  if (e.status === 400) return 'El servidor rechazó la imagen (tipo o tamaño no permitido).';
  if (e.status === 401 || e.status === 403) return 'No tienes permiso para subir imágenes.';
  return 'No se pudo subir la imagen. Inténtalo de nuevo en unos minutos.';
}

type State =
  | { phase: 'idle' }
  | { phase: 'uploading'; progress: number; name: string }
  | { phase: 'done'; name: string; previewUrl: string | null }
  | { phase: 'error'; message: string };

/**
 * Subida de imágenes a R2: valida tipo/tamaño igual que el backend, pide `POST /media/presign`, hace
 * `PUT` directo a la URL prefirmada (sin Authorization; ver `putToPresignedUrl`), muestra progreso y
 * vista previa, y entrega la clave resultante con `onUploaded`. Un error nunca bloquea el formulario.
 */
export function ImageUploader({
  folder,
  label,
  onUploaded,
  disabled = false,
  hint,
}: {
  folder: MediaFolder;
  label: string;
  onUploaded: (result: UploadResult) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ phase: 'idle' });

  const onChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Permite elegir el mismo archivo de nuevo tras un error.
    if (inputRef.current) inputRef.current.value = '';
    if (!file) return;

    const invalid = validateImageFile(file);
    if (invalid) {
      setState({ phase: 'error', message: invalid });
      return;
    }
    setState({ phase: 'uploading', progress: 0, name: file.name });
    try {
      const uploaded = await uploadImage(file, folder, (progress) =>
        setState((s) => (s.phase === 'uploading' ? { ...s, progress } : s)),
      );
      const previewUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : null;
      setState({ phase: 'done', name: file.name, previewUrl });
      onUploaded({ ...uploaded, previewUrl });
    } catch (error) {
      setState({ phase: 'error', message: describeUploadError(error) });
    }
  };

  const uploading = state.phase === 'uploading';
  const percent = uploading ? Math.round(state.progress * 100) : 0;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACCEPT_IMAGES}
        disabled={disabled || uploading}
        aria-describedby={hintId}
        onChange={onChange}
        className="block w-full text-sm file:mr-4 file:h-11 file:border file:border-ink file:bg-transparent file:px-4 file:text-sm hover:file:bg-ink hover:file:text-background"
      />
      <p id={hintId} className="text-sm text-muted">
        {hint ?? `JPG, PNG o WebP, máximo ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`}
      </p>

      {uploading && (
        <div role="status" className="text-sm">
          <p>
            Subiendo {state.name}… {percent}%
          </p>
          <progress
            max={100}
            value={percent}
            aria-label={`Progreso de la subida de ${state.name}`}
            className="mt-1 h-2 w-full"
          />
        </div>
      )}

      {state.phase === 'done' && (
        <div role="status" className="flex items-center gap-3 text-sm text-success">
          {state.previewUrl && (
            <img
              src={state.previewUrl}
              alt={`Vista previa de ${state.name}`}
              className="size-16 border border-line object-cover"
            />
          )}
          <span>Imagen subida: {state.name}</span>
        </div>
      )}

      <div role="alert">
        {state.phase === 'error' && <p className="text-sm text-destructive">{state.message}</p>}
      </div>
    </div>
  );
}
