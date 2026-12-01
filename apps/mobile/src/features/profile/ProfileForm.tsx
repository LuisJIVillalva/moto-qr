import {
  BLOOD_TYPES,
  MAX_CONTACTS,
  ORGAN_DONOR_OPTIONS,
  type EmergencyProfile,
} from '@moto-qr/shared';
import { Controller, useFieldArray, useForm, type Control, type FieldPath } from 'react-hook-form';
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { ui } from '@/ui/theme';

import {
  emptyProfileForm,
  profileFormResolver,
  profileToFormValues,
  type ProfileFormValues,
} from './profile-form';

type FormControl = Control<ProfileFormValues, unknown, EmergencyProfile>;

/** Las claves de error de @moto-qr/shared ("profile.phone.invalid") viven bajo `errors.`. */
const errorText = (t: TFunction, message: string | undefined): string | undefined =>
  message === undefined ? undefined : t(`errors.${message}`, { defaultValue: t('errors.generic') });

function TextField({
  control,
  name,
  label,
  multiline = false,
  keyboardType = 'default',
}: {
  control: FormControl;
  name: FieldPath<ProfileFormValues>;
  label: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'numbers-and-punctuation';
}) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = errorText(t, fieldState.error?.message);
        return (
          <View style={{ gap: 4 }}>
            <Text style={ui.label}>{label}</Text>
            <TextInput
              accessibilityLabel={label}
              testID={name}
              value={typeof field.value === 'string' ? field.value : ''}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              multiline={multiline}
              keyboardType={keyboardType}
              autoCorrect={false}
              style={[
                ui.input,
                multiline && { minHeight: 88 },
                error !== undefined && ui.inputError,
              ]}
            />
            {error !== undefined && (
              <Text accessibilityRole="alert" style={ui.error}>
                {error}
              </Text>
            )}
          </View>
        );
      }}
    />
  );
}

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  labelFor,
}: {
  label: string;
  options: readonly T[];
  value: T | '';
  onChange: (value: T) => void;
  labelFor: (option: T) => string;
}) {
  return (
    <View style={{ gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={ui.label}>{label}</Text>
      <View style={ui.chips}>
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={labelFor(option)}
              onPress={() => {
                onChange(option);
              }}
              style={[ui.chip, selected && ui.chipSelected]}
            >
              <Text style={[ui.chipText, selected && ui.chipTextSelected]}>{labelFor(option)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ProfileForm({
  initialProfile,
  onSubmit,
  header,
}: {
  initialProfile: EmergencyProfile | null;
  onSubmit: (profile: EmergencyProfile) => Promise<void> | void;
  /** Contenido arriba del formulario (la foto del perfil). */
  header?: ReactNode;
}) {
  const { t } = useTranslation();
  const { control, handleSubmit } = useForm<ProfileFormValues, unknown, EmergencyProfile>({
    defaultValues: initialProfile ? profileToFormValues(initialProfile) : emptyProfileForm,
    resolver: profileFormResolver,
  });
  const contacts = useFieldArray({ control, name: 'contacts' });
  const atContactLimit = contacts.fields.length >= MAX_CONTACTS;

  return (
    <Screen>
      {header}
      <TextField control={control} name="displayName" label={t('profile.displayName')} />

      <Controller
        control={control}
        name="bloodType"
        render={({ field, fieldState }) => (
          <View style={{ gap: 4 }}>
            <Chips
              label={t('profile.bloodType')}
              options={BLOOD_TYPES}
              value={field.value}
              onChange={field.onChange}
              labelFor={(option) => (option === 'unknown' ? t('profile.bloodTypeUnknown') : option)}
            />
            {fieldState.error && (
              <Text accessibilityRole="alert" style={ui.error}>
                {errorText(t, fieldState.error.message)}
              </Text>
            )}
          </View>
        )}
      />

      <TextField
        control={control}
        name="birthDate"
        label={t('profile.birthDate')}
        keyboardType="numbers-and-punctuation"
      />
      <TextField control={control} name="allergiesText" label={t('profile.allergies')} multiline />
      <TextField
        control={control}
        name="conditionsText"
        label={t('profile.conditions')}
        multiline
      />
      <TextField
        control={control}
        name="medicationsText"
        label={t('profile.medications')}
        multiline
      />
      <TextField
        control={control}
        name="insuranceProvider"
        label={t('profile.insuranceProvider')}
      />
      <TextField
        control={control}
        name="insuranceMemberNumber"
        label={t('profile.insuranceMemberNumber')}
      />

      <Controller
        control={control}
        name="organDonor"
        render={({ field }) => (
          <Chips
            label={t('profile.organDonor')}
            options={ORGAN_DONOR_OPTIONS}
            value={field.value}
            onChange={field.onChange}
            labelFor={(option) => t(`profile.organDonorOptions.${option}`)}
          />
        )}
      />

      <TextField control={control} name="notes" label={t('profile.notes')} multiline />

      <Text accessibilityRole="header" style={ui.subtitle}>
        {t('profile.contacts')}
      </Text>
      {contacts.fields.map((field, index) => (
        <View key={field.id} style={ui.card}>
          <Text style={ui.label}>
            {index === 0
              ? t('profile.primaryContact')
              : t('profile.contact', { number: index + 1 })}
          </Text>
          <TextField
            control={control}
            name={`contacts.${index}.name`}
            label={t('profile.contactName')}
          />
          <TextField
            control={control}
            name={`contacts.${index}.relationship`}
            label={t('profile.contactRelationship')}
          />
          <TextField
            control={control}
            name={`contacts.${index}.phone`}
            label={t('profile.contactPhone')}
            keyboardType="phone-pad"
          />
          <Button
            label={t('profile.removeContact')}
            variant="secondary"
            onPress={() => {
              contacts.remove(index);
            }}
          />
        </View>
      ))}
      <Button
        label={t('profile.addContact')}
        variant="secondary"
        disabled={atContactLimit}
        onPress={() => {
          contacts.append({ name: '', relationship: '', phone: '' });
        }}
      />
      {atContactLimit && (
        <Text style={ui.muted}>{t('profile.contactsLimit', { max: MAX_CONTACTS })}</Text>
      )}

      <Button
        label={t('common.save')}
        icon="checkmark-circle"
        onPress={() => void handleSubmit(onSubmit)()}
      />
    </Screen>
  );
}
