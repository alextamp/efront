import { useState } from 'react';
import { View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
  TextField,
} from '@/components';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { useTheme } from '@/theme';
import type { SyllabusItem, SyllabusStatus } from '@/types/firestore';
import { useSyllabus, useSyllabusActions } from '../hooks';
import { syllabusProgress } from '../progress';

const STATUSES: { value: SyllabusStatus; label: string }[] = [
  { value: 'notStarted', label: t('syllabus.notStarted') },
  { value: 'inProgress', label: t('syllabus.inProgress') },
  { value: 'completed', label: t('syllabus.completed') },
];

const TONE = { notStarted: 'neutral', inProgress: 'warning', completed: 'success' } as const;

/**
 * Ύλη μαθήματος. Ο καθηγητής (editable) προσθέτει/μετονομάζει/αναδιατάσσει ενότητες και αλλάζει
 * κατάσταση με ένα πάτημα· μαθητές και γονείς βλέπουν την πρόοδο μόνο για ανάγνωση.
 */
export function SyllabusScreen({ classId, editable }: { classId: string; editable: boolean }) {
  const { colors, spacing, radius } = useTheme();
  const syllabus = useSyllabus(classId);
  const items = syllabus.data ?? [];
  const actions = useSyllabusActions(classId, items);
  const [newTitle, setNewTitle] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);

  const progress = syllabusProgress(items);
  const fail = () => showError(t('authErrors.unknown'));

  const add = () => {
    if (newTitle.trim().length < 2) return;
    actions.add.mutate(newTitle, { onSuccess: () => setNewTitle(''), onError: fail });
  };

  const confirmDelete = (item: SyllabusItem) =>
    confirmAction({
      title: t('syllabus.deleteConfirmTitle'),
      message: t('syllabus.deleteConfirmMessage', { name: item.title }),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () => actions.remove.mutate(item.id, { onError: fail }),
    });

  return (
    <Screen scroll refreshing={syllabus.isRefetching} onRefresh={() => void syllabus.refetch()}>
      {syllabus.isLoading ? (
        <LoadingState />
      ) : syllabus.isError ? (
        <ErrorState onRetry={() => void syllabus.refetch()} />
      ) : (
        <>
          <Card tiltSeed={`syllabus-${classId}`} style={{ gap: spacing.sm }}>
            <Text variant="subheading">{t('syllabus.progress')}</Text>
            <View
              accessible
              accessibilityLabel={`${t('syllabus.progress')}: ${progress.percent}%`}
              style={{
                height: 16,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceAlt,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${progress.percent}%`,
                  height: '100%',
                  backgroundColor: colors.primary,
                }}
              />
            </View>
            <Text variant="caption" color="textMuted">
              {`${progress.percent}% · ${t('syllabus.progressOf', { done: progress.completed, total: progress.total })}`}
            </Text>
          </Card>

          {items.length === 0 ? (
            <EmptyState
              title={t('syllabus.emptyTitle')}
              description={editable ? t('syllabus.emptyTeacher') : t('syllabus.emptyDescription')}
            />
          ) : (
            <View style={{ gap: spacing.xs }}>
              <SectionTitle>{t('syllabus.title')}</SectionTitle>
              {items.map((item, index) => (
                <View key={item.id}>
                  {index > 0 ? <Divider /> : null}
                  <View style={{ paddingVertical: spacing.md, gap: spacing.sm }}>
                    <View
                      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}
                    >
                      <Text variant="subheading" color="textMuted">{`${index + 1}.`}</Text>
                      <View style={{ flex: 1, gap: 2 }}>
                        {editing?.id === item.id ? (
                          <View style={{ gap: spacing.sm }}>
                            <TextField
                              label={t('syllabus.editItem')}
                              value={editing.title}
                              onChangeText={(title) => setEditing({ id: item.id, title })}
                              maxLength={150}
                              autoFocus
                            />
                            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                              <View style={{ flex: 1 }}>
                                <Button
                                  title={t('common.save')}
                                  loading={actions.rename.isPending}
                                  onPress={() =>
                                    editing.title.trim().length >= 2 &&
                                    actions.rename.mutate(editing, {
                                      onSuccess: () => setEditing(null),
                                      onError: fail,
                                    })
                                  }
                                />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Button
                                  title={t('common.cancel')}
                                  variant="secondary"
                                  onPress={() => setEditing(null)}
                                />
                              </View>
                            </View>
                          </View>
                        ) : (
                          <Text variant="bodyStrong">{item.title}</Text>
                        )}
                        {item.status !== 'notStarted' ? (
                          <Text variant="date" color="textMuted">
                            {[
                              item.startedAt
                                ? t('syllabus.startedOn', {
                                    date: formatDate(item.startedAt, 'd/M'),
                                  })
                                : null,
                              item.completedAt
                                ? t('syllabus.completedOn', {
                                    date: formatDate(item.completedAt, 'd/M'),
                                  })
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      {editable ? null : (
                        <Badge
                          label={STATUSES.find((s) => s.value === item.status)?.label ?? ''}
                          tone={TONE[item.status]}
                        />
                      )}
                    </View>

                    {editable ? (
                      <>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                          {STATUSES.map((s) => (
                            <Chip
                              key={s.value}
                              label={s.label}
                              selected={item.status === s.value}
                              onPress={() =>
                                item.status !== s.value &&
                                actions.setStatus.mutate(
                                  { item, status: s.value },
                                  { onError: fail },
                                )
                              }
                            />
                          ))}
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                          <Button
                            title="↑"
                            variant="ghost"
                            disabled={index === 0}
                            accessibilityHint={t('syllabus.moveUp')}
                            onPress={() =>
                              actions.move.mutate({ index, direction: -1 }, { onError: fail })
                            }
                          />
                          <Button
                            title="↓"
                            variant="ghost"
                            disabled={index === items.length - 1}
                            accessibilityHint={t('syllabus.moveDown')}
                            onPress={() =>
                              actions.move.mutate({ index, direction: 1 }, { onError: fail })
                            }
                          />
                          <Button
                            title={t('common.edit')}
                            variant="ghost"
                            onPress={() => setEditing({ id: item.id, title: item.title })}
                          />
                          <Button
                            title={t('common.delete')}
                            variant="ghost"
                            onPress={() => confirmDelete(item)}
                          />
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}

          {editable ? (
            <View style={{ gap: spacing.sm }}>
              <SectionTitle>{t('syllabus.newItem')}</SectionTitle>
              <TextField
                label={t('syllabus.newItem')}
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder={t('syllabus.newItemPlaceholder')}
                maxLength={150}
                returnKeyType="done"
                onSubmitEditing={add}
              />
              <Button
                title={t('syllabus.add')}
                loading={actions.add.isPending}
                disabled={newTitle.trim().length < 2}
                onPress={add}
              />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
