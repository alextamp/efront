import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  SectionTitle,
  Button,
  Card,
  Chip,
  ControlledTextField,
  ErrorState,
  LoadingState,
  MultiSelectField,
  Screen,
  SelectField,
  Text,
} from '@/components';
import { t, weekdayLabel } from '@/i18n';
import { showError } from '@/lib/confirm';
import { useTheme } from '@/theme';
import { adminErrorMessage } from '../errors';
import {
  useClasses,
  useCreateSubject,
  useEnrollmentCode,
  useSaveClass,
  useSubjects,
  useUsers,
} from '../hooks';
import { classFormSchema, type ClassFormValues } from '../schemas';

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const EMPTY: ClassFormValues = {
  name: '',
  subjectId: '',
  schoolYear: '',
  room: '',
  teacherIds: [],
  studentIds: [],
  schedule: [],
  enrollmentMode: 'open',
  enrollmentCode: '',
};

/** Φόρμα δημιουργίας (χωρίς id) ή επεξεργασίας (με id) τμήματος. */
export function ClassFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { spacing } = useTheme();
  const classes = useClasses();
  const users = useUsers();
  const subjects = useSubjects();
  const createSubject = useCreateSubject();

  const existing = id ? (classes.data?.find((c) => c.id === id) ?? null) : null;
  const saveClass = useSaveClass(existing, users.data ?? []);

  const { control, handleSubmit, reset, setValue, formState } = useForm<ClassFormValues>({
    resolver: zodResolver(classFormSchema),
    defaultValues: EMPTY,
  });
  const slots = useFieldArray({ control, name: 'schedule' });
  const enrollmentMode = useWatch({ control, name: 'enrollmentMode' });

  useEffect(() => {
    if (existing) {
      reset({
        name: existing.name,
        subjectId: existing.subjectId,
        schoolYear: existing.schoolYear ?? '',
        room: existing.room ?? '',
        teacherIds: existing.teacherIds,
        studentIds: existing.studentIds,
        schedule: existing.schedule,
        enrollmentMode: existing.enrollmentMode,
        enrollmentCode: '',
      });
    }
  }, [existing, reset]);

  // Ο κωδικός εγγραφής διαβάζεται χωριστά (είναι σε έγγραφο μόνο για admin).
  const savedCode = useEnrollmentCode(existing?.id, existing?.enrollmentMode === 'code');
  useEffect(() => {
    if (savedCode.data) setValue('enrollmentCode', savedCode.data);
  }, [savedCode.data, setValue]);

  const teacherOptions = useMemo(
    () =>
      (users.data ?? [])
        .filter((u) => u.role === 'teacher' && u.active)
        .map((u) => ({ value: u.id, label: u.fullName, subtitle: u.email })),
    [users.data],
  );
  const studentOptions = useMemo(
    () =>
      (users.data ?? [])
        .filter((u) => u.role === 'student' && u.active)
        .map((u) => ({ value: u.id, label: u.fullName, subtitle: u.email })),
    [users.data],
  );
  const subjectOptions = useMemo(
    () => (subjects.data ?? []).map((s) => ({ value: s.id, label: s.name })),
    [subjects.data],
  );

  const loading = classes.isLoading || users.isLoading || subjects.isLoading;
  const failed = classes.isError || users.isError || subjects.isError;
  if (loading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (failed) {
    return (
      <Screen>
        <ErrorState
          onRetry={() => {
            void classes.refetch();
            void users.refetch();
            void subjects.refetch();
          }}
        />
      </Screen>
    );
  }
  if (id && !existing)
    return (
      <Screen>
        <ErrorState title={t('admin.classes.notFound')} description="" />
      </Screen>
    );

  const onSubmit = handleSubmit(async (values) => {
    try {
      await saveClass.mutateAsync(values);
      router.back();
    } catch (error) {
      showError(adminErrorMessage(error));
    }
  });

  return (
    <Screen scroll>
      <ControlledTextField
        control={control}
        name="name"
        label={t('admin.classes.name')}
        placeholder={t('admin.classes.namePlaceholder')}
      />
      <Controller
        control={control}
        name="subjectId"
        render={({ field, fieldState }) => (
          <SelectField
            label={t('admin.classes.subject')}
            placeholder={t('admin.classes.subjectPlaceholder')}
            options={subjectOptions}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
            createLabel={(name) => t('admin.classes.newSubject', { name })}
            onCreate={async (name) => {
              field.onChange(await createSubject.mutateAsync(name));
            }}
          />
        )}
      />
      <ControlledTextField
        control={control}
        name="schoolYear"
        label={`${t('admin.classes.schoolYear')} (${t('common.optional')})`}
        placeholder="2026-2027"
      />
      <ControlledTextField
        control={control}
        name="room"
        label={`${t('admin.classes.room')} (${t('common.optional')})`}
      />
      <Controller
        control={control}
        name="teacherIds"
        render={({ field, fieldState }) => (
          <MultiSelectField
            label={t('admin.classes.teachers')}
            placeholder={t('admin.classes.teachersPlaceholder')}
            options={teacherOptions}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="studentIds"
        render={({ field }) => (
          <MultiSelectField
            label={t('admin.classes.students')}
            placeholder={t('admin.classes.studentsPlaceholder')}
            options={studentOptions}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>{t('admin.classes.enrollment')}</SectionTitle>
        <Controller
          control={control}
          name="enrollmentMode"
          render={({ field }) => (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {(
                [
                  ['open', t('admin.classes.enrollmentOpen')],
                  ['code', t('admin.classes.enrollmentCode')],
                  ['closed', t('admin.classes.enrollmentClosed')],
                ] as const
              ).map(([mode, label]) => (
                <Chip
                  key={mode}
                  label={label}
                  selected={field.value === mode}
                  onPress={() => field.onChange(mode)}
                />
              ))}
            </View>
          )}
        />
        <Text variant="caption" color="textMuted">
          {t('admin.classes.enrollmentHint')}
        </Text>
        {enrollmentMode === 'code' ? (
          <ControlledTextField
            control={control}
            name="enrollmentCode"
            label={t('admin.classes.codeLabel')}
            autoCapitalize="characters"
            autoCorrect={false}
          />
        ) : null}
      </View>

      <View style={{ gap: spacing.md }}>
        <SectionTitle>{t('admin.classes.schedule')}</SectionTitle>
        {slots.fields.map((slot, index) => (
          <Card key={slot.id} style={{ gap: spacing.md }}>
            <Controller
              control={control}
              name={`schedule.${index}.day`}
              render={({ field }) => (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {DAYS.map((d) => (
                    <Chip
                      key={d}
                      label={weekdayLabel(d, 'short')}
                      accessibilityLabel={weekdayLabel(d)}
                      selected={field.value === d}
                      onPress={() => field.onChange(d)}
                    />
                  ))}
                </View>
              )}
            />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <ControlledTextField
                  control={control}
                  name={`schedule.${index}.start`}
                  label={t('admin.classes.start')}
                  placeholder="17:00"
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ControlledTextField
                  control={control}
                  name={`schedule.${index}.end`}
                  label={t('admin.classes.end')}
                  placeholder="18:30"
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
              </View>
            </View>
            <Button
              title={t('admin.classes.removeSlot')}
              variant="ghost"
              onPress={() => slots.remove(index)}
            />
          </Card>
        ))}
        <Button
          title={t('admin.classes.addSlot')}
          variant="secondary"
          onPress={() => slots.append({ day: 1, start: '17:00', end: '18:30' })}
        />
        {formState.errors.schedule?.message ? (
          <Text color="danger">{formState.errors.schedule.message}</Text>
        ) : null}
      </View>

      <Button
        title={t('admin.classes.save')}
        loading={saveClass.isPending}
        onPress={() => void onSubmit()}
      />
    </Screen>
  );
}
