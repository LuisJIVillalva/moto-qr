import { palette } from '@moto-qr/shared';
import { StyleSheet } from 'react-native';

/**
 * Tema "oscuro deportivo" (spec visual-identity). Los colores salen de la paleta
 * compartida con la ficha web, cuyo contraste WCAG AA verifica un test en `shared`.
 */
export const colors = {
  background: palette.background,
  surface: palette.surface,
  surfaceRaised: palette.surfaceRaised,
  border: palette.border,
  text: palette.text,
  muted: palette.textMuted,
  primary: palette.accent,
  primaryText: palette.onAccent,
  emergency: palette.emergency,
  onEmergency: palette.onEmergency,
  error: palette.emergency,
  call: palette.call,
} as const;

/** Barlow Condensed (OFL): títulos y datos vitales. Se carga en el layout raíz. */
export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displayHeavy: 'BarlowCondensed_800ExtraBold',
  displaySemi: 'BarlowCondensed_600SemiBold',
} as const;

export const radius = { card: 18, control: 14, pill: 999 } as const;

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 34,
    lineHeight: 38,
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 6,
  },
  body: { fontSize: 17, lineHeight: 24, color: colors.text },
  muted: { fontSize: 15, lineHeight: 21, color: colors.muted },
  label: {
    fontFamily: fonts.displaySemi,
    fontSize: 17,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
    minHeight: 52,
  },
  inputError: { borderColor: colors.error, borderWidth: 2 },
  error: { color: colors.error, fontSize: 15, fontWeight: '600' },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.control,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
  },
  buttonText: {
    fontFamily: fonts.display,
    color: colors.primaryText,
    fontSize: 21,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  secondaryButton: {
    borderColor: colors.border,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
    borderRadius: radius.control,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
  },
  secondaryButtonText: {
    fontFamily: fonts.display,
    color: colors.text,
    fontSize: 21,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  dangerButtonText: {
    fontFamily: fonts.display,
    color: colors.emergency,
    fontSize: 21,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  disabled: { opacity: 0.45 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.displaySemi, fontSize: 19, color: colors.text },
  chipTextSelected: { color: colors.primaryText },
});
