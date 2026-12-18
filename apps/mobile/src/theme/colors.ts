import { IRIS_THEME } from '@iris/shared';

export const colors = {
  // Brand Celeste
  primary: IRIS_THEME.brand.primary,
  primaryHover: IRIS_THEME.brand.primaryHover,
  primaryDeep: IRIS_THEME.brand.primaryDeep,

  // Dark Mode (Principal)
  background: IRIS_THEME.dark.background,
  surface: IRIS_THEME.dark.surface,
  elevated: IRIS_THEME.dark.elevated,
  border: IRIS_THEME.dark.border,
  textPrimary: IRIS_THEME.dark.textPrimary,
  textSecondary: IRIS_THEME.dark.textSecondary,

  // Semântica
  success: IRIS_THEME.semantic.success,
  warning: IRIS_THEME.semantic.warning,
  danger: IRIS_THEME.semantic.danger,
} as const;

export const radii = IRIS_THEME.radii;

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return `rgba(14, 165, 233, ${alpha})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
