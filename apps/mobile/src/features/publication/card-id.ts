import { generateCardId } from '@moto-qr/shared';
import * as Crypto from 'expo-crypto';

/**
 * Identificador del link generado con el CSPRNG nativo de expo-crypto: Hermes (el motor
 * JS de React Native) no trae crypto.getRandomValues, que es lo que usa `shared` por defecto.
 */
export const newCardId = (): string => generateCardId((length) => Crypto.getRandomBytes(length));
