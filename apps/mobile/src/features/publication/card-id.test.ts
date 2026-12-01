import { isValidCardId } from '@moto-qr/shared';
import * as Crypto from 'expo-crypto';

import { newCardId } from './card-id';

describe('newCardId', () => {
  it('genera ids válidos con los bytes aleatorios de expo-crypto', () => {
    const spy = jest
      .spyOn(Crypto, 'getRandomBytes')
      .mockImplementation((length) => new Uint8Array(length).fill(10));

    const id = newCardId();
    expect(isValidCardId(id)).toBe(true);
    expect(id).toBe('A'.repeat(22));
    expect(spy).toHaveBeenCalled();
  });

  it('no depende de crypto.getRandomValues global (que Hermes no trae)', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    jest
      .spyOn(Crypto, 'getRandomBytes')
      .mockImplementation((length) => new Uint8Array(length).fill(1));
    try {
      expect(isValidCardId(newCardId())).toBe(true);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
    }
  });
});
