import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { minTouchTarget, useTheme } from '@/theme';
import { Button } from './Button';
import { Divider } from './Divider';
import { NotebookBackground } from './NotebookBackground';
import { SearchField } from './SearchField';
import { Text } from './Text';

export interface PickerOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface PickerModalProps {
  visible: boolean;
  title: string;
  options: readonly PickerOption[];
  selected: readonly string[];
  multiple: boolean;
  onClose: () => void;
  onChange: (selected: string[]) => void;
  /** Αν δοθεί, εμφανίζεται επιλογή δημιουργίας όταν η αναζήτηση δεν ταιριάζει με υπάρχον στοιχείο. */
  onCreate?: (name: string) => Promise<void>;
  createLabel?: (name: string) => string;
}

function PickerModal({
  visible,
  title,
  options,
  selected,
  multiple,
  onClose,
  onChange,
  onCreate,
  createLabel,
}: PickerModalProps) {
  const { colors, spacing, layout } = useTheme();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const term = search.trim().toLocaleLowerCase('el-GR');
  const filtered = useMemo(
    () =>
      term
        ? options.filter((o) =>
            `${o.label} ${o.subtitle ?? ''}`.toLocaleLowerCase('el-GR').includes(term),
          )
        : options,
    [options, term],
  );
  const canCreate =
    onCreate &&
    term.length > 0 &&
    !options.some((o) => o.label.toLocaleLowerCase('el-GR') === term);

  const toggle = (value: string) => {
    if (!multiple) {
      onChange([value]);
      setSearch('');
      onClose();
      return;
    }
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  const create = async () => {
    if (!onCreate) return;
    setCreating(true);
    try {
      await onCreate(search.trim());
      setSearch('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <NotebookBackground />
        <View
          style={{
            flex: 1,
            gap: spacing.md,
            paddingVertical: spacing.lg,
            paddingLeft: layout.contentPaddingLeft,
            paddingRight: layout.contentPaddingRight,
          }}
        >
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </Text>
            <Button
              title={t('common.done')}
              variant="ghost"
              onPress={() => {
                setSearch('');
                onClose();
              }}
            />
          </View>
          <SearchField value={search} onChangeText={setSearch} />
          {canCreate ? (
            <Button
              title={createLabel ? createLabel(search.trim()) : search.trim()}
              variant="secondary"
              loading={creating}
              onPress={() => void create()}
            />
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            ItemSeparatorComponent={Divider}
            renderItem={({ item }) => {
              const isSelected = selected.includes(item.value);
              return (
                <Pressable
                  onPress={() => toggle(item.value)}
                  accessibilityRole={multiple ? 'checkbox' : 'radio'}
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={
                    item.subtitle ? `${item.label}, ${item.subtitle}` : item.label
                  }
                  style={{
                    minHeight: minTouchTarget,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingVertical: spacing.md,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{item.label}</Text>
                    {item.subtitle ? (
                      <Text variant="caption" color="textMuted">
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons
                    name={
                      multiple
                        ? isSelected
                          ? 'checkbox'
                          : 'square-outline'
                        : isSelected
                          ? 'radio-button-on'
                          : 'radio-button-off'
                    }
                    size={24}
                    color={isSelected ? colors.primary : colors.textMuted}
                  />
                </Pressable>
              );
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

interface FieldShellProps {
  label: string;
  summary: string;
  placeholder: string;
  error?: string;
  onPress: () => void;
  hasValue: boolean;
}

function FieldShell({ label, summary, placeholder, error, onPress, hasValue }: FieldShellProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="bodyStrong">{label}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${hasValue ? summary : placeholder}`}
        style={{
          minHeight: minTouchTarget,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Text color={hasValue ? 'text' : 'textMuted'} style={{ flex: 1 }}>
          {hasValue ? summary : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

interface CommonProps {
  label: string;
  placeholder: string;
  options: readonly PickerOption[];
  error?: string;
  onCreate?: (name: string) => Promise<void>;
  createLabel?: (name: string) => string;
}

export function SelectField({
  value,
  onChange,
  ...common
}: CommonProps & { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = common.options.find((o) => o.value === value);
  return (
    <>
      <FieldShell
        label={common.label}
        summary={current?.label ?? ''}
        placeholder={common.placeholder}
        error={common.error}
        hasValue={Boolean(current)}
        onPress={() => setOpen(true)}
      />
      <PickerModal
        visible={open}
        title={common.label}
        options={common.options}
        selected={value ? [value] : []}
        multiple={false}
        onClose={() => setOpen(false)}
        onChange={([first]) => first && onChange(first)}
        onCreate={common.onCreate}
        createLabel={common.createLabel}
      />
    </>
  );
}

export function MultiSelectField({
  value,
  onChange,
  ...common
}: CommonProps & { value: readonly string[]; onChange: (value: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const labels = common.options.filter((o) => value.includes(o.value)).map((o) => o.label);
  const summary =
    labels.length <= 2
      ? labels.join(', ')
      : t('admin.classes.selectedCount', { count: labels.length });
  return (
    <>
      <FieldShell
        label={common.label}
        summary={summary}
        placeholder={common.placeholder}
        error={common.error}
        hasValue={labels.length > 0}
        onPress={() => setOpen(true)}
      />
      <PickerModal
        visible={open}
        title={common.label}
        options={common.options}
        selected={value}
        multiple
        onClose={() => setOpen(false)}
        onChange={onChange}
      />
    </>
  );
}

/** Επιλογή ενός στοιχείου χωρίς πεδίο φόρμας (π.χ. σύνδεση παιδιού σε γονέα). */
export function PickerSheet({
  visible,
  title,
  options,
  onClose,
  onPick,
}: {
  visible: boolean;
  title: string;
  options: readonly PickerOption[];
  onClose: () => void;
  onPick: (value: string) => void;
}) {
  return (
    <PickerModal
      visible={visible}
      title={title}
      options={options}
      selected={[]}
      multiple={false}
      onClose={onClose}
      onChange={([first]) => first && onPick(first)}
    />
  );
}
