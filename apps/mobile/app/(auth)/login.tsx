import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, MailCheck } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { IrisLogo } from '@/components/IrisLogo';
import { colors, hexToRgba, radii } from '@/theme/colors';

export default function LoginScreen() {
  const { signIn, signUp, verifyEmailCode, resendVerificationCode, enterDemoMode } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'verify'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSubmit() {
    setError(null);
    setInfoMessage(null);

    if (mode === 'verify') {
      const cleanCode = otpCode.replace(/\D/g, '');
      if (cleanCode.length !== 6) {
        setError('Digite o código de 6 dígitos enviado para o seu e-mail.');
        return;
      }
      setSubmitting(true);
      try {
        await verifyEmailCode(email.trim().toLowerCase(), cleanCode);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Código inválido');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Informe seu nome.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
      } else {
        const res = await signUp(name.trim(), email.trim(), password);
        if (res.requiresVerification) {
          setOtpCode('');
          setInfoMessage(
            res.message || 'Enviamos um código de 6 dígitos para ativar sua conta Olimpo.',
          );
          setMode('verify');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao autenticar';
      if (msg.toLowerCase().includes('confirme seu e-mail') || msg.includes('EMAIL_NOT_VERIFIED')) {
        setOtpCode('');
        setInfoMessage(msg);
        setMode('verify');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError(null);
    setInfoMessage(null);
    setResending(true);
    try {
      const msg = await resendVerificationCode(email.trim().toLowerCase());
      setInfoMessage(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao reenviar código');
    } finally {
      setResending(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandBlock}>
            <View style={styles.logoWrap}>
              <IrisLogo size={72} />
            </View>
            <Text style={styles.brandTitle}>Íris</Text>
            <Text style={styles.brandSubtitle}>Calendário, blocos de tempo e rotina</Text>
          </View>

          <View style={styles.card}>
            {mode === 'verify' ? (
              <>
                <View style={styles.verifyHeader}>
                  <View style={styles.verifyIcon}>
                    <MailCheck size={22} color={colors.primary} strokeWidth={2} />
                  </View>
                  <Text style={styles.verifyTitle}>Confirmar conta Olimpo</Text>
                  <Text style={styles.verifySubtitle}>
                    Digite o código de 6 dígitos enviado para{' '}
                    <Text style={styles.verifyEmail}>{email.trim()}</Text>
                  </Text>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Código de 6 dígitos</Text>
                  <TextInput
                    style={styles.otpInput}
                    placeholder="000000"
                    placeholderTextColor={colors.textSecondary}
                    value={otpCode}
                    onChangeText={(txt) => setOtpCode(txt.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                  />
                </View>

                {infoMessage && <Text style={styles.infoText}>{infoMessage}</Text>}
                {error && <Text style={styles.errorText}>{error}</Text>}

                <Pressable
                  style={[styles.primaryButton, submitting && styles.buttonDisabled]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Confirmar e entrar</Text>
                  )}
                </Pressable>

                <View style={styles.verifyLinks}>
                  <Pressable onPress={handleResend} disabled={resending}>
                    <Text style={styles.linkText}>
                      {resending ? 'Reenviando...' : 'Reenviar código'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setMode('login');
                      setError(null);
                      setInfoMessage(null);
                    }}
                  >
                    <Text style={styles.linkSecondary}>Voltar ao login</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <View style={styles.modeRow}>
                  <Pressable
                    style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
                    onPress={() => {
                      setMode('login');
                      setError(null);
                    }}
                  >
                    <Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>
                      Entrar
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modeTab, mode === 'register' && styles.modeTabActive]}
                    onPress={() => {
                      setMode('register');
                      setError(null);
                    }}
                  >
                    <Text style={[styles.modeText, mode === 'register' && styles.modeTextActive]}>
                      Criar conta
                    </Text>
                  </Pressable>
                </View>

                {mode === 'register' && (
                  <View style={styles.field}>
                    <Text style={styles.label}>Nome</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Seu nome"
                      placeholderTextColor={colors.textSecondary}
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                    />
                  </View>
                )}

                <View style={styles.field}>
                  <Text style={styles.label}>E-mail</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="voce@email.com"
                    placeholderTextColor={colors.textSecondary}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Senha</Text>
                  <View style={styles.passwordWrap}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="Sua senha"
                      placeholderTextColor={colors.textSecondary}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                    />
                    <Pressable
                      style={styles.eyeBtn}
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={8}
                    >
                      {showPassword ? (
                        <EyeOff size={20} color={colors.textSecondary} strokeWidth={2} />
                      ) : (
                        <Eye size={20} color={colors.textSecondary} strokeWidth={2} />
                      )}
                    </Pressable>
                  </View>
                </View>

                {error && <Text style={styles.errorText}>{error}</Text>}

                <Pressable
                  style={[styles.primaryButton, submitting && styles.buttonDisabled]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      {mode === 'login' ? 'Entrar no Íris' : 'Criar conta Olimpo'}
                    </Text>
                  )}
                </Pressable>

                <Pressable style={styles.demoBtn} onPress={enterDemoMode}>
                  <Text style={styles.demoBtnText}>Explorar Modo Demo</Text>
                </Pressable>

                <Text style={styles.hint}>Compatível com sua conta Olimpo / Héstia.</Text>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  brandBlock: { alignItems: 'center', marginBottom: 26 },
  logoWrap: { marginBottom: 14 },
  brandTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    marginTop: 6,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  verifyHeader: { alignItems: 'center', marginBottom: 18 },
  verifyIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: hexToRgba(colors.primary, 0.15),
    borderWidth: 1,
    borderColor: hexToRgba(colors.primary, 0.3),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  verifyTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  verifySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  verifyEmail: { color: colors.textPrimary, fontWeight: '600' },
  otpInput: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 8,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  verifyLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  linkText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  linkSecondary: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  infoText: { color: colors.primary, fontSize: 13, marginBottom: 10 },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: colors.elevated,
    borderRadius: radii.md,
    padding: 4,
    marginBottom: 18,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  modeTabActive: { backgroundColor: hexToRgba(colors.primary, 0.18) },
  modeText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  modeTextActive: { color: colors.primary },
  field: { marginBottom: 14 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontSize: 15,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontSize: 15,
  },
  eyeBtn: { paddingHorizontal: 14, paddingVertical: 12 },
  errorText: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  demoBtn: {
    marginTop: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
    paddingVertical: 12,
    alignItems: 'center',
  },
  demoBtnText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  hint: {
    marginTop: 14,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
