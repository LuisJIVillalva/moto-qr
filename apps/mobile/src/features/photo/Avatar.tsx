import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, View } from 'react-native';

import { colors } from '@/ui/theme';

import type { StoredPhoto } from './photo';

/** Foto circular del motociclista, o un ícono si no tiene foto. */
export function Avatar({
  photo,
  size = 96,
  label,
}: {
  photo: StoredPhoto | null;
  size?: number;
  label: string;
}) {
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'hidden' as const,
  };

  return (
    <View style={frame} accessibilityRole="image" accessibilityLabel={label} testID="avatar">
      {photo ? (
        <Image
          testID="avatar-photo"
          source={{ uri: `data:image/jpeg;base64,${photo.base64}` }}
          style={{ width: size, height: size }}
        />
      ) : (
        <Ionicons name="person" size={size * 0.5} color={colors.muted} />
      )}
    </View>
  );
}
