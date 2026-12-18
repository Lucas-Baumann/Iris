import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addDaysLocalDate,
  daysInMonth,
  getDayOfWeekLocalDate,
  getTodayLocalDateInTimezone,
  listLocalDatesBetween,
} from '@iris/shared';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react-native';
import { api, type TimelineItem, type TimelineResponse } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { IconBadge } from '@/components/IconBadge';
import { colors, hexToRgba, radii } from '@/theme/colors';

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatShortDate(localDate: string): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}

export default function CalendarScreen() {
  const { user } = useAuth();
  const timezone = user?.timezone || 'America/Sao_Paulo';
  const todayStr = useMemo(() => getTodayLocalDateInTimezone(timezone), [timezone]);

  const [viewMode, setViewMode] = useState<'MONTH' | 'WEEK'>('MONTH');
  const [year, setYear] = useState(() => Number(todayStr.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(todayStr.slice(5, 7))); // 1..12
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const weekStart = useMemo(() => {
    const dow = getDayOfWeekLocalDate(selectedDate);
    return addDaysLocalDate(selectedDate, -dow);
  }, [selectedDate]);

  const weekEnd = useMemo(() => addDaysLocalDate(weekStart, 6), [weekStart]);
  const weekDates = useMemo(() => listLocalDatesBetween(weekStart, weekEnd), [weekStart, weekEnd]);

  const monthFrom = `${year}-${pad2(month)}-01`;
  const lastDay = daysInMonth(year, month);
  const monthTo = `${year}-${pad2(month)}-${pad2(lastDay)}`;

  const queryFrom = viewMode === 'WEEK' ? weekStart : monthFrom;
  const queryTo = viewMode === 'WEEK' ? weekEnd : monthTo;

  const loadRange = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getTimeline(queryFrom, queryTo, 'ALL');
      setData(res);
    } catch {
      // mantém estado atual
    } finally {
      setLoading(false);
    }
  }, [queryFrom, queryTo]);

  useEffect(() => {
    void loadRange();
  }, [loadRange]);

  const dotsByDate = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of data?.items ?? []) {
      const list = map.get(item.occurrenceDate) ?? [];
      const c = item.source === 'HESTIA' ? '#DC2626' : item.category?.color || colors.primary;
      if (list.length < 3 && !list.includes(c)) list.push(c);
      map.set(item.occurrenceDate, list);
    }
    return map;
  }, [data]);

  const cells = useMemo(() => {
    const firstDow = getDayOfWeekLocalDate(monthFrom);
    const list: Array<string | null> = Array.from({ length: firstDow }, () => null);
    for (let d = 1; d <= lastDay; d++) {
      list.push(`${year}-${pad2(month)}-${pad2(d)}`);
    }
    return list;
  }, [monthFrom, lastDay, year, month]);

  const selectedItems = useMemo(
    () => (data?.items ?? []).filter((i) => i.occurrenceDate === selectedDate),
    [data, selectedDate],
  );

  const headerTitle = useMemo(() => {
    if (viewMode === 'WEEK') {
      return `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)} – ${weekEnd.slice(
        8,
        10,
      )}/${weekEnd.slice(5, 7)}`;
    }
    const dt = new Date(year, month - 1, 1);
    return dt.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }, [viewMode, weekStart, weekEnd, year, month]);

  function handleNavigate(delta: number) {
    if (viewMode === 'WEEK') {
      const next = addDaysLocalDate(selectedDate, delta * 7);
      setSelectedDate(next);
      setYear(Number(next.slice(0, 4)));
      setMonth(Number(next.slice(5, 7)));
      return;
    }

    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setYear(nextYear);
    setMonth(nextMonth);
  }

  function handleItemPress(item: TimelineItem) {
    if (item.source !== 'HESTIA') return;
    Alert.alert(item.title, 'Deseja abrir o Héstia para gerenciar esta conta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Abrir Héstia',
        onPress: () => {
          void Linking.openURL('hestia://').catch(() => undefined);
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{headerTitle}</Text>
        <View style={styles.navRow}>
          <Pressable style={styles.navBtn} onPress={() => handleNavigate(-1)}>
            <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Pressable style={styles.navBtn} onPress={() => handleNavigate(1)}>
            <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      {/* Alternador Mês / Semana */}
      <View style={styles.viewToggle}>
        <Pressable
          style={[styles.toggleBtn, viewMode === 'MONTH' && styles.toggleBtnActive]}
          onPress={() => setViewMode('MONTH')}
        >
          <Text style={[styles.toggleText, viewMode === 'MONTH' && styles.toggleTextActive]}>
            Mês
          </Text>
        </Pressable>
        <Pressable
          style={[styles.toggleBtn, viewMode === 'WEEK' && styles.toggleBtnActive]}
          onPress={() => setViewMode('WEEK')}
        >
          <Text style={[styles.toggleText, viewMode === 'WEEK' && styles.toggleTextActive]}>
            Semana
          </Text>
        </Pressable>
      </View>

      <View style={styles.calendarCard}>
        <View style={styles.weekHeader}>
          {WEEKDAYS.map((w, idx) => (
            <Text key={idx} style={styles.weekLabel}>
              {w}
            </Text>
          ))}
        </View>

        {viewMode === 'MONTH' ? (
          <View style={styles.grid}>
            {cells.map((date, idx) => {
              if (!date) {
                return <View key={`empty-${idx}`} style={styles.dayCell} />;
              }
              const isSelected = date === selectedDate;
              const isToday = date === todayStr;
              const dots = dotsByDate.get(date) ?? [];
              return (
                <Pressable
                  key={date}
                  style={[
                    styles.dayCell,
                    isSelected && styles.daySelected,
                    !isSelected && isToday && styles.dayToday,
                  ]}
                  onPress={() => setSelectedDate(date)}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      isSelected && styles.dayNumberSelected,
                      !isSelected && isToday && styles.dayNumberToday,
                    ]}
                  >
                    {Number(date.slice(8, 10))}
                  </Text>
                  <View style={styles.dotRow}>
                    {dots.map((dotColor, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: dotColor }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.grid}>
            {weekDates.map((date) => {
              const isSelected = date === selectedDate;
              const isToday = date === todayStr;
              const dots = dotsByDate.get(date) ?? [];
              return (
                <Pressable
                  key={date}
                  style={[
                    styles.weekCell,
                    isSelected && styles.daySelected,
                    !isSelected && isToday && styles.dayToday,
                  ]}
                  onPress={() => setSelectedDate(date)}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      isSelected && styles.dayNumberSelected,
                      !isSelected && isToday && styles.dayNumberToday,
                    ]}
                  >
                    {Number(date.slice(8, 10))}
                  </Text>
                  <View style={styles.dotRow}>
                    {dots.map((dotColor, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: dotColor }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        <Text style={styles.sectionTitle}>
          COMPROMISSOS · {formatShortDate(selectedDate).toUpperCase()}
        </Text>
        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
        ) : selectedItems.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Nenhum bloco, evento ou conta neste dia.</Text>
          </View>
        ) : (
          selectedItems.map((item) => {
            const isHestia = item.source === 'HESTIA';
            return (
              <Pressable
                key={item.occurrenceId}
                style={[styles.itemCard, isHestia && styles.hestiaItemCard]}
                onPress={() => handleItemPress(item)}
              >
                <IconBadge
                  icon={isHestia ? 'receipt' : item.category?.icon}
                  color={isHestia ? '#DC2626' : item.category?.color}
                  size="sm"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={[styles.itemMeta, isHestia && { color: '#F87171' }]}>
                    {isHestia
                      ? `Héstia · ${item.status === 'COMPLETED' ? 'Conta paga' : 'Vencimento'}`
                      : `${
                          item.allDay
                            ? 'Dia todo'
                            : `${new Date(item.startAt).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })} – ${new Date(item.endAt).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                        } · ${item.scope === 'SHARED' ? 'Casa' : 'Pessoal'}`}
                  </Text>
                </View>
                {isHestia && <ExternalLink size={15} color="#F87171" strokeWidth={2} />}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    textTransform: 'capitalize',
    fontVariant: ['tabular-nums'],
  },
  navRow: { flexDirection: 'row', gap: 8 },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewToggle: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: hexToRgba(colors.primary, 0.18),
  },
  toggleText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  toggleTextActive: { color: colors.primary },
  calendarCard: {
    marginHorizontal: 20,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  weekHeader: { flexDirection: 'row', marginBottom: 8 },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  weekCell: {
    width: '14.285%',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  daySelected: {
    backgroundColor: colors.primary,
  },
  dayToday: {
    backgroundColor: hexToRgba(colors.primary, 0.15),
    borderWidth: 1,
    borderColor: hexToRgba(colors.primary, 0.4),
  },
  dayNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dayNumberSelected: { color: '#FFFFFF', fontWeight: '700' },
  dayNumberToday: { color: colors.primary },
  dotRow: { flexDirection: 'row', gap: 3, marginTop: 3, height: 5 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  listContent: { padding: 20, paddingBottom: 40 },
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
    padding: 16,
  },
  emptyText: { color: colors.textSecondary, fontSize: 13 },
  itemCard: {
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
  hestiaItemCard: {
    borderColor: 'rgba(220, 38, 38, 0.45)',
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  itemTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  itemMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
});
