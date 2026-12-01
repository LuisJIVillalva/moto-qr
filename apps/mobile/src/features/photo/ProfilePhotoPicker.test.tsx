import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import type { PickPhotoResult } from './photo';
import { ProfilePhotoPicker } from './ProfilePhotoPicker';

const PHOTO = { base64: 'QUJD', hash: 'hash-1' };

/** Responde los diálogos nativos eligiendo, en orden, los botones indicados. */
const answerAlerts = (...labels: string[]) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    const label = labels.shift();
    buttons?.find((button) => button.text === label)?.onPress?.();
  });

const setup = async ({
  photo = null,
  result = { status: 'ok', photo: PHOTO },
}: { photo?: typeof PHOTO | null; result?: PickPhotoResult } = {}) => {
  const pick = jest.fn((_source: 'library' | 'camera') => Promise.resolve(result));
  const onSave = jest.fn(() => Promise.resolve());
  const onRemove = jest.fn(() => Promise.resolve());
  await render(
    <ProfilePhotoPicker photo={photo} pick={pick} onSave={onSave} onRemove={onRemove} />,
  );
  return { pick, onSave, onRemove };
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ProfilePhotoPicker', () => {
  it('sin foto muestra el ícono y explica que la foto es privada', async () => {
    await setup();
    expect(screen.getByLabelText('Sin foto')).toBeVisible();
    expect(screen.queryByTestId('avatar-photo')).toBeNull();
    expect(screen.getByText(/Es privada/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Quitar foto' })).toBeNull();
  });

  it('agrega una foto desde la galería y la guarda', async () => {
    answerAlerts('Galería');
    const { pick, onSave } = await setup();

    await fireEvent.press(screen.getByRole('button', { name: 'Agregar foto' }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(PHOTO);
    });
    expect(pick).toHaveBeenCalledWith('library');
  });

  it('puede usar la cámara', async () => {
    answerAlerts('Cámara');
    const { pick } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar foto' }));
    await waitFor(() => {
      expect(pick).toHaveBeenCalledWith('camera');
    });
  });

  it('si el usuario cancela la elección de fuente no hace nada', async () => {
    answerAlerts('Cancelar');
    const { pick } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar foto' }));
    expect(pick).not.toHaveBeenCalled();
  });

  it('con el permiso denegado explica cómo habilitarlo y ofrece abrir los ajustes', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const alert = answerAlerts('Galería', 'Abrir ajustes');
    const { onSave } = await setup({ result: { status: 'denied' } });

    await fireEvent.press(screen.getByRole('button', { name: 'Agregar foto' }));
    await waitFor(() => {
      expect(alert).toHaveBeenCalledWith(
        'Sin permiso',
        expect.stringContaining('ajustes'),
        expect.any(Array),
      );
    });
    expect(openSettings).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('con foto la muestra y permite quitarla tras confirmar', async () => {
    answerAlerts('Quitar');
    const { onRemove } = await setup({ photo: PHOTO });

    expect(screen.getByTestId('avatar-photo')).toHaveProp('source', {
      uri: 'data:image/jpeg;base64,QUJD',
    });
    expect(screen.getByRole('button', { name: 'Cambiar foto' })).toBeVisible();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar foto' }));
    await waitFor(() => {
      expect(onRemove).toHaveBeenCalled();
    });
  });

  it('no quita la foto si el usuario cancela', async () => {
    answerAlerts('Cancelar');
    const { onRemove } = await setup({ photo: PHOTO });
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar foto' }));
    expect(onRemove).not.toHaveBeenCalled();
  });
});
