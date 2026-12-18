import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  getTodayLocalDateInTimezone,
  type DayPeriod,
  type ItemScope,
} from '@iris/shared';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FastForward,
  Plus,
  X,
} from 'lucide-react-native';
import {
  api,
  type ProjectedRoutineBlock,
  type TimelineItem,
  type TimelineResponse,
  type TimelineRoutine,
} from '@/lib/api';
import { syncLocalReminders } from '@/lib/notifications';
import { useAuth } from '@/context/AuthContext';
import { IconBadge } from '@/components/IconBadge';
import { colors, hexToRgba, radii } from '@/theme/colors';

const HESTIA_CRIMSON = '#DC2626';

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

type PickerTarget =
  | null
  | 'blockDate'
  | 'blockStart'
  | 'blockEnd'
  | 'routineTime'
  | 'routineUntil';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function dateToLocalYYYYMMDD(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function localYYYYMMDDToDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0);
}

function hhmmToDate(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 9, m ?? 0, 0, 0);
  return d;
}

function formatDateBr(localDate: string): string {
  const [y, m, d] = localDate.split('-');
  return `${d}/${m}/${y}`;
}

function addMinutesToHHmm(hhmm: string, minutes: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + minutes;
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function formatReadableDate(localDate: string): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
  });
}

type TimelineSlot =
  | { type: 'item'; sortKey: string; item: TimelineItem }
  | { type: 'routine'; sortKey: string; block: ProjectedRoutineBlock };

