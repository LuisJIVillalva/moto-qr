/**
 * Configuración de la app por variables de entorno públicas de Expo (EXPO_PUBLIC_*),
 * que se incrustan al compilar. Ver apps/mobile/.env.example.
 */
export interface RemoteConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  /** URL base de la ficha web; el link del QR es <base>/e/<id>. */
  cardBaseUrl: string;
}

export const readRemoteConfig = (
  env: Record<string, string | undefined> = {
    // Acceso estático: Expo lo reemplaza por el valor al compilar.
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL as string | undefined,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string | undefined,
    EXPO_PUBLIC_CARD_BASE_URL: process.env.EXPO_PUBLIC_CARD_BASE_URL as string | undefined,
  },
): RemoteConfig | null => {
  const supabaseUrl = env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const cardBaseUrl = env.EXPO_PUBLIC_CARD_BASE_URL;
  if (!supabaseUrl || !supabaseAnonKey || !cardBaseUrl) return null;
  return { supabaseUrl, supabaseAnonKey, cardBaseUrl };
};
