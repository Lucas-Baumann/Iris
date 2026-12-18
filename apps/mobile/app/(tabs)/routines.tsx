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
import type { DayPeriod } from '@iris/shared';
import { Check, FastForward, Flame, Pencil, Trash2, Trophy, X } from 'lucide-react-native';
import { api, type RoutineStat } from '@/lib/api';
import { IconBadge } from '@/components/IconBadge';
import { colors, hexToRgba, radii } from '@/theme/colors';

const PERIOD_LABELS: Record<DayPeriod, string> = {
  MORNING: 'Manhã',
  AFTERNOON: 'Tarde',
  EVENING: 'Noite',
  ANYTIME: 'Qualquer hora',
};
const PERIOD_ORDER: DayPeriod[] = ['MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME'];

export default function RoutinesScreen() {
  const [stats, setStats] = useState<RoutineStat[]>([]);
  const [todayLocalDate, setTodayLocalDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edit routine modal
  const [editing, setEditing] = useState<RoutineStat | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPeriod, setEditPeriod] = useState<DayPeriod>('ANYTIME');
  const [saving, setSaving] = useState(false);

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

  function openEdit(item: RoutineStat) {
    setEditing(item);
    setEditTitle(item.title);
    setEditPeriod(item.period);
  }

  async function handleSaveEdit() {
    if (!editing || !editTitle.trim()) return;
    setSaving(true);
    try {
      await api.updateRoutine(editing.routineId, {
        title: editTitle.trim(),
        period: editPeriod,
      });
      setEditing(null);
      await loadStats(true);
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
        <Text style={styles.subtitle}>Últimos 30 dias · Toque no lápis para editar ou excluir</Text>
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
                        {PERIOD_LABELS[item.period]} ·{' '}
                        {item.scope === 'SHARED' ? 'Casa' : 'Pessoal'} · Adesão{' '}
                        {item.adherenceRate}%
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

      {/* Edit Routine Modal */}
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

            <Text style={styles.inputLabel}>Título</Text>
            <TextInput
              style={styles.input}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Nome da rotina"
              placeholderTextColor={colors.textSecondary}
            />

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
          </View>
        </KeyboardAvoidingView>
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
  editBtn: {
    padding: 6,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: 20,
    paddingBottom: 30,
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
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
  modalFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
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
