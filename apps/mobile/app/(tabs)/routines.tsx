import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import {
  addDaysLocalDate,
  type DayPeriod,
  type RoutineCompletionMode,
} from '@iris/shared';
import {
  Bell,
  Calendar,
  Check,
  Clock,
  FastForward,
  Flame,
  Pencil,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';
import { api, type ApiCategory, type RoutineStat } from '@/lib/api';
import { IconBadge } from '@/components/IconBadge';
import { colors, hexToRgba, radii } from '@/theme/colors';

const PERIOD_LABELS: Record<DayPeriod, string> = {
  MORNING: 'Manhã',
  AFTERNOON: 'Tarde',
  EVENING: 'Noite',
  ANYTIME: 'Qualquer hora',
};
const PERIOD_ORDER: DayPeriod[] = ['MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME'];

const WEEKDAY_CHIPS = [
  { day: 0, label: 'D' },
  { day: 1, label: 'S' },
  { day: 2, label: 'T' },
  { day: 3, label: 'Q' },
  { day: 4, label: 'Q' },
  { day: 5, label: 'S' },
  { day: 6, label: 'S' },
];

const REMINDER_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: 'Sem alerta' },
  { value: 0, label: 'Na hora' },
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hora' },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateBr(localDate: string): string {
  const [y, m, d] = localDate.split('-');
  return `${d}/${m}/${y}`;
}

function hhmmToDate(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 7, m ?? 30, 0, 0);
  return d;
}

function localYYYYMMDDToDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0);
}