export default function TodayScreen() {
  const { user } = useAuth();
  const timezone = user?.timezone || 'America/Sao_Paulo';
  const todayStr = useMemo(() => getTodayLocalDateInTimezone(timezone), [timezone]);

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [scope, setScope] = useState<'ALL' | 'PERSONAL' | 'SHARED'>('ALL');
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Quick-add modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [createType, setCreateType] = useState<'BLOCK' | 'ROUTINE'>('BLOCK');
  const [createScope, setCreateScope] = useState<ItemScope>('PERSONAL');
  const [title, setTitle] = useState('');

  // Block / Event fields
  const [blockDate, setBlockDate] = useState(todayStr);
  const [startHHmm, setStartHHmm] = useState('09:00');
  const [endHHmm, setEndHHmm] = useState('10:00');

  // Routine fields
  const [period, setPeriod] = useState<DayPeriod>('MORNING');
  const [routineTime, setRoutineTime] = useState<string | null>(null);
  const [routineRecurrence, setRoutineRecurrence] = useState<'DAILY' | 'WEEKDAYS' | 'WEEKLY'>(
    'DAILY',
  );
  const [routineDaysOfWeek, setRoutineDaysOfWeek] = useState<number[]>([1, 3, 5]);
  const [routineUntil, setRoutineUntil] = useState<string | null>(null);

  // Native Date/Time picker state
  const [activePicker, setActivePicker] = useState<PickerTarget>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadTimeline = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.getTimeline(selectedDate, selectedDate, scope);
        setData(res);
        if (selectedDate === todayStr) {
          void syncLocalReminders(res.items);
        }
      } catch {
        // mantém estado anterior em caso de erro de rede
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedDate, scope, todayStr],
  );

  useEffect(() => {
    void loadTimeline();
  }, [loadTimeline]);

  const allDayItems = useMemo(
    () => (data?.items ?? []).filter((i) => i.allDay),
    [data],
  );

  const timelineSlots = useMemo<TimelineSlot[]>(() => {
    const slots: TimelineSlot[] = [];
    for (const item of data?.items ?? []) {
      if (item.allDay) continue;
      slots.push({
        type: 'item',
        sortKey: formatTime(item.startAt),
        item,
      });
    }
    for (const block of data?.projectedRoutineBlocks ?? []) {
      slots.push({
        type: 'routine',
        sortKey: block.scheduledTime,
        block,
      });
    }
    return slots.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [data]);

  const routinesByPeriod = useMemo(() => {
    const map = new Map<DayPeriod, TimelineRoutine[]>();
    for (const p of PERIOD_ORDER) map.set(p, []);
    for (const r of data?.routines ?? []) {
      const list = map.get(r.period) ?? [];
      list.push(r);
      map.set(r.period, list);
    }
    return map;
  }, [data]);

  function openCreateModal() {
    setBlockDate(selectedDate);
    setFormError(null);
    setModalOpen(true);
  }

  function toggleWeekday(day: number) {
    setRoutineDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  function handlePickerChange(event: DateTimePickerEvent, chosenDate?: Date) {
    const target = activePicker;
    if (Platform.OS === 'android') {
      setActivePicker(null);
    }
    if (event.type === 'dismissed' || !chosenDate || !target) return;

    if (target === 'blockDate') {
      setBlockDate(dateToLocalYYYYMMDD(chosenDate));
    } else if (target === 'blockStart') {
      const hhmm = `${pad2(chosenDate.getHours())}:${pad2(chosenDate.getMinutes())}`;
      setStartHHmm(hhmm);
      if (hhmm >= endHHmm) {
        setEndHHmm(addMinutesToHHmm(hhmm, 60));
      }
    } else if (target === 'blockEnd') {
      setEndHHmm(`${pad2(chosenDate.getHours())}:${pad2(chosenDate.getMinutes())}`);
    } else if (target === 'routineTime') {
      setRoutineTime(`${pad2(chosenDate.getHours())}:${pad2(chosenDate.getMinutes())}`);
    } else if (target === 'routineUntil') {
      setRoutineUntil(dateToLocalYYYYMMDD(chosenDate));
    }
  }

  function getPickerValue(): Date {
    if (activePicker === 'blockDate') return localYYYYMMDDToDate(blockDate);
    if (activePicker === 'blockStart') return hhmmToDate(startHHmm);
    if (activePicker === 'blockEnd') return hhmmToDate(endHHmm);
    if (activePicker === 'routineTime') return hhmmToDate(routineTime || '07:30');
    if (activePicker === 'routineUntil') {
      return localYYYYMMDDToDate(routineUntil || addDaysLocalDate(todayStr, 30));
    }
    return new Date();
  }

  async function toggleCalendarItem(item: TimelineItem) {
    if (item.source === 'HESTIA') return;
    const nextStatus = item.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    await api.upsertCalendarItemOverride(item.calendarItemId, {
      occurrenceDate: item.occurrenceDate,
      status: nextStatus,
    });
    await loadTimeline(true);
  }

  async function setRoutineStatus(
    routineId: string,
    localDate: string,
    currentStatus: 'DONE' | 'SKIPPED' | null,
    target: 'DONE' | 'SKIPPED',
  ) {
    const next = currentStatus === target ? null : target;
    await api.checkinRoutine(routineId, localDate, next);
    await loadTimeline(true);
  }

  async function handleQuickCreate() {
    setFormError(null);
    if (!title.trim()) {
      setFormError('Informe um título.');
      return;
    }
    if (createType === 'ROUTINE' && routineRecurrence === 'WEEKLY' && routineDaysOfWeek.length === 0) {
      setFormError('Selecione pelo menos 1 dia da semana.');
      return;
    }

    setSaving(true);
    try {
      if (createType === 'BLOCK') {
        const startAt = new Date(`${blockDate}T${startHHmm}:00`).toISOString();
        const endAt = new Date(`${blockDate}T${endHHmm}:00`).toISOString();
        await api.createCalendarItem({
          scope: createScope,
          kind: 'TIME_BLOCK',
          title: title.trim(),
          startAt,
          endAt,
          reminderMinutesBefore: 15,
        });
      } else {
        await api.createRoutine({
          scope: createScope,
          title: title.trim(),
          period,
          scheduledTime: routineTime,
          durationMinutes: routineTime ? 30 : null,
          recurrenceType: routineRecurrence,
          recurrenceDaysOfWeek: routineRecurrence === 'WEEKLY' ? routineDaysOfWeek : [],
          recurrenceUntil: routineUntil
            ? new Date(`${routineUntil}T23:59:59`).toISOString()
            : null,
        });
      }

      setTitle('');
      setRoutineTime(null);
      setRoutineUntil(null);
      setModalOpen(false);
      await loadTimeline(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            {selectedDate === todayStr ? 'Hoje' : 'Linha do Tempo'}
          </Text>
          <Text style={styles.dateSubtitle}>{formatReadableDate(selectedDate)}</Text>
        </View>
        <View style={styles.dateNav}>
          <Pressable
            style={styles.iconBtn}
            onPress={() => setSelectedDate((d) => addDaysLocalDate(d, -1))}
          >
            <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          {selectedDate !== todayStr && (
            <Pressable style={styles.todayPill} onPress={() => setSelectedDate(todayStr)}>
              <Text style={styles.todayPillText}>Hoje</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.iconBtn}
            onPress={() => setSelectedDate((d) => addDaysLocalDate(d, 1))}
          >
            <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      {/* Scope Filter */}
      <View style={styles.scopeRow}>
        {(
          [
            { key: 'ALL', label: 'Tudo' },
            { key: 'PERSONAL', label: 'Meu' },
            { key: 'SHARED', label: 'Casa' },
          ] as const
        ).map((tab) => {
          const active = scope === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.scopePill, active && styles.scopePillActive]}
              onPress={() => setScope(tab.key)}
            >
              <Text style={[styles.scopeText, active && styles.scopeTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadTimeline(true)}
              tintColor={colors.primary}
            />
          }
        >
          {/* Dia todo + Contas do Héstia */}
          {allDayItems.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>DIA TODO & CONTAS</Text>
              {allDayItems.map((item) => {
                const isHestia = item.source === 'HESTIA';
                const done = item.status === 'COMPLETED';
                return (
                  <Pressable
                    key={item.occurrenceId}
                    style={[styles.card, isHestia && styles.hestiaCard]}
                    onPress={() => toggleCalendarItem(item)}
                  >
                    <IconBadge
                      icon={isHestia ? 'receipt' : item.category?.icon}
                      color={isHestia ? HESTIA_CRIMSON : item.category?.color}
                      size="sm"
                    />
                    <View style={styles.cardBody}>
                      <Text style={[styles.cardTitle, done && styles.completedText]}>
                        {item.title}
                      </Text>
                      <View style={styles.metaRow}>
                        {isHestia ? (
                          <View style={styles.hestiaPill}>
                            <Text style={styles.hestiaPillText}>
                              Héstia · {done ? 'Paga' : 'Vence hoje'}
                            </Text>
                          </View>
                        ) : (
                          <Text style={styles.cardMeta}>
                            {item.scope === 'SHARED' ? 'Casa' : 'Pessoal'} · Dia todo
                          </Text>
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Grade Horária (Blocos + Rotinas com scheduledTime projetadas) */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>GRADE HORÁRIA</Text>
            {timelineSlots.length === 0 ? (
              <View style={styles.emptyBox}>
                <Clock size={20} color={colors.textSecondary} strokeWidth={2} />
                <Text style={styles.emptyText}>
                  Nenhum bloco agendado. Toque em + para montar seu dia.
                </Text>
              </View>
            ) : (
              timelineSlots.map((slot) => {
                if (slot.type === 'item') {
                  const { item } = slot;
                  const done = item.status === 'COMPLETED';
                  return (
                    <Pressable
                      key={item.occurrenceId}
                      style={[
                        styles.timelineCard,
                        item.hasConflict && styles.conflictBorder,
                      ]}
                      onPress={() => toggleCalendarItem(item)}
                    >
                      <View style={styles.timeCol}>
                        <Text style={styles.timeStart}>{formatTime(item.startAt)}</Text>
                        <Text style={styles.timeEnd}>{formatTime(item.endAt)}</Text>
                      </View>
                      <IconBadge
                        icon={item.category?.icon}
                        color={done ? colors.success : item.category?.color}
                      />
                      <View style={styles.cardBody}>
                        <Text style={[styles.cardTitle, done && styles.completedText]}>
                          {item.title}
                        </Text>
                        <View style={styles.metaRow}>
                          <Text style={styles.cardMeta}>
                            {item.scope === 'SHARED' ? 'Casa' : 'Pessoal'}
                          </Text>
                          {item.hasConflict && (
                            <View style={styles.conflictBadge}>
                              <AlertTriangle size={12} color={colors.danger} strokeWidth={2} />
                              <Text style={styles.conflictText}>Conflito</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <View style={[styles.checkCircle, done && styles.checkCircleDone]}>
                        {done && <Check size={14} color="#FFFFFF" strokeWidth={2.5} />}
                      </View>
                    </Pressable>
                  );
                }

                const { block } = slot;
                const done = block.status === 'DONE';
                const skipped = block.status === 'SKIPPED';
                return (
                  <Pressable
                    key={`proj-${block.routineId}-${block.localDate}`}
                    style={[styles.timelineCard, styles.projectedCard]}
                    onPress={() =>
                      setRoutineStatus(block.routineId, block.localDate, block.status, 'DONE')
                    }
                  >
                    <View style={styles.timeCol}>
                      <Text style={styles.timeStart}>{block.scheduledTime}</Text>
                      <Text style={styles.timeEnd}>
                        {addMinutesToHHmm(block.scheduledTime, block.durationMinutes)}
                      </Text>
                    </View>
                    <IconBadge
                      icon={block.category?.icon || 'flame'}
                      color={done ? colors.success : skipped ? colors.warning : colors.primary}
                    />
                    <View style={styles.cardBody}>
                      <Text style={[styles.cardTitle, done && styles.completedText]}>
                        {block.title}
                      </Text>
                      <Text style={styles.cardMeta}>
                        Rotina · {block.durationMinutes} min
                        {skipped ? ' · Pulada' : ''}
                      </Text>
                    </View>
                    <View style={[styles.checkCircle, done && styles.checkCircleDone]}>
                      {done && <Check size={14} color="#FFFFFF" strokeWidth={2.5} />}
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>

          {/* Rotinas do Dia por Período */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ROTINAS DO DIA</Text>
            {PERIOD_ORDER.every((p) => (routinesByPeriod.get(p)?.length ?? 0) === 0) ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Nenhuma rotina programada para este dia.</Text>
              </View>
            ) : (
              PERIOD_ORDER.map((p) => {
                const list = routinesByPeriod.get(p) ?? [];
                if (list.length === 0) return null;
                return (
                  <View key={p} style={styles.periodGroup}>
                    <Text style={styles.periodLabel}>{PERIOD_LABELS[p]}</Text>
                    {list.map((routine) => {
                      const isDone = routine.status === 'DONE';
                      const isSkipped = routine.status === 'SKIPPED';
                      return (
                        <View key={`${routine.routineId}-${routine.localDate}`} style={styles.card}>
                          <IconBadge
                            icon={routine.category?.icon || 'flame'}
                            color={
                              isDone
                                ? colors.success
                                : isSkipped
                                  ? colors.warning
                                  : routine.category?.color
                            }
                            size="sm"
                          />
                          <View style={styles.cardBody}>
                            <Text style={[styles.cardTitle, isDone && styles.completedText]}>
                              {routine.title}
                            </Text>
                            <Text style={styles.cardMeta}>
                              {routine.scheduledTime ? `${routine.scheduledTime} · ` : ''}
                              {routine.scope === 'SHARED' ? 'Casa' : 'Pessoal'}
                              {isSkipped ? ' · Pulada (streak preservado)' : ''}
                            </Text>
                          </View>
                          <View style={styles.routineActions}>
                            <Pressable
                              style={[
                                styles.actionIconBtn,
                                isSkipped && styles.skipBtnActive,
                              ]}
                              onPress={() =>
                                setRoutineStatus(
                                  routine.routineId,
                                  routine.localDate,
                                  routine.status,
                                  'SKIPPED',
                                )
                              }
                            >
                              <FastForward
                                size={15}
                                color={isSkipped ? colors.warning : colors.textSecondary}
                                strokeWidth={2}
                              />
                            </Pressable>
                            <Pressable
                              style={[
                                styles.actionIconBtn,
                                isDone && styles.doneBtnActive,
                              ]}
                              onPress={() =>
                                setRoutineStatus(
                                  routine.routineId,
                                  routine.localDate,
                                  routine.status,
                                  'DONE',
                                )
                              }
                            >
                              <Check
                                size={16}
                                color={isDone ? '#FFFFFF' : colors.textSecondary}
                                strokeWidth={2.5}
                              />
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {/* Floating Add Button */}
      <Pressable style={styles.fab} onPress={openCreateModal}>
        <Plus size={24} color="#FFFFFF" strokeWidth={2.5} />
      </Pressable>

      {/* Quick Create Modal */}
      <Modal visible={modalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo item</Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.segmentRow}>
                <Pressable
                  style={[styles.segmentBtn, createType === 'BLOCK' && styles.segmentActive]}
                  onPress={() => setCreateType('BLOCK')}
                >
                  <Text
                    style={[styles.segmentText, createType === 'BLOCK' && styles.segmentTextActive]}
                  >
                    Bloco / Evento
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, createType === 'ROUTINE' && styles.segmentActive]}
                  onPress={() => setCreateType('ROUTINE')}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      createType === 'ROUTINE' && styles.segmentTextActive,
                    ]}
                  >
                    Rotina
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.inputLabel}>Título</Text>
              <TextInput
                style={styles.input}
                placeholder={
                  createType === 'BLOCK'
                    ? 'Ex.: Consulta / Reunião / Deep Work'
                    : 'Ex.: Tirar o lixo / Treino / Ler 20 min'
                }
                placeholderTextColor={colors.textSecondary}
                value={title}
                onChangeText={setTitle}
              />

              {createType === 'BLOCK' ? (
                <>
                  <Text style={styles.inputLabel}>Data</Text>
                  <Pressable
                    style={styles.pickerField}
                    onPress={() => setActivePicker('blockDate')}
                  >
                    <Calendar size={17} color={colors.primary} strokeWidth={2} />
                    <Text style={styles.pickerText}>{formatDateBr(blockDate)}</Text>
                  </Pressable>

                  <View style={styles.rowTwo}>
                    <View style={styles.flexOne}>
                      <Text style={styles.inputLabel}>Início</Text>
                      <Pressable
                        style={styles.pickerField}
                        onPress={() => setActivePicker('blockStart')}
                      >
                        <Clock size={17} color={colors.primary} strokeWidth={2} />
                        <Text style={styles.pickerText}>{startHHmm}</Text>
                      </Pressable>
                    </View>
                    <View style={styles.flexOne}>
                      <Text style={styles.inputLabel}>Fim</Text>
                      <Pressable
                        style={styles.pickerField}
                        onPress={() => setActivePicker('blockEnd')}
                      >
                        <Clock size={17} color={colors.primary} strokeWidth={2} />
                        <Text style={styles.pickerText}>{endHHmm}</Text>
                      </Pressable>
                    </View>
                  </View>
                </>
              ) : (
                <>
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
                        style={[
                          styles.chip,
                          routineRecurrence === opt.key && styles.chipActive,
                        ]}
                        onPress={() => setRoutineRecurrence(opt.key)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            routineRecurrence === opt.key && styles.chipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {routineRecurrence === 'WEEKLY' && (
                    <View style={styles.weekdayRow}>
                      {WEEKDAY_CHIPS.map((w) => {
                        const selected = routineDaysOfWeek.includes(w.day);
                        return (
                          <Pressable
                            key={w.day}
                            style={[styles.weekdayBtn, selected && styles.weekdayBtnActive]}
                            onPress={() => toggleWeekday(w.day)}
                          >
                            <Text
                              style={[
                                styles.weekdayText,
                                selected && styles.weekdayTextActive,
                              ]}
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
                        style={[styles.chip, period === p && styles.chipActive]}
                        onPress={() => setPeriod(p)}
                      >
                        <Text style={[styles.chipText, period === p && styles.chipTextActive]}>
                          {PERIOD_LABELS[p]}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.inputLabel}>Horário na grade (opcional)</Text>
                  <View style={styles.pickerRow}>
                    <Pressable
                      style={[styles.pickerField, { flex: 1 }]}
                      onPress={() => setActivePicker('routineTime')}
                    >
                      <Clock size={17} color={colors.primary} strokeWidth={2} />
                      <Text
                        style={[
                          styles.pickerText,
                          !routineTime && { color: colors.textSecondary },
                        ]}
                      >
                        {routineTime ? routineTime : 'Selecionar horário no relógio'}
                      </Text>
                    </Pressable>
                    {routineTime && (
                      <Pressable
                        style={styles.clearBtn}
                        onPress={() => setRoutineTime(null)}
                      >
                        <X size={16} color={colors.textSecondary} strokeWidth={2} />
                      </Pressable>
                    )}
                  </View>

                  <Text style={styles.inputLabel}>Fim da rotina (opcional)</Text>
                  <View style={styles.pickerRow}>
                    <Pressable
                      style={[styles.pickerField, { flex: 1 }]}
                      onPress={() => setActivePicker('routineUntil')}
                    >
                      <Calendar size={17} color={colors.primary} strokeWidth={2} />
                      <Text
                        style={[
                          styles.pickerText,
                          !routineUntil && { color: colors.textSecondary },
                        ]}
                      >
                        {routineUntil ? `Até ${formatDateBr(routineUntil)}` : 'Sem data final'}
                      </Text>
                    </Pressable>
                    {routineUntil && (
                      <Pressable
                        style={styles.clearBtn}
                        onPress={() => setRoutineUntil(null)}
                      >
                        <X size={16} color={colors.textSecondary} strokeWidth={2} />
                      </Pressable>
                    )}
                  </View>
                </>
              )}

              <Text style={styles.inputLabel}>Visibilidade</Text>
              <View style={styles.segmentRow}>
                <Pressable
                  style={[styles.segmentBtn, createScope === 'PERSONAL' && styles.segmentActive]}
                  onPress={() => setCreateScope('PERSONAL')}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      createScope === 'PERSONAL' && styles.segmentTextActive,
                    ]}
                  >
                    Pessoal
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, createScope === 'SHARED' && styles.segmentActive]}
                  onPress={() => setCreateScope('SHARED')}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      createScope === 'SHARED' && styles.segmentTextActive,
                    ]}
                  >
                    Casa (Compartilhado)
                  </Text>
                </Pressable>
              </View>

              {formError && <Text style={styles.errorText}>{formError}</Text>}

              <Pressable
                style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                onPress={handleQuickCreate}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Salvar</Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        {activePicker && (
          <DateTimePicker
            value={getPickerValue()}
            mode={
              activePicker === 'blockDate' || activePicker === 'routineUntil' ? 'date' : 'time'
            }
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  greeting: { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  dateSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textTransform: 'capitalize',
    marginTop: 2,
  },
  dateNav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: hexToRgba(colors.primary, 0.15),
  },
  todayPillText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  scopeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  scopePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scopePillActive: {
    backgroundColor: hexToRgba(colors.primary, 0.16),
    borderColor: hexToRgba(colors.primary, 0.4),
  },
  scopeText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  scopeTextActive: { color: colors.primary },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
  section: { marginBottom: 22 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  emptyBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emptyText: { color: colors.textSecondary, fontSize: 13, flex: 1 },
  timelineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  projectedCard: {
    borderStyle: 'dashed',
    borderColor: hexToRgba(colors.primary, 0.35),
  },
  conflictBorder: {
    borderColor: hexToRgba(colors.danger, 0.6),
  },
  hestiaCard: {
    borderColor: hexToRgba(HESTIA_CRIMSON, 0.45),
    backgroundColor: hexToRgba(HESTIA_CRIMSON, 0.08),
  },
  hestiaPill: {
    backgroundColor: hexToRgba(HESTIA_CRIMSON, 0.18),
    borderWidth: 1,
    borderColor: hexToRgba(HESTIA_CRIMSON, 0.35),
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
    marginTop: 2,
  },
  hestiaPillText: {
    color: '#F87171',
    fontSize: 11,
    fontWeight: '600',
  },
  timeCol: { width: 46, alignItems: 'flex-end' },
  timeStart: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  timeEnd: {
    fontSize: 11,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 8,
  },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  completedText: { textDecorationLine: 'line-through', color: colors.textSecondary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  conflictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: hexToRgba(colors.danger, 0.15),
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  conflictText: { color: colors.danger, fontSize: 11, fontWeight: '600' },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  periodGroup: { marginBottom: 14 },
  periodLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 8,
  },
  routineActions: { flexDirection: 'row', gap: 8 },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.md,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtnActive: {
    backgroundColor: hexToRgba(colors.warning, 0.18),
    borderColor: hexToRgba(colors.warning, 0.45),
  },
  doneBtnActive: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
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
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  segmentTextActive: { color: colors.primary },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: 4,
  },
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
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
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
  rowTwo: { flexDirection: 'row', gap: 10 },
  flexOne: { flex: 1 },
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
  errorText: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
