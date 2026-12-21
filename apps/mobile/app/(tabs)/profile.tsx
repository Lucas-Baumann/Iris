import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Home, LogOut, ShieldCheck, Users } from 'lucide-react-native';
import { api, type ApiHousehold } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { colors, hexToRgba, radii } from '@/theme/colors';

export default function ProfileScreen() {
  const { user, signOut, isDemo, isDemoOnlyBuild } = useAuth();
  const [household, setHousehold] = useState<ApiHousehold | null>(null);
  const [loading, setLoading] = useState(true);
  const [houseName, setHouseName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadHousehold = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getCurrentHousehold();
      setHousehold(res.household);
    } catch {
      // ignora erro temporário
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHousehold();
  }, [loadHousehold]);

  async function handleCreate() {
    if (!houseName.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.createHousehold(houseName.trim());
      setHousehold(res.household);
      setHouseName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar casa');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin() {
    if (!inviteCode.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.joinHousehold(inviteCode.trim().toUpperCase());
      setHousehold(res.household);
      setInviteCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código inválido');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Casa & Perfil</Text>

        {/* Perfil */}
        <View style={styles.card}>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.olimpoBadge}>
              <ShieldCheck size={14} color={colors.primary} strokeWidth={2} />
              <Text style={styles.olimpoBadgeText}>
                {isDemo
                  ? 'Modo Demo · Sincronizado com Héstia Demo'
                  : user?.olimpoUserId
                    ? 'Conta Olimpo / Héstia vinculada'
                    : 'Conta Íris'}
              </Text>
            </View>
          </View>
        </View>

        {/* Espaço Compartilhado */}
        <Text style={styles.sectionTitle}>ESPAÇO COMPARTILHADO (CASA / CASAL)</Text>
        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
        ) : household ? (
          <View style={styles.card}>
            <View style={styles.houseHeader}>
              <View style={styles.houseIcon}>
                <Home size={20} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.houseName}>{household.name}</Text>
                <Text style={styles.inviteLabel}>
                  Código de convite: <Text style={styles.inviteCode}>{household.inviteCode}</Text>
                </Text>
              </View>
            </View>

            <View style={styles.membersBox}>
              <View style={styles.membersHeader}>
                <Users size={14} color={colors.textSecondary} strokeWidth={2} />
                <Text style={styles.membersTitle}>
                  Membros ({household.members.length})
                </Text>
              </View>
              {household.members.map((m) => (
                <Text key={m.id} style={styles.memberRow}>
                  • {m.user.name} ({m.role === 'OWNER' ? 'Admin' : 'Membro'})
                </Text>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.helperText}>
              Crie um espaço compartilhado ou entre com um código de convite para dividir agenda e
              rotinas da casa.
            </Text>

            <Text style={styles.label}>Criar nova casa</Text>
            <View style={styles.inlineForm}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Ex.: Nossa Casa"
                placeholderTextColor={colors.textSecondary}
                value={houseName}
                onChangeText={setHouseName}
              />
              <Pressable
                style={styles.primaryBtn}
                onPress={handleCreate}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>Criar</Text>
              </Pressable>
            </View>

            <Text style={[styles.label, { marginTop: 14 }]}>Entrar com código</Text>
            <View style={styles.inlineForm}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="IRIS-XXXXXX"
                placeholderTextColor={colors.textSecondary}
                value={inviteCode}
                onChangeText={setInviteCode}
                autoCapitalize="characters"
              />
              <Pressable
                style={styles.secondaryBtn}
                onPress={handleJoin}
                disabled={submitting}
              >
                <Text style={styles.secondaryBtnText}>Entrar</Text>
              </Pressable>
            </View>

            {error && <Text style={styles.errorText}>{error}</Text>}
          </View>
        )}

        {!isDemoOnlyBuild && (
          <Pressable style={styles.logoutBtn} onPress={signOut}>
            <LogOut size={18} color={colors.danger} strokeWidth={2} />
            <Text style={styles.logoutText}>
              {isDemo ? 'Sair do Modo Demo' : 'Sair da conta'}
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '700', color: colors.textPrimary, marginBottom: 16 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 10,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  name: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  email: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  badgeRow: { flexDirection: 'row', marginTop: 12 },
  olimpoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    backgroundColor: hexToRgba(colors.primary, 0.14),
    borderWidth: 1,
    borderColor: hexToRgba(colors.primary, 0.25),
  },
  olimpoBadgeText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  houseHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  houseIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: hexToRgba(colors.primary, 0.15),
    borderWidth: 1,
    borderColor: hexToRgba(colors.primary, 0.25),
    alignItems: 'center',
    justifyContent: 'center',
  },
  houseName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  inviteLabel: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  inviteCode: { color: colors.primary, fontWeight: '700' },
  membersBox: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  membersHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  membersTitle: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  memberRow: { fontSize: 13, color: colors.textPrimary, marginTop: 4 },
  helperText: { fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  inlineForm: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  secondaryBtnText: { color: colors.textPrimary, fontWeight: '700', fontSize: 14 },
  errorText: { color: colors.danger, fontSize: 13, marginTop: 10 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: hexToRgba(colors.danger, 0.12),
    borderWidth: 1,
    borderColor: hexToRgba(colors.danger, 0.3),
    borderRadius: radii.md,
    paddingVertical: 14,
    marginTop: 8,
  },
  logoutText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