function dateToLocalYYYYMMDD(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export default function RoutinesScreen() {
  const [stats, setStats] = useState<RoutineStat[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [todayLocalDate, setTodayLocalDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Full Edit Routine Modal state
  const [editing, setEditing] = useState<RoutineStat | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [editPeriod, setEditPeriod] = useState<DayPeriod>('ANYTIME');
  const [editRecurrence, setEditRecurrence] = useState<'DAILY' | 'WEEKDAYS' | 'WEEKLY'>('DAILY');
  const [editDaysOfWeek, setEditDaysOfWeek] = useState<number[]>([1, 3, 5]);
  const [editTime, setEditTime] = useState<string | null>(null);
  const [editUntil, setEditUntil] = useState<string | null>(null);
  const [editCompletionMode, setEditCompletionMode] = useState<RoutineCompletionMode>('PER_USER');
  const [editReminder, setEditReminder] = useState<number | null>(null);
  const [activePicker, setActivePicker] = useState<null | 'time' | 'until'>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [statsRes, catsRes] = await Promise.all([
        api.getRoutineStats(30),
        api.listCategories(),
      ]);
      setStats(statsRes.stats);
      setTodayLocalDate(statsRes.todayLocalDate);
      setCategories(catsRes.categories);
    } catch {
      // mantém estado anterior
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  async function toggleStatus(item: RoutineStat, target: 'DONE' | 'SKIPPED') {
    if (!todayLocalDate) return;
    const next = item.todayStatus === target ? null : target;
    await api.checkinRoutine(item.routineId, todayLocalDate, next);
    await loadStats(true);
  }

  function openEdit(item: RoutineStat) {
    setEditing(item);
    setEditTitle(item.title);
    setEditCategoryId(item.category?.id ?? null);
    setEditPeriod(item.period);
    setEditRecurrence(
      item.recurrenceType === 'WEEKDAYS' || item.recurrenceType === 'WEEKLY'
        ? item.recurrenceType
        : 'DAILY',
    );
    setEditDaysOfWeek(
      item.recurrenceDaysOfWeek && item.recurrenceDaysOfWeek.length > 0
        ? item.recurrenceDaysOfWeek
        : [1, 3, 5],
    );
    setEditTime(item.scheduledTime ?? null);
    setEditUntil(item.recurrenceUntil ? item.recurrenceUntil.slice(0, 10) : null);
    setEditCompletionMode(item.completionMode ?? 'PER_USER');
    setEditReminder(item.reminderMinutesBefore ?? null);
    setFormError(null);
  }

  function toggleWeekday(day: number) {
    setEditDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  function handlePickerChange(event: DateTimePickerEvent, chosen?: Date) {
    const target = activePicker;
    if (Platform.OS === 'android') setActivePicker(null);
    if (event.type === 'dismissed' || !chosen || !target) return;
    if (target === 'time') {
      setEditTime(`${pad2(chosen.getHours())}:${pad2(chosen.getMinutes())}`);
    } else if (target === 'until') {
      setEditUntil(dateToLocalYYYYMMDD(chosen));
    }
  }

  async function handleSaveEdit() {
    if (!editing) return;
    setFormError(null);
    if (!editTitle.trim()) {
      setFormError('Informe um título.');
      return;
    }
    if (editRecurrence === 'WEEKLY' && editDaysOfWeek.length === 0) {
      setFormError('Selecione pelo menos 1 dia da semana.');
      return;
    }

    setSaving(true);
    try {
      await api.updateRoutine(editing.routineId, {
        title: editTitle.trim(),
        categoryId: editCategoryId,
        period: editPeriod,
        scheduledTime: editTime,
        durationMinutes: editTime ? 30 : null,
        completionMode: editing.scope === 'SHARED' ? editCompletionMode : 'PER_USER',
        recurrenceType: editRecurrence,
        recurrenceDaysOfWeek: editRecurrence === 'WEEKLY' ? editDaysOfWeek : [],
        recurrenceUntil: editUntil ? new Date(`${editUntil}T23:59:59`).toISOString() : null,
        reminderMinutesBefore: editTime ? editReminder : null,
      });
      setEditing(null);
      await loadStats(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteEdit() {
    if (!editing) return;
    Alert.alert('Excluir rotina', `Tem certeza que deseja excluir "${editing.title}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await api.deleteRoutine(editing.routineId);
            setEditing(null);
            await loadStats(true);
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Rotinas & Constância</Text>
        <Text style={styles.subtitle}>Últimos 30 dias · Toque no lápis para editar tudo</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadStats(true)}
              tintColor={colors.primary}
            />
          }
        >
          {stats.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                Você ainda não criou rotinas. Use o botão + na aba Hoje para adicionar a primeira.
              </Text>
            </View>
          ) : (
            stats.map((item) => {
              const isDone = item.todayStatus === 'DONE';
              const isSkipped = item.todayStatus === 'SKIPPED';
              return (
                <View key={item.routineId} style={styles.card}>
                  <View style={styles.topRow}>
                    <IconBadge
                      icon={item.category?.icon || 'flame'}
                      color={
                        isDone
                          ? colors.success
                          : isSkipped
                            ? colors.warning
                            : item.category?.color
                      }
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text style={styles.cardMeta}>
                        {PERIOD_LABELS[item.period]}
                        {item.scheduledTime ? ` · ${item.scheduledTime}` : ''} ·{' '}
                        {item.scope === 'SHARED'
                          ? item.completionMode === 'SHARED_ONCE'
                            ? 'Casa (1 faz)'
                            : 'Casa (cada um)'
                          : 'Pessoal'}{' '}
                        · Adesão {item.adherenceRate}%
                      </Text>
                    </View>
                    <Pressable style={styles.editBtn} onPress={() => openEdit(item)} hitSlop={8}>
                      <Pencil size={15} color={colors.textSecondary} strokeWidth={2} />
                    </Pressable>
                    <View style={styles.streakPill}>
                      <Flame size={15} color={colors.warning} strokeWidth={2} />
                      <Text style={styles.streakText}>{item.currentStreak}</Text>
                    </View>
                  </View>

                  <View style={styles.footerRow}>
                    <View style={styles.bestRow}>
                      <Trophy size={13} color={colors.textSecondary} strokeWidth={2} />
                      <Text style={styles.bestText}>Melhor: {item.bestStreak} dias</Text>
                    </View>
                    <View style={styles.actions}>
                      <Pressable
                        style={[styles.btn, isSkipped && styles.btnSkipped]}
                        onPress={() => toggleStatus(item, 'SKIPPED')}
                      >
                        <FastForward
                          size={14}
                          color={isSkipped ? colors.warning : colors.textSecondary}
                          strokeWidth={2}
                        />
                        <Text style={[styles.btnText, isSkipped && { color: colors.warning }]}>
                          Pular
                        </Text>
                      </Pressable>
                      <Pressable
                        style={[styles.btn, isDone && styles.btnDone]}
                        onPress={() => toggleStatus(item, 'DONE')}
                      >
                        <Check
                          size={14}
                          color={isDone ? '#FFFFFF' : colors.textSecondary}
                          strokeWidth={2.5}
                        />
                        <Text style={[styles.btnText, isDone && { color: '#FFFFFF' }]}>
                          Feito
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Full Edit Routine Modal */}
      <Modal visible={Boolean(editing)} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Rotina</Text>
              <Pressable onPress={() => setEditing(null)}>
                <X size={20} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Título</Text>
              <TextInput
                style={styles.input}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Nome da rotina"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={styles.inputLabel}>Categoria</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catScroll}
              >
                <Pressable
                  style={[styles.catChip, editCategoryId === null && styles.catChipActive]}
                  onPress={() => setEditCategoryId(null)}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      editCategoryId === null && styles.catChipTextActive,
                    ]}
                  >
                    Nenhuma
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const selected = editCategoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      style={[
                        styles.catChip,
                        selected && {
                          backgroundColor: hexToRgba(cat.color, 0.2),
                          borderColor: cat.color,
                        },
                      ]}
                      onPress={() => setEditCategoryId(cat.id)}
                    >
                      <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                      <Text
                        style={[
                          styles.catChipText,
                          selected && { color: colors.textPrimary, fontWeight: '700' },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.inputLabel}>Frequência</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    { key: 'DAILY', label: 'Todos os dias' },
                    { key: 'WEEKDAYS', label: 'Dias úteis' },
                    { key: 'WEEKLY', label: 'Dias da semana' },
                  ] as const
                ).map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.chip, editRecurrence === opt.key && styles.chipActive]}
                    onPress={() => setEditRecurrence(opt.key)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        editRecurrence === opt.key && styles.chipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {editRecurrence === 'WEEKLY' && (
                <View style={styles.weekdayRow}>
                  {WEEKDAY_CHIPS.map((w) => {
                    const selected = editDaysOfWeek.includes(w.day);
                    return (
                      <Pressable
                        key={w.day}
                        style={[styles.weekdayBtn, selected && styles.weekdayBtnActive]}
                        onPress={() => toggleWeekday(w.day)}
                      >
                        <Text
                          style={[styles.weekdayText, selected && styles.weekdayTextActive]}
                        >
                          {w.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <Text style={styles.inputLabel}>Período do dia</Text>
              <View style={styles.chipRow}>
                {PERIOD_ORDER.map((p) => (
                  <Pressable
                    key={p}
                    style={[styles.chip, editPeriod === p && styles.chipActive]}
                    onPress={() => setEditPeriod(p)}
                  >
                    <Text style={[styles.chipText, editPeriod === p && styles.chipTextActive]}>
                      {PERIOD_LABELS[p]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Horário na grade (opcional)</Text>
              <View style={styles.pickerRow}>
                <Pressable
                  style={[styles.pickerField, { flex: 1 }]}
                  onPress={() => setActivePicker('time')}
                >
                  <Clock size={17} color={colors.primary} strokeWidth={2} />
                  <Text
                    style={[styles.pickerText, !editTime && { color: colors.textSecondary }]}
                  >
                    {editTime ? editTime : 'Selecionar horário no relógio'}
                  </Text>
                </Pressable>
                {editTime && (
                  <Pressable style={styles.clearBtn} onPress={() => setEditTime(null)}>
                    <X size={16} color={colors.textSecondary} strokeWidth={2} />
                  </Pressable>
                )}
              </View>

              <Text style={styles.inputLabel}>Fim da rotina (opcional)</Text>
              <View style={styles.pickerRow}>
                <Pressable
                  style={[styles.pickerField, { flex: 1 }]}
                  onPress={() => setActivePicker('until')}
                >
                  <Calendar size={17} color={colors.primary} strokeWidth={2} />
                  <Text
                    style={[styles.pickerText, !editUntil && { color: colors.textSecondary }]}
                  >
                    {editUntil ? `Até ${formatDateBr(editUntil)}` : 'Sem data final'}
                  </Text>
                </Pressable>
                {editUntil && (
                  <Pressable style={styles.clearBtn} onPress={() => setEditUntil(null)}>
                    <X size={16} color={colors.textSecondary} strokeWidth={2} />
                  </Pressable>
                )}
              </View>

              {editTime && (
                <>
                  <View style={styles.reminderTitleRow}>
                    <Bell size={13} color={colors.textSecondary} strokeWidth={2} />
                    <Text style={styles.inputLabelInline}>Notificação / Lembrete</Text>
                  </View>
                  <View style={styles.chipRow}>
                    {REMINDER_OPTIONS.map((opt) => {
                      const selected = editReminder === opt.value;
                      return (
                        <Pressable
                          key={String(opt.value)}
                          style={[styles.chip, selected && styles.chipActive]}
                          onPress={() => setEditReminder(opt.value)}
                        >
                          <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {editing?.scope === 'SHARED' && (
                <>
                  <Text style={styles.inputLabel}>Conclusão da rotina compartilhada</Text>
                  <View style={styles.segmentRow}>
                    <Pressable
                      style={[
                        styles.segmentBtn,
                        editCompletionMode === 'PER_USER' && styles.segmentActive,
                      ]}
                      onPress={() => setEditCompletionMode('PER_USER')}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          editCompletionMode === 'PER_USER' && styles.segmentTextActive,
                        ]}
                      >
                        Cada um marca o seu
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[
                        styles.segmentBtn,
                        editCompletionMode === 'SHARED_ONCE' && styles.segmentActive,
                      ]}
                      onPress={() => setEditCompletionMode('SHARED_ONCE')}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          editCompletionMode === 'SHARED_ONCE' && styles.segmentTextActive,
                        ]}
                      >
                        Basta 1 fazer (Casa)
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}

              {formError && <Text style={styles.errorText}>{formError}</Text>}

              <View style={styles.modalFooterRow}>
                <Pressable
                  style={styles.deleteBtn}
                  onPress={handleDeleteEdit}
                  disabled={saving}
                >
                  <Trash2 size={18} color={colors.danger} strokeWidth={2} />
                </Pressable>
                <Pressable
                  style={[styles.saveBtn, { flex: 1 }, saving && { opacity: 0.6 }]}
                  onPress={handleSaveEdit}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Salvar alterações</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        {activePicker && (
          <DateTimePicker
            value={
              activePicker === 'time'
                ? hhmmToDate(editTime || '07:30')
                : localYYYYMMDDToDate(
                    editUntil || addDaysLocalDate(todayLocalDate || '2026-12-21', 30),
                  )
            }
            mode={activePicker === 'time' ? 'time' : 'date'}
            is24Hour
            display="default"
            onChange={handlePickerChange}
          />
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 },
  title: { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  emptyBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  emptyText: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  cardMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  editBtn: { padding: 6 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: hexToRgba(colors.warning, 0.15),
    borderWidth: 1,
    borderColor: hexToRgba(colors.warning, 0.25),
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  streakText: {
    color: colors.warning,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bestText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  actions: { flexDirection: 'row', gap: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.md,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnSkipped: {
    backgroundColor: hexToRgba(colors.warning, 0.16),
    borderColor: hexToRgba(colors.warning, 0.4),
  },
  btnDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  btnText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: 4,
  },
  reminderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
    marginTop: 4,
  },
  inputLabelInline: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  input: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: colors.textPrimary,
    fontSize: 15,
    marginBottom: 12,
  },
  catScroll: { gap: 8, paddingBottom: 12 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catChipActive: {
    backgroundColor: hexToRgba(colors.primary, 0.16),
    borderColor: colors.primary,
  },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catChipText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  catChipTextActive: { color: colors.primary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: hexToRgba(colors.primary, 0.16),
    borderColor: colors.primary,
  },
  chipText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.primary },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 6,
  },
  weekdayBtn: {
    flex: 1,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayBtnActive: {
    backgroundColor: hexToRgba(colors.primary, 0.2),
    borderColor: colors.primary,
  },
  weekdayText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  weekdayTextActive: { color: colors.primary },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  pickerField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  pickerText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  clearBtn: {
    width: 42,
    height: 44,
    marginBottom: 12,
    borderRadius: radii.md,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.elevated,
    borderRadius: radii.md,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: hexToRgba(colors.primary, 0.18) },
  segmentText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  segmentTextActive: { color: colors.primary },
  errorText: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  modalFooterRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: hexToRgba(colors.danger, 0.14),
    borderWidth: 1,
    borderColor: hexToRgba(colors.danger, 0.35),
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
