import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BookOpen,
  Briefcase,
  Calendar,
  CalendarCheck,
  Clock,
  Dumbbell,
  Flame,
  HeartPulse,
  Home,
  Moon,
  PawPrint,
  Plane,
  Receipt,
  ShoppingBag,
  Sparkles,
  Target,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react-native';
import { colors, hexToRgba, radii } from '@/theme/colors';

const ICON_MAP: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  target: Target,
  dumbbell: Dumbbell,
  home: Home,
  receipt: Receipt,
  'heart-pulse': HeartPulse,
  'book-open': BookOpen,
  sparkles: Sparkles,
  calendar: Calendar,
  'calendar-check': CalendarCheck,
  clock: Clock,
  flame: Flame,
  users: Users,
  'shopping-bag': ShoppingBag,
  'paw-print': PawPrint,
  plane: Plane,
  utensils: Utensils,
  moon: Moon,
};

interface IconBadgeProps {
  icon?: string | null;
  color?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function IconBadge({ icon, color, size = 'md' }: IconBadgeProps) {
  const resolvedColor = color || colors.primary;
  const Icon = (icon && ICON_MAP[icon]) || Calendar;
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 20;
  const boxSize = size === 'sm' ? 30 : size === 'lg' ? 42 : 36;

  return (
    <View
      style={[
        styles.badge,
        {
          width: boxSize,
          height: boxSize,
          backgroundColor: hexToRgba(resolvedColor, 0.15),
          borderColor: hexToRgba(resolvedColor, 0.25),
        },
      ]}
    >
      <Icon size={iconSize} color={resolvedColor} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
