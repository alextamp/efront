import { useEffect } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  ControlledTextField,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { MAX_FILES_PER_ITEM } from '@/lib/limits';
import { useTheme } from '@/theme';
import { formatGreekDate, parseGreekDate } from '@/features/grades/stats';
import { AttachmentList } from '../components/AttachmentList';
import { FileSourceButtons } from '@/features/files/FileSourceButtons';
import { useFileDraft } from '@/features/files/useFileDraft';
import type { TaskKind } from '../api';
import { useHomework, useSaveHomework } from '../hooks';
import { combineDueDate } from '../logic';
import { homeworkFormSchema, type HomeworkFormValues } from '../schemas';

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatGreekDate(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  );
};

/** Δημιουργία/επεξεργασία homework από τον καθηγητή, με έως 3 προαιρετικά συνημμένα. */
export function HomeworkFormScreen({ kind = 'homework' }: { kind?: TaskKind }) {
  const params = useLocalSearchParams<{
    classId: string;
    homeworkId?: string;
    assignmentId?: string;
  }>();
  const classId = params.classId;
  const homeworkId = params.homeworkId ?? params.assignmentId;
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const existing = useHomework(homeworkId ?? '', kind);
  const save = useSaveHomework();
  const files = useFileDraft(existing.data?.attachments ?? []);

  const { control, handleSubmit, reset, setError } = useForm<HomeworkFormValues>({
    resolver: zodResolver(homeworkFormSchema),
    defaultValues: { title: '', description: '', dueDate: tomorrow(), dueTime: '23:59' },
  });

  useEffect(() => {
    const h = existing.data;
    if (!h) return;
    const d = h.dueAt;
    const pad = (n: number) => String(n).padStart(2, '0');
    reset({
      title: h.title,
      description: h.description ?? '',
      dueDate: formatGreekDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`),
      dueTime: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    });
  }, [existing.data, reset]);

  if (!profile) return null;
  if (homeworkId && existing.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (homeworkId && (existing.isError || !existing.data)) {
    return (
      <Screen>
        <ErrorState title={t('homework.notFound')} description="" />
      </Screen>
    );
  }

  const onSubmit = handleSubmit((values) => {
    const iso = parseGreekDate(values.dueDate);
    const dueAt = iso ? combineDueDate(iso, values.dueTime) : null;
    if (!dueAt) {
      setError('dueDate', { message: t('homework.invalidDate') });
      return;
    }
    save.mutate(
      {
        id: homeworkId,
        classId,
        title: values.title,
        description: values.description,
        dueAt,
        kind,
        keep: files.keep,
        upload: files.added,
        removed: files.removed,
        teacherId: profile.id,
      },
      {
        onSuccess: () =>
          Alert.alert(t('homework.saved'), undefined, [
            { text: t('common.done'), onPress: () => router.back() },
          ]),
        onError: () => showError(t('homework.uploadFailed')),
      },
    );
  });

  return (
    <Screen scroll>
      <ControlledTextField
        control={control}
        name="title"
        label={t('homework.fieldTitle')}
        placeholder={t('homework.fieldTitlePlaceholder')}
        maxLength={120}
      />
      <ControlledTextField
        control={control}
        name="description"
        label={`${t('homework.fieldDescription')} (${t('common.optional')})`}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        maxLength={2000}
      />
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 3 }}>
          <ControlledTextField
            control={control}
            name="dueDate"
            label={t('homework.fieldDueDate')}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
        </View>
        <View style={{ flex: 2 }}>
          <ControlledTextField
            control={control}
            name="dueTime"
            label={t('homework.fieldDueTime')}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>{t('homework.attachments')}</SectionTitle>
        <Text variant="caption" color="textMuted">
          {t('homework.filesHint', { max: MAX_FILES_PER_ITEM })}
        </Text>
        <AttachmentList attachments={files.items} onRemove={files.remove} />
        <FileSourceButtons onPick={(source) => void files.add(source)} />
      </View>

      <Button title={t('homework.save')} loading={save.isPending} onPress={() => void onSubmit()} />
    </Screen>
  );
}
