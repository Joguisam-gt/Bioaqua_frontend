import { api } from '~/api/client';
import { ApiError, unwrap } from '~/api/errors';
import type { components } from '~/api/schema';

export type PresignRequest = components['schemas']['PresignRequest'];
export type PresignResponse = components['schemas']['PresignResponse'];
export type MediaFolder = PresignRequest['folder'];

/** Tipos y tamaño que acepta `POST /media/presign` (`media.validator.js`; MEDIA_MAX_BYTES = 5 MiB por defecto). */
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ACCEPT_IMAGES = ALLOWED_IMAGE_TYPES.join(',');

/** Mensaje de error si el archivo no cumple las reglas del backend; `null` si es válido. */
export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Tipo de archivo no permitido. Usa una imagen JPG, PNG o WebP.';
  }
  if (file.size <= 0) return 'El archivo está vacío.';
  if (file.size > MAX_IMAGE_BYTES) {
    return `La imagen pesa demasiado. El máximo es ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`;
  }
  return null;
}

export async function presignUpload(body: PresignRequest): Promise<PresignResponse> {
  return unwrap<PresignResponse>(await api.POST('/api/v1/media/presign', { body }));
}

/**
 * Sube el archivo con `PUT` directo a la URL prefirmada de R2. NO pasa por el cliente `api`: el PUT va
 * a otro origen y la firma solo cubre `content-type`, así que no puede llevar `Authorization` ni otras
 * cabeceras (ni cookies). Usa XMLHttpRequest solo para poder informar del progreso.
 */
export function putToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.withCredentials = false;
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
      } else {
        reject(new ApiError(xhr.status, 'UPLOAD_FAILED', 'No se pudo subir la imagen.'));
      }
    };
    xhr.onerror = () => reject(ApiError.network());
    xhr.onabort = () => reject(ApiError.network());
    xhr.send(file);
  });
}

export type UploadedImage = { key: string; publicUrl: string | null };

/** Flujo completo: valida, pide la URL prefirmada y sube. Lanza `ApiError`. */
export async function uploadImage(
  file: File,
  folder: MediaFolder,
  onProgress?: (fraction: number) => void,
): Promise<UploadedImage> {
  const invalid = validateImageFile(file);
  if (invalid) throw new ApiError(400, 'INVALID_FILE', invalid);
  const presigned = await presignUpload({
    folder,
    contentType: file.type as AllowedImageType,
    size: file.size,
    filename: file.name.slice(0, 255),
  });
  if (!presigned.uploadUrl || !presigned.key) {
    throw new ApiError(
      502,
      'UPLOAD_FAILED',
      'La respuesta del servidor no incluye la URL de subida.',
    );
  }
  await putToPresignedUrl(presigned.uploadUrl, file, onProgress);
  return { key: presigned.key, publicUrl: presigned.publicUrl ?? null };
}
