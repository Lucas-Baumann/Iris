import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  daysInMonth,
  getDayOfWeekLocalDate,
  getTodayLocalDateInTimezone,
} from '@iris/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { api, type TimelineResponse } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { IconBadge } from '@/components/IconBadge';
import { colors, hexToRgba, radii } from '@/theme/colors';

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export default function CalendarScreen() {
  const { user } = useAuth();
  const timezone = user?.timezone || 'America/Sao_Paulo';
  const todayStr = useMemo(() => getTodayLocalDateInTimezone(timezone), [timezone]);

  const [year, setYear] = useState(() => Number(todayStr.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(todayStr.slice(5, 7))); // 1..12
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const monthFrom = `${year}-${pad2(month)}-01`;
  const lastDay = daysInMonth(year, month);
  const monthTo = `${year}-${pad2(month)}-${pad2(lastDay)}`;

  const loadMonth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getTimeline(monthFrom, monthTo, 'ALL');
      setData(res);
    } catch {
      // mantém estado atual
    } finally {
      setLoading(false);
    }
  }, [monthFrom, monthTo]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth]);

  const dotsByDate = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of data?.items ?? []) {
      const list = map.get(item.occurrenceDate) ?? [];
      const c = item.category?.color || colors.primary;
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

  const monthTitle = useMemo(() => {
    const dt = new Date(year, month - 1, 1);
    return dt.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }, [year, month]);

  function shiftMonth(delta: number) {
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{monthTitle}</Text>
        <View style={styles.navRow}>
          <Pressable style={styles.navBtn} onPress={() => shiftMonth(-1)}>
            <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Pressable style={styles.navBtn} onPress={() => shiftMonth(1)}>
            <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      <View style={styles.calendarCard}>
        <View style={styles.weekHeader}>
          {WEEKDAYS.map((w, idx) => (
            <Text key={idx} style={styles.weekLabel}>
              {w}
            </Text>
          ))}
        </View>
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
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        <Text style={styles.sectionTitle}>COMPROMISSOS EM {selectedDate}</Text>
        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
        ) : selectedItems.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Nenhum bloco ou evento neste dia.</Text>
          </View>
        ) : (
          selectedItems.map((item) => {
            const isHestia = item.source === 'HESTIA';
            return (
              <View
                key={item.occurrenceId}
                style={[styles.itemCard, isHestia && styles.hestiaItemCard]}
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
              </View>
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
    paddingBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    textTransform: 'capitalize',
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
