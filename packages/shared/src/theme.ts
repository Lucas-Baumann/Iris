export const IRIS_THEME = {
  brand: {
    name: 'Íris',
    slug: 'iris',
    primary: '#0EA5E9',
    primaryHover: '#38BDF8',
    primaryDeep: '#0369A1',
  },
  dark: {
    background: '#0B0D12',
    surface: '#141821',
    elevated: '#1B2130',
    border: '#232938',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    badgeBgOpacity: 0.15,
    badgeBorderOpacity: 0.25,
    navActiveBgOpacity: 0.14,
  },
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    elevated: '#F1F5F9',
    border: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    badgeBgOpacity: 0.1,
    badgeBorderOpacity: 0.18,
    navActiveBgOpacity: 0.08,
  },
  semantic: {
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
  },
  typography: {
    ui: 'Inter, system-ui, -apple-system, sans-serif',
    mono: 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace',
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  icons: {
    library: 'lucide',
    strokeWidthWeb: 1.75,
    strokeWidthMobile: 2,
    sizes: {
      sm: 16,
      md: 20,
      lg: 24,
    },
  },
} as const;

export const DEFAULT_CATEGORY_PRESETS = [
  { name: 'Trabalho', color: '#0EA5E9', icon: 'briefcase' },
  { name: 'Foco', color: '#8B5CF6', icon: 'target' },
  { name: 'Treino', color: '#10B981', icon: 'dumbbell' },
  { name: 'Casa', color: '#F59E0B', icon: 'home' },
  { name: 'Saúde', color: '#14B8A6', icon: 'heart-pulse' },
  { name: 'Estudos', color: '#6366F1', icon: 'book-open' },
  { name: 'Lazer', color: '#EC4899', icon: 'sparkles' },
] as const;
