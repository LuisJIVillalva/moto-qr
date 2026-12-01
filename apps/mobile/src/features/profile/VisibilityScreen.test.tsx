import {
  DEFAULT_VISIBILITY,
  emergencyProfileSchema,
  toPublicProjection,
  type Visibility,
} from '@moto-qr/shared';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { VisibilityScreen } from './VisibilityScreen';

const profile = emergencyProfileSchema.parse({
  displayName: 'Juan',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  insurance: { provider: 'OSDE' },
});

describe('VisibilityScreen', () => {
  it('muestra un interruptor por campo con los valores actuales', async () => {
    await render(<VisibilityScreen visibility={DEFAULT_VISIBILITY} onChange={jest.fn()} />);

    expect(screen.getByLabelText('Grupo sanguíneo')).toHaveProp('value', true);
    expect(screen.getByLabelText('Cobertura médica')).toHaveProp('value', false);
  });

  it('ocultar un campo lo saca de la proyección pública', async () => {
    const onChange = jest.fn<undefined, [Visibility]>();
    await render(<VisibilityScreen visibility={DEFAULT_VISIBILITY} onChange={onChange} />);

    await fireEvent(screen.getByLabelText('Alergias'), 'valueChange', false);

    const updated = onChange.mock.calls[0]?.[0];
    if (!updated) throw new Error('onChange no fue llamado');
    expect(updated.allergies).toBe(false);
    expect(toPublicProjection(profile, updated)).not.toHaveProperty('allergies');
    // El resto no cambia.
    expect({ ...updated, allergies: true }).toEqual(DEFAULT_VISIBILITY);
  });

  it('hacer público un campo lo agrega a la proyección', async () => {
    const onChange = jest.fn<undefined, [Visibility]>();
    await render(<VisibilityScreen visibility={DEFAULT_VISIBILITY} onChange={onChange} />);

    await fireEvent(screen.getByLabelText('Cobertura médica'), 'valueChange', true);

    const updated = onChange.mock.calls[0]?.[0];
    if (!updated) throw new Error('onChange no fue llamado');
    expect(toPublicProjection(profile, updated).insurance).toEqual({ provider: 'OSDE' });
  });
});
