import { APP_NAME } from './index';

describe('@moto-qr/shared', () => {
  it('expone el nombre de la app', () => {
    expect(APP_NAME).toBe('MotoQR');
  });
});
