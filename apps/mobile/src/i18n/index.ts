import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { es } from './es';

// Español por defecto. Para sumar idiomas: agregar el recurso y detectar con expo-localization.
void i18n.use(initReactI18next).init({
  resources: { es: { translation: es } },
  lng: 'es',
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
  returnObjects: true,
});

export { i18n };
