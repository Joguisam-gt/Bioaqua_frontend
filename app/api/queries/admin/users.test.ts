import { describe, expect, it } from 'vitest';

import { sellersQuery } from './crm';
import { userKeys } from './users';

describe('claves de usuarios', () => {
  it('el selector de vendedores del CRM cuelga de userKeys.all: invalidar usuarios lo refresca', () => {
    const key = sellersQuery().queryKey;
    expect(key).toEqual(userKeys.sellers());
    expect(key.slice(0, userKeys.all.length)).toEqual([...userKeys.all]);
    expect(userKeys.list({ page: 1 }).slice(0, 2)).toEqual([...userKeys.all]);
  });
});
