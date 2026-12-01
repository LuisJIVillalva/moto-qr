import { emergencyProfileSchema, type EmergencyProfile } from '@moto-qr/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ProfileForm } from './ProfileForm';

const setup = async (
  initialProfile: Parameters<typeof ProfileForm>[0]['initialProfile'] = null,
) => {
  const onSubmit = jest.fn<undefined, [EmergencyProfile]>();
  await render(<ProfileForm initialProfile={initialProfile} onSubmit={onSubmit} />);
  return { onSubmit };
};

const type = (label: string | RegExp, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const save = () => fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

describe('ProfileForm', () => {
  it('guarda una ficha con nombre y grupo sanguíneo, normalizando los datos', async () => {
    const { onSubmit } = await setup();

    await type('Nombre para mostrar', '  Juan   Pérez ');
    await fireEvent.press(screen.getByRole('radio', { name: 'O+' }));
    await type('Alergias (una por línea)', 'Penicilina\n\n  Látex ');
    await save();

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      displayName: 'Juan Pérez',
      bloodType: 'O+',
      allergies: ['Penicilina', 'Látex'],
      contacts: [],
    });
  });

  it('acepta "No sé" como grupo sanguíneo', async () => {
    const { onSubmit } = await setup();
    await type('Nombre para mostrar', 'Ana');
    await fireEvent.press(screen.getByRole('radio', { name: 'No sé' }));
    await save();

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ bloodType: 'unknown' });
  });

  it('pide el nombre y el grupo sanguíneo', async () => {
    const { onSubmit } = await setup();
    await save();

    expect(await screen.findByText('Ingresá un nombre.')).toBeVisible();
    expect(screen.getByText('Elegí tu grupo sanguíneo (o "No sé").')).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('muestra el error junto a la fecha de nacimiento futura', async () => {
    const { onSubmit } = await setup();
    await type('Nombre para mostrar', 'Ana');
    await fireEvent.press(screen.getByRole('radio', { name: 'A-' }));
    await type('Fecha de nacimiento (AAAA-MM-DD)', '2999-01-01');
    await save();

    expect(await screen.findByText('La fecha de nacimiento no puede ser futura.')).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('muestra el error junto al teléfono inválido del contacto', async () => {
    const { onSubmit } = await setup();
    await type('Nombre para mostrar', 'Ana');
    await fireEvent.press(screen.getByRole('radio', { name: 'A-' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar contacto' }));
    await type('Nombre', 'María');
    await type(/Teléfono con código de país/, '1155550000');
    await save();

    expect(await screen.findByText(/Ingresá el teléfono con código de país/)).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('marca el primer contacto como principal y limita a 3 contactos', async () => {
    await setup();
    const add = () => fireEvent.press(screen.getByRole('button', { name: 'Agregar contacto' }));

    await add();
    expect(screen.getByText('Contacto principal')).toBeVisible();
    await add();
    await add();
    expect(screen.getByText('Contacto 3')).toBeVisible();

    expect(screen.getByRole('button', { name: 'Agregar contacto' })).toBeDisabled();
    expect(screen.getByText('Podés cargar hasta 3 contactos.')).toBeVisible();
    await add();
    expect(screen.queryByText('Contacto 4')).toBeNull();
  });

  it('carga los datos de una ficha existente para editarla', async () => {
    const profile = emergencyProfileSchema.parse({
      displayName: 'Juan',
      bloodType: 'B+',
      allergies: ['Penicilina', 'Látex'],
      contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
    });
    const { onSubmit } = await setup(profile);

    expect(screen.getByLabelText('Nombre para mostrar')).toHaveDisplayValue('Juan');
    expect(screen.getByLabelText('Alergias (una por línea)')).toHaveDisplayValue(
      'Penicilina\nLátex',
    );
    await save();

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    expect(onSubmit.mock.calls[0]?.[0]).toEqual(profile);
  });
});
