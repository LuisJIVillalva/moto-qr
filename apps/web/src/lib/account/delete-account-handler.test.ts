import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { handleDeleteAccount, type DeleteAccountDeps } from './delete-account-handler.ts';

const setup = (overrides: Partial<DeleteAccountDeps> = {}) => {
  const calls: string[] = [];
  const step = (name: string) => () => {
    calls.push(name);
    return Promise.resolve();
  };
  const deps: DeleteAccountDeps = {
    getUserId: () => Promise.resolve('user-1'),
    deletePhoto: step('photo'),
    revokeCard: step('card'),
    deleteUser: step('user'),
    ...overrides,
  };
  return { calls, deps };
};

await describe('handleDeleteAccount', async () => {
  await it('borra la foto, después la ficha y por último la cuenta', async () => {
    const { calls, deps } = setup();
    assert.equal((await handleDeleteAccount(deps)).status, 200);
    assert.deepEqual(calls, ['photo', 'card', 'user']);
  });

  await it('sin sesión responde 401 y no borra nada', async () => {
    const { calls, deps } = setup({ getUserId: () => Promise.resolve(null) });
    assert.equal((await handleDeleteAccount(deps)).status, 401);
    assert.deepEqual(calls, []);
  });

  await it('si no se pudo borrar la foto, no revoca el QR ni informa éxito', async () => {
    const { calls, deps } = setup({ deletePhoto: () => Promise.reject(new Error('storage')) });
    assert.equal((await handleDeleteAccount(deps)).status, 500);
    assert.deepEqual(calls, []);
  });
});
