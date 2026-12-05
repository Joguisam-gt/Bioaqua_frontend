import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fail, ok } from '../../../tests/apiMock';
import { ImageUploader } from './ImageUploader';

const post = vi.hoisted(() => vi.fn());
vi.mock('~/api/client', () => ({ api: { POST: post } }));

/** XMLHttpRequest simulado: registra método, URL, cabeceras y cuerpo del PUT directo a R2. */
class FakeXhr {
  static last: FakeXhr | null = null;
  static status = 200;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: unknown;
  withCredentials = false;
  status = 0;
  upload: { onprogress: ((e: unknown) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name.toLowerCase()] = value;
  }
  send(body: unknown) {
    this.body = body;
    FakeXhr.last = this;
    queueMicrotask(() => {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
      this.status = FakeXhr.status;
      this.onload?.();
    });
  }
}

const file = (name: string, type: string, size = 1000) => {
  const f = new File([new Uint8Array(1)], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

const PRESIGN = {
  uploadUrl: 'https://bucket.r2.example/products/2026/11/abc.png?X-Amz-Signature=sig',
  key: 'products/2026/11/abc.png',
  publicUrl: 'https://cdn.example/products/2026/11/abc.png',
  expiresIn: 300,
};

beforeEach(() => {
  post.mockReset();
  FakeXhr.last = null;
  FakeXhr.status = 200;
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:preview' }));
});
afterEach(() => vi.unstubAllGlobals());

const setup = () => {
  const onUploaded = vi.fn();
  render(<ImageUploader folder="products" label="Agregar imagen" onUploaded={onUploaded} />);
  return { onUploaded, input: screen.getByLabelText('Agregar imagen') as HTMLInputElement };
};

describe('ImageUploader', () => {
  it('rechaza un tipo no permitido sin llamar a la API', async () => {
    const { input, onUploaded } = setup();
    // `applyAccept: false`: el filtro `accept` del input no debe ser la única defensa.
    await userEvent.setup({ applyAccept: false }).upload(input, file('a.gif', 'image/gif'));
    expect(await screen.findByText(/Tipo de archivo no permitido/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it('rechaza un archivo de más de 5 MB sin llamar a la API', async () => {
    const { input } = setup();
    await userEvent.upload(input, file('grande.png', 'image/png', 5 * 1024 * 1024 + 1));
    expect(await screen.findByText(/pesa demasiado/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('pide la URL prefirmada y hace PUT directo con solo Content-Type (sin Authorization)', async () => {
    post.mockResolvedValueOnce(ok(PRESIGN));
    const { input, onUploaded } = setup();
    const png = file('foto.png', 'image/png', 2048);
    await userEvent.upload(input, png);

    await waitFor(() => expect(onUploaded).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith('/api/v1/media/presign', {
      body: { folder: 'products', contentType: 'image/png', size: 2048, filename: 'foto.png' },
    });
    const xhr = FakeXhr.last!;
    expect(xhr.method).toBe('PUT');
    expect(xhr.url).toBe(PRESIGN.uploadUrl);
    expect(xhr.headers).toEqual({ 'content-type': 'image/png' }); // ni Authorization ni otras
    expect(xhr.withCredentials).toBe(false);
    expect(xhr.body).toBe(png);
    expect(onUploaded).toHaveBeenCalledWith({
      key: PRESIGN.key,
      publicUrl: PRESIGN.publicUrl,
      previewUrl: 'blob:preview',
    });
    expect(
      await screen.findByRole('img', { name: /Vista previa de foto.png/ }),
    ).toBeInTheDocument();
  });

  it('R2 sin configurar: muestra el mensaje y no bloquea (puede reintentar o seguir sin imagen)', async () => {
    post.mockResolvedValueOnce(
      fail(503, 'STORAGE_NOT_CONFIGURED', 'El almacenamiento de imágenes no está configurado'),
    );
    const { input, onUploaded } = setup();
    await userEvent.upload(input, file('foto.jpg', 'image/jpeg'));
    expect(await screen.findByText(/no está configurado en este entorno/)).toBeInTheDocument();
    expect(screen.getByText(/Puedes guardar sin imagen/)).toBeInTheDocument();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(input).toBeEnabled();
  });

  it('si el PUT falla (p. ej. URL caducada) lo informa y no entrega la clave', async () => {
    post.mockResolvedValueOnce(ok(PRESIGN));
    FakeXhr.status = 403;
    const { input, onUploaded } = setup();
    await userEvent.upload(input, file('foto.webp', 'image/webp'));
    expect(await screen.findByText(/rechazó la subida/)).toBeInTheDocument();
    expect(onUploaded).not.toHaveBeenCalled();
  });
});
