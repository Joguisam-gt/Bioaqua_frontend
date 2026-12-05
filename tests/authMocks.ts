import { vi } from 'vitest';

import type { AuthHttp } from '~/api/auth';
import { ApiError } from '~/api/errors';
import { createCrossTab } from '~/auth/crossTab';
import { createSessionManager } from '~/auth/session';

/** Web Locks simulado: exclusivo y FIFO por nombre, compartido entre "pestañas". */
export function createMockLocks() {
  const tails = new Map<string, Promise<unknown>>();
  let active = 0;
  let maxActive = 0;
  const request = vi.fn(
    (name: string, _options: unknown, callback: (lock: unknown) => Promise<unknown>) => {
      const previous = tails.get(name) ?? Promise.resolve();
      const run = previous.then(async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        try {
          return await callback({ name, mode: 'exclusive' });
        } finally {
          active--;
        }
      });
      tails.set(
        name,
        run.catch(() => undefined),
      );
      return run;
    },
  );
  return {
    locks: { request } as unknown as LockManager,
    request,
    maxConcurrent: () => maxActive,
  };
}

/** BroadcastChannel simulado: entrega (asíncrona) a las demás instancias con el mismo nombre. */
export class MockBroadcastChannel {
  static instances = new Set<MockBroadcastChannel>();
  static sent: unknown[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  readonly name: string;

  constructor(name: string) {
    this.name = name;
    MockBroadcastChannel.instances.add(this);
  }

  postMessage(data: unknown) {
    MockBroadcastChannel.sent.push(data);
    for (const other of MockBroadcastChannel.instances) {
      if (other !== this && other.name === this.name) {
        queueMicrotask(() => other.onmessage?.({ data } as MessageEvent));
      }
    }
  }

  close() {
    MockBroadcastChannel.instances.delete(this);
  }

  static reset() {
    MockBroadcastChannel.instances.clear();
    MockBroadcastChannel.sent = [];
  }
}

export const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** Espera a que se vacíen microtareas y temporizadores cortos. */
export const flush = async () => {
  for (let i = 0; i < 5; i++) await tick();
};

export function fakeJwt(sub: string, extra = ''): string {
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b64({ alg: 'HS256' })}.${b64({ sub, extra })}.firma`;
}

export const USERS = {
  admin: { id: 'u-admin', email: 'admin@bioaqua.test', fullName: 'Ana Admin', role: 'ADMIN' },
  mercadeo: {
    id: 'u-merc',
    email: 'mer@bioaqua.test',
    fullName: 'Marta Mercadeo',
    role: 'MERCADEO',
  },
  ventas: { id: 'u-ventas', email: 'ven@bioaqua.test', fullName: 'Víctor Ventas', role: 'VENTAS' },
} as const;

export const PERMS = {
  admin: [
    'blog:manage',
    'catalog:manage',
    'crm:access',
    'crm:delete',
    'crm:reassign',
    'distributors:manage',
    'media:manage',
    'users:manage',
  ],
  mercadeo: ['blog:manage', 'catalog:manage', 'distributors:manage', 'media:manage'],
  ventas: ['crm:access'],
} as const;

export type Who = keyof typeof USERS;

/**
 * Servidor de auth simulado con la semántica del backend: cada refresh rota la cookie; presentar una
 * cookie ya rotada revoca la familia entera (SESSION_REVOKED). La cookie es compartida (como el
 * almacén de cookies del navegador) y se lee al ENVIAR la petición.
 */
export function createFakeAuthServer({ latencyMs = 5, who = 'admin' as Who } = {}) {
  let cookie: string | null = null;
  let counter = 0;
  const rotated = new Set<string>();
  let familyRevoked = false;
  let user: Who = who;

  const issue = () => fakeJwt(USERS[user].id, String(++counter));

  return {
    get cookie() {
      return cookie;
    },
    get familyRevoked() {
      return familyRevoked;
    },
    setUser(next: Who) {
      user = next;
    },
    /** Simula una sesión abierta (cookie presente). */
    openSession() {
      cookie = `c${++counter}`;
      familyRevoked = false;
    },
    async refresh(): Promise<string> {
      const presented = cookie;
      await tick(latencyMs);
      if (!presented) throw new ApiError(401, 'UNAUTHORIZED', 'Sesión no válida.');
      if (familyRevoked || rotated.has(presented)) {
        familyRevoked = true;
        cookie = null;
        throw new ApiError(401, 'SESSION_REVOKED', 'La sesión fue revocada.');
      }
      rotated.add(presented);
      cookie = `c${++counter}`;
      return issue();
    },
    async login(): Promise<string> {
      await tick(latencyMs);
      cookie = `c${++counter}`;
      familyRevoked = false;
      return issue();
    },
    async logout(): Promise<void> {
      const presented = cookie;
      await tick(latencyMs);
      if (presented) rotated.add(presented);
      cookie = null;
    },
    profile() {
      return { user: { ...USERS[user], isActive: true }, permissions: [...PERMS[user]] };
    },
  };
}

export type FakeAuthServer = ReturnType<typeof createFakeAuthServer>;

/** `AuthHttp` (vi.fn) respaldado por el servidor simulado. */
export function createMockHttp(server: FakeAuthServer) {
  const http = {
    login: vi.fn(async () => ({
      accessToken: await server.login(),
      user: server.profile().user,
    })),
    refresh: vi.fn(() => server.refresh()),
    logout: vi.fn(() => server.logout()),
    me: vi.fn(async () => server.profile()),
  } satisfies AuthHttp;
  return http;
}

/** Una "pestaña": gestor de sesión propio, con su token en memoria, sobre locks y canal compartidos. */
export function createTab(
  server: FakeAuthServer,
  locks: LockManager | undefined,
  options: { channel?: boolean } = {},
) {
  let token: string | null = null;
  const tokens = {
    get: () => token,
    set: (t: string) => {
      token = t;
    },
    clear: () => {
      token = null;
    },
  };
  const http = createMockHttp(server);
  const crossTab = createCrossTab(() => ({
    locks,
    createChannel:
      options.channel === false ? undefined : (n) => new MockBroadcastChannel(n) as never,
  }));
  const session = createSessionManager({ http, tokens, crossTab });
  session.start();
  return { session, http, tokens };
}
