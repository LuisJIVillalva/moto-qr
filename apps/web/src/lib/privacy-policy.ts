/**
 * Contenido tipado de la política de privacidad de MotoQR (/privacidad).
 *
 * Única fuente de verdad para renderizar la página y verificar con tests
 * que están todas las secciones exigidas por la Ley 25.326 y la spec.
 */

export interface PrivacyController {
  name: string;
  email: string;
  city: string;
}

export type ControllerField = keyof PrivacyController;

export type PrivacySectionId =
  | 'responsable'
  | 'datos'
  | 'finalidad'
  | 'transferencia'
  | 'conservacion'
  | 'derechos'
  | 'autoridad';

export interface PrivacySection {
  id: PrivacySectionId;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

/**
 * Datos del responsable del tratamiento.
 * Mientras falte alguno, la página se marca automáticamente como borrador.
 */
export const PRIVACY_CONTROLLER: PrivacyController = {
  name: 'Luis Villalva (MotoQR)',
  email: 'luisjivillalba@gmail.com',
  city: 'Corrientes Capital, Corrientes',
};

/**
 * Poner en `true` únicamente después de la revisión legal del texto.
 * Mientras sea `false`, la página muestra el aviso visible de borrador.
 */
export const PRIVACY_REVIEWED = false;

/** Fecha ISO de última actualización del texto de la política. */
export const PRIVACY_UPDATED_AT = '2026-12-26';

export const REQUIRED_SECTION_IDS: readonly PrivacySectionId[] = [
  'responsable',
  'datos',
  'finalidad',
  'transferencia',
  'conservacion',
  'derechos',
  'autoridad',
];

const hasText = (value: string): boolean => value.trim().length > 0;

/** Devuelve los campos del responsable que todavía no fueron completados. */
export const getMissingControllerFields = (
  controller: PrivacyController = PRIVACY_CONTROLLER,
): ControllerField[] => {
  const missing: ControllerField[] = [];
  if (!hasText(controller.name)) missing.push('name');
  if (!hasText(controller.email)) missing.push('email');
  if (!hasText(controller.city)) missing.push('city');
  return missing;
};

/** Indica si la política debe mostrarse con aviso visible de borrador. */
export const isPrivacyDraft = (
  controller: PrivacyController = PRIVACY_CONTROLLER,
  reviewed: boolean = PRIVACY_REVIEWED,
): boolean => !reviewed || getMissingControllerFields(controller).length > 0;

/** Construye todas las secciones de la política en español claro. */
export const buildPrivacySections = (
  controller: PrivacyController = PRIVACY_CONTROLLER,
): PrivacySection[] => {
  const name = hasText(controller.name) ? controller.name.trim() : '[Completar nombre]';
  const email = hasText(controller.email) ? controller.email.trim() : '[Completar email]';
  const city = hasText(controller.city) ? controller.city.trim() : '[Completar ciudad]';

  return [
    {
      id: 'responsable',
      title: '1. Responsable y contacto',
      paragraphs: [
        `El responsable del tratamiento de los datos de MotoQR es ${name}, con domicilio en ${city}, Argentina.`,
        `Para consultas o reclamos sobre tus datos personales podés escribir a ${email}.`,
      ],
    },
    {
      id: 'datos',
      title: '2. Qué datos tratamos y dónde se guardan',
      paragraphs: [
        'MotoQR aplica el principio de minimización: solo guardamos los datos que decidís cargar para que estén disponibles ante una emergencia, más el correo de tu cuenta de Google para que puedas administrar tu ficha.',
      ],
      bullets: [
        'Ficha médica de emergencia y foto opcional: nombre para mostrar, grupo sanguíneo y los datos opcionales que elijas cargar (alergias, condiciones críticas, medicación, cobertura médica, donante de órganos, observaciones, contactos de emergencia y foto sin metadatos EXIF). Se guardan en Supabase (infraestructura AWS en São Paulo, Brasil).',
        'Correo electrónico de Google: se usa únicamente para autenticarte cuando activás tu sticker, editás tus datos, reemplazás un QR o borrás tu ficha. Nunca se muestra al escanear el QR.',
        'Aplicación web (PWA): servida a través de Vercel. Ni esta política ni la lectura pública de una ficha usan analítica ni cookies de seguimiento; el inicio de sesión del titular utiliza solo cookies técnicas estrictamente necesarias.',
        'Protección contra abuso (rate limiting): al abrir una ficha pública procesamos un hash criptográfico de la dirección IP para limitar pedidos excesivos. No guardamos la IP en texto plano.',
      ],
    },
    {
      id: 'finalidad',
      title: '3. Finalidad y base legal',
      paragraphs: [
        'La única finalidad del tratamiento es permitir que un paramédico, personal de salud o testigo pueda ver rápidamente tus datos vitales al escanear el código QR de tu casco o moto en caso de accidente.',
        'Los datos de salud son datos sensibles según la Ley 25.326 de Protección de Datos Personales (Argentina). La base legal es tu consentimiento expreso e informado, otorgado al activar tu sticker y cargar tu ficha. No vendemos, cedemos ni usamos tus datos con fines comerciales o publicitarios.',
      ],
    },
    {
      id: 'transferencia',
      title: '4. Transferencia internacional de datos',
      paragraphs: [
        'Para brindar el servicio utilizamos proveedores tecnológicos en la nube cuyos servidores se encuentran fuera de la República Argentina: Supabase (base de datos y almacenamiento privado en AWS São Paulo, Brasil) y Vercel (entrega de la aplicación web).',
        'Estos proveedores actúan como encargados del tratamiento bajo medidas técnicas de cifrado en tránsito (TLS) y en reposo.',
      ],
    },
    {
      id: 'conservacion',
      title: '5. Conservación y eliminación',
      paragraphs: [
        'Conservamos tu ficha médica y tu foto mientras mantengas activo tu código QR para que siga funcionando ante una emergencia.',
        'Cuando borrás todos tus datos o reemplazás tu sticker, el payload médico y la foto del QR revocado se eliminan de inmediato del servidor y el enlace anterior deja de mostrar información para siempre.',
        'Al borrar todos tus datos también eliminamos tu cuenta de MotoQR, incluido tu correo de Google. Del sticker queda solo su código revocado, sin ningún vínculo con vos.',
      ],
    },
    {
      id: 'derechos',
      title: '6. Tus derechos y cómo ejercerlos',
      paragraphs: [
        'De acuerdo con la Ley 25.326, tenés derecho de acceso, rectificación, actualización y supresión de tus datos personales en cualquier momento.',
      ],
      bullets: [
        'Editar o quitar datos y foto: ingresá a /mi-ficha con tu cuenta de Google para actualizar cualquier campo, dejar vacíos los opcionales o quitar tu foto.',
        'Reemplazar tu sticker: si perdés o cambiás el casco y comprás un MotoQR nuevo, podés vincularlo desde tu cuenta revocando permanentemente el anterior.',
        'Borrar todos mis datos: desde /mi-ficha podés usar "Borrar todos mis datos" para eliminar inmediatamente tu ficha médica, tu foto y tu cuenta, y revocar el QR.',
        `También podés ejercer estos derechos escribiendo a ${email}.`,
      ],
    },
    {
      id: 'autoridad',
      title: '7. Autoridad de control',
      paragraphs: [
        'La Agencia de Acceso a la Información Pública (AAIP), en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.',
      ],
    },
  ];
};
