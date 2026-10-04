import { useEffect, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import {
  Button,
  Chip,
  ControlledTextField,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useClasses } from '@/features/admin/hooks';
import { useProfile } from '@/features/auth';
import { useTeacherClasses } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { useTheme } from '@/theme';
import type { AnnouncementAudience } from '@/types/firestore';
import type { Role } from '@/types/user';
import { useAnnouncementActions, useAnnouncements } from '../hooks';
import { roleAudienceLabel } from '../logic';

const schema = z.object({
  title: z.string().trim().min(2, t('validation.required')).max(120),
  body: z.string().trim().min(2, t('validation.required')).max(5000),
});
type FormValues = z.infer<typeof schema>;

const ROLES: Role[] = ['student', 'parent', 'teacher', 'admin'];

/**
 * Δημιουργία/επεξεργασία ανακοίνωσης. Ο admin στέλνει σε όλους, σε τμήμα ή σε ρόλο· ο καθηγητής
 * μόνο σε τμήμα που διδάσκει. Στην επεξεργασία αλλάζουν μόνο τίτλος, κείμενο και καρφίτσωμα.
 */
export function AnnouncementFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const isAdmin = profile?.role === 'admin';
  const adminClasses = useClasses();
  const teacherClasses = useTeacherClasses(profile?.role === 'teacher' ? profile.id : '');
  const announcements = useAnnouncements();
  const actions = useAnnouncementActions();

  const existing = id ? announcements.data?.find((a) => a.id === id) : undefined;
  const classes = isAdmin ? adminClasses : teacherClasses;

  const [audience, setAudience] = useState<AnnouncementAudience>(isAdmin ? 'all' : 'class');
  const [classId, setClassId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [pinnedOverride, setPinnedOverride] = useState<boolean | null>(null);
  const pinned = pinnedOverride ?? existing?.pinned ?? false;
  const [targetError, setTargetError] = useState<string | null>(null);

  const { control, handleSubmit, reset } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', body: '' },
  });

  useEffect(() => {
    if (!existing) return;
    reset({ title: existing.title, body: existing.body });
  }, [existing, reset]);

  const classOptions = useMemo(() => classes.data ?? [], [classes.data]);
  const selectedClass =
    classId ??
    (classOptions.length === 1 && audience === 'class' ? (classOptions[0]?.id ?? null) : null);

  if (!profile) return null;
  if (id && announcements.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (id && !existing)
    return (
      <Screen>
        <ErrorState title={t('announcements.emptyTitle')} description="" />
      </Screen>
    );

  const done = (message: string) =>
    Alert.alert(message, undefined, [{ text: t('common.done'), onPress: () => router.back() }]);
  const fail = () => showError(t('authErrors.unknown'));

  const onSubmit = handleSubmit((values) => {
    if (existing) {
      actions.update.mutate(
        { id: existing.id, title: values.title, body: values.body, pinned },
        { onSuccess: () => done(t('common.save')), onError: fail },
      );
      return;
    }
    if (audience === 'class' && !selectedClass)
      return setTargetError(t('announcements.classRequired'));
    if (audience === 'role' && !role) return setTargetError(t('announcements.roleRequired'));
    setTargetError(null);
    actions.create.mutate(
      {
        authorId: profile.id,
        authorName: profile.fullName,
        title: values.title,
        body: values.body,
        audience,
        classId: audience === 'class' ? selectedClass : null,
        role: audience === 'role' ? role : null,
        pinned,
      },
      { onSuccess: () => done(t('announcements.published')), onError: fail },
    );
  });

  const saving = actions.create.isPending || actions.update.isPending;

  return (
    <Screen scroll>
      {existing ? (
        <Text variant="caption" color="textMuted">
          {t('announcements.editNotAllowed')}
        </Text>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>{t('announcements.audience')}</SectionTitle>
          {isAdmin ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Chip
                label={t('announcements.all')}
                selected={audience === 'all'}
                onPress={() => setAudience('all')}
              />
              <Chip
                label={t('announcements.toClass')}
                selected={audience === 'class'}
                onPress={() => setAudience('class')}
              />
              <Chip
                label={t('announcements.toRole')}
                selected={audience === 'role'}
                onPress={() => setAudience('role')}
              />
            </View>
          ) : null}
          {audience === 'class' ? (
            classes.isLoading ? (
              <LoadingState />
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {classOptions.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    selected={c.id === selectedClass}
                    onPress={() => setClassId(c.id)}
                  />
                ))}
              </View>
            )
          ) : null}
          {audience === 'role' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {ROLES.map((r) => (
                <Chip
                  key={r}
                  label={roleAudienceLabel(r)}
                  selected={r === role}
                  onPress={() => setRole(r)}
                />
              ))}
            </View>
          ) : null}
          {targetError ? <Text color="danger">{targetError}</Text> : null}
        </View>
      )}

      <ControlledTextField
        control={control}
        name="title"
        label={t('announcements.fieldTitle')}
        maxLength={120}
      />
      <ControlledTextField
        control={control}
        name="body"
        label={t('announcements.fieldBody')}
        multiline
        numberOfLines={6}
        textAlignVertical="top"
        maxLength={5000}
      />

      <View style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: 'row' }}>
          <Chip
            label={t('announcements.pinned')}
            selected={pinned}
            onPress={() => setPinnedOverride(!pinned)}
          />
        </View>
        <Text variant="caption" color="textMuted">
          {t('announcements.pinHint')}
        </Text>
      </View>

      <Button
        title={existing ? t('announcements.save') : t('announcements.publish')}
        loading={saving}
        onPress={() => void onSubmit()}
      />
    </Screen>
  );
}
