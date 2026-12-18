import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, FastForward, Flame, Trophy } from 'lucide-react-native';
import { api, type RoutineStat } from '@/lib/api';
import { IconBadge } from '@/components/IconBadge';
import { colors, hexToRgba, radii } from '@/theme/colors';

export default function RoutinesScreen() {
  const [stats, setStats] = useState<RoutineStat[]>([]);
  const [todayLocalDate, setTodayLocalDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.getRoutineStats(30);
      setStats(res.stats);
      setTodayLocalDate(res.todayLocalDate);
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Rotinas & Constância</Text>
        <Text style={styles.subtitle}>Últimos 30 dias · Pular preserva o streak</Text>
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
                        {item.scope === 'SHARED' ? 'Casa' : 'Pessoal'} · Adesão{' '}
                        {item.adherenceRate}%
                      </Text>
                    </View>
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
                        <Text
                          style={[
                            styles.btnText,
                            isSkipped && { color: colors.warning },
                          ]}
                        >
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
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  cardMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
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
});
