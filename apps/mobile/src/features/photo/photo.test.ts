import { base64ToBytes, hasExifSegment, pickPhoto, type PhotoDeps } from './photo';

const deps = (overrides: Partial<PhotoDeps> = {}): PhotoDeps => ({
  requestPermission: jest.fn(() => Promise.resolve(true)),
  launch: jest.fn(() => Promise.resolve('file:///foto.jpg')),
  process: jest.fn(() => Promise.resolve('QUJD')),
  sha256: jest.fn((value: string) => Promise.resolve(`hash-de-${value}`)),
  discard: jest.fn(),
  ...overrides,
});

describe('pickPhoto', () => {
  it('procesa la foto elegida y calcula su hash', async () => {
    const d = deps();
    expect(await pickPhoto('library', d)).toEqual({
      status: 'ok',
      photo: { base64: 'QUJD', hash: 'hash-de-QUJD' },
    });
    expect(d.process).toHaveBeenCalledWith('file:///foto.jpg');
  });

  it('borra la copia original del selector (puede tener metadatos)', async () => {
    const d = deps();
    await pickPhoto('library', d);
    expect(d.discard).toHaveBeenCalledWith('file:///foto.jpg');
  });

  it('borra la copia original aunque falle el procesamiento', async () => {
    const d = deps({ process: () => Promise.reject(new Error('falló')) });
    await expect(pickPhoto('library', d)).rejects.toThrow('falló');
    expect(d.discard).toHaveBeenCalledWith('file:///foto.jpg');
  });

  it('pide el permiso de la fuente elegida', async () => {
    const d = deps();
    await pickPhoto('camera', d);
    expect(d.requestPermission).toHaveBeenCalledWith('camera');
    expect(d.launch).toHaveBeenCalledWith('camera');
  });

  it('si el usuario niega el permiso no abre el selector', async () => {
    const d = deps({ requestPermission: () => Promise.resolve(false) });
    expect(await pickPhoto('library', d)).toEqual({ status: 'denied' });
    expect(d.launch).not.toHaveBeenCalled();
  });

  it('si el usuario cancela no procesa nada', async () => {
    const d = deps({ launch: () => Promise.resolve(null) });
    expect(await pickPhoto('library', d)).toEqual({ status: 'cancelled' });
    expect(d.process).not.toHaveBeenCalled();
  });
});

describe('base64ToBytes', () => {
  it('decodifica base64 a bytes', () => {
    expect(Array.from(base64ToBytes('QUJD'))).toEqual([65, 66, 67]);
  });
});

describe('hasExifSegment', () => {
  const jpegWithExif = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0xff, 0xd9,
  ]);

  it('detecta un segmento EXIF', () => {
    // El marcador APP1 empieza en el índice 2: bytes FF E1, largo y "Exif".
    expect(hasExifSegment(jpegWithExif.slice(0))).toBe(true);
  });

  it('un JPEG sin EXIF no lo tiene', () => {
    expect(hasExifSegment(new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43, 0xff, 0xd9]))).toBe(
      false,
    );
  });
});
