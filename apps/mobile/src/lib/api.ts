import type {
  CalendarItemKind,
  CalendarItemStatus,
  CheckinStatus,
  DayPeriod,
  ItemScope,
  RecurrenceType,
  RoutineCompletionMode,
} from '@iris/shared';

import {
  DEMO_CATEGORIES,
  DEMO_HOUSEHOLD,
  DEMO_USER,
  demoStore,
} from './demo-data';

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://hestia-api-mbgp.onrender.com';

let authToken: string | null = null;
let demoModeEnabled = process.env.EXPO_PUBLIC_DEMO_ONLY === 'true';

export function setApiToken(token: string | null) {
  authToken = token;
}

export function setApiDemoMode(enabled: boolean) {
  demoModeEnabled = enabled;
}

export interface ApiUser {
  id: string;
  olimpoUserId?: string | null;
  name: string;
  email: string;
  timezone: string;
  memberships?: Array<{
    role: 'OWNER' | 'MEMBER';
    household: {
      id: string;
      name: string;
      inviteCode: string;
    };
  }>;
}

export interface ApiHousehold {
  id: string;
  name: string;
  inviteCode: string;
  members: Array<{
    id: string;
    role: 'OWNER' | 'MEMBER';
    user: { id: string; name: string; email: string };
  }>;
}

export interface ApiCategory {
  id: string;
  scope: ItemScope;
  name: string;
  color: string;
  icon: string;
}

export interface TimelineItem {
  occurrenceId: string;
  calendarItemId: string;
  occurrenceDate: string;
  scope: ItemScope;
  kind: CalendarItemKind;
  title: string;
  description: string | null;
  location: string | null;
  status: CalendarItemStatus;
  allDay: boolean;
  startAt: string;
  endAt: string;
  recurrenceType: RecurrenceType;
  recurrenceDaysOfWeek?: number[];
  recurrenceUntil?: string | null;
  reminderMinutesBefore: number | null;
  source: string;
  category: ApiCategory | null;
  hasConflict: boolean;
}

export interface TimelineRoutine {
  routineId: string;
  localDate: string;
  scope: ItemScope;
  title: string;
  description: string | null;
  period: DayPeriod;
  scheduledTime: string | null;
  durationMinutes: number | null;
  completionMode: RoutineCompletionMode;
  recurrenceType?: Exclude<RecurrenceType, 'NONE'>;
  recurrenceDaysOfWeek?: number[];
  recurrenceUntil?: string | null;
  reminderMinutesBefore?: number | null;
  status: CheckinStatus | null;
  category: ApiCategory | null;
}

export interface ProjectedRoutineBlock {
  routineId: string;
  localDate: string;
  scheduledTime: string;
  durationMinutes: number;
  title: string;
  scope: ItemScope;
  status: CheckinStatus | null;
  category: ApiCategory | null;
}

export interface TimelineResponse {
  from: string;
  to: string;
  timezone: string;
  items: TimelineItem[];
  routines: TimelineRoutine[];
  projectedRoutineBlocks: ProjectedRoutineBlock[];
}

export interface RoutineStat {
  routineId: string;
  title: string;
  scope: ItemScope;
  period: DayPeriod;
  scheduledTime?: string | null;
  durationMinutes?: number | null;
  completionMode?: RoutineCompletionMode;
  recurrenceType?: Exclude<RecurrenceType, 'NONE'>;
  recurrenceDaysOfWeek?: number[];
  recurrenceUntil?: string | null;
  reminderMinutesBefore?: number | null;
  category: ApiCategory | null;
  todayStatus: CheckinStatus | null;
  currentStreak: number;
  bestStreak: number;
  doneCount: number;
  skippedCount: number;
  scheduledCount: number;
  adherenceRate: number;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${DEFAULT_API_URL.replace(/\/$/, '')}${path}`, {
    ...init,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.message === 'string' && data.message.trim().length > 0
        ? data.message
        : typeof data?.error === 'string'
          ? data.error
          : `Erro na requisição (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  // Auth (Héstia / Olimpo unificado)
  login: (email: string, password: string) =>
    request<{ user: ApiUser; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string) =>
    request<
      | { user: ApiUser; token: string }
      | { requiresVerification: true; email: string; message?: string }
    >('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  verifyEmail: (email: string, code: string) =>
    request<{ user: ApiUser; token: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),

  resendVerification: (email: string) =>
    request<{ ok: boolean; cooldownSeconds?: number; message?: string }>(
      '/auth/resend-verification',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
    ),

  me: async () => {
    if (demoModeEnabled) return { user: DEMO_USER };
    const raw = await request<ApiUser & { user?: ApiUser }>('/auth/me');
    const user: ApiUser = raw.user ?? {
      id: raw.id,
      olimpoUserId: raw.id,
      name: raw.name,
      email: raw.email,
      timezone: raw.timezone || 'America/Sao_Paulo',
    };
    return { user };
  },

  // Household (Héstia / Olimpo unificado)
  getCurrentHousehold: async () => {
    if (demoModeEnabled) return { household: DEMO_HOUSEHOLD };
    try {
      const raw = await request<ApiHousehold & { household?: ApiHousehold | null }>(
        '/households/current',
      );
      return { household: 'household' in raw ? (raw.household ?? null) : raw };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('nenhuma casa') || msg.includes('não encontrada')) {
        return { household: null };
      }
      throw err;
    }
  },

  createHousehold: async (name: string) => {
    if (demoModeEnabled) return { household: DEMO_HOUSEHOLD };
    const raw = await request<ApiHousehold & { household?: ApiHousehold }>('/households', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    return { household: raw.household ?? raw };
  },

  joinHousehold: (inviteCode: string) => {
    if (demoModeEnabled) return Promise.resolve({ household: DEMO_HOUSEHOLD });
    return request<{ household: ApiHousehold }>('/households/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  // Categories (Módulo /iris/*)
  listCategories: () => {
    if (demoModeEnabled) return Promise.resolve({ categories: DEMO_CATEGORIES });
    return request<{ categories: ApiCategory[] }>('/iris/categories');
  },

  // Timeline (Módulo /iris/*)
  getTimeline: (from: string, to: string, scope: 'ALL' | 'PERSONAL' | 'SHARED' = 'ALL') => {
    if (demoModeEnabled) return Promise.resolve(demoStore.getTimeline(from, to, scope));
    return request<TimelineResponse>(
      `/iris/timeline?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&scope=${scope}`,
    );
  },

  // Calendar items (Módulo /iris/*)
  createCalendarItem: (payload: {
    scope: ItemScope;
    categoryId?: string | null;
    kind: CalendarItemKind;
    title: string;
    description?: string | null;
    allDay?: boolean;
    startAt: string;
    endAt: string;
    localDate?: string | null;
    recurrenceType?: RecurrenceType;
    recurrenceDaysOfWeek?: number[];
    recurrenceUntil?: string | null;
    reminderMinutesBefore?: number | null;
  }) => {
    if (demoModeEnabled) {
      try {
        return Promise.resolve(demoStore.createCalendarItem(payload));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return request<{ item: unknown }>('/iris/calendar-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateCalendarItem: (
    calendarItemId: string,
    payload: {
      categoryId?: string | null;
      title?: string;
      startAt?: string;
      endAt?: string;
      recurrenceType?: RecurrenceType;
      recurrenceDaysOfWeek?: number[];
      recurrenceUntil?: string | null;
      reminderMinutesBefore?: number | null;
    },
  ) => {
    if (demoModeEnabled) {
      try {
        return Promise.resolve(demoStore.updateCalendarItem(calendarItemId, payload));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return request<{ item: unknown }>(`/iris/calendar-items/${calendarItemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteCalendarItem: (calendarItemId: string) => {
    if (demoModeEnabled) {
      demoStore.deleteCalendarItem(calendarItemId);
      return Promise.resolve(undefined);
    }
    return request<void>(`/iris/calendar-items/${calendarItemId}`, {
      method: 'DELETE',
    });
  },

  upsertCalendarItemOverride: (
    calendarItemId: string,
    payload: {
      occurrenceDate: string;
      status?: CalendarItemStatus | null;
      isCancelled?: boolean;
    },
  ) => {
    if (demoModeEnabled) {
      return Promise.resolve(
        demoStore.toggleBlockOccurrence(calendarItemId, payload.occurrenceDate, payload.status),
      );
    }
    return request<{ override: unknown }>(`/iris/calendar-items/${calendarItemId}/overrides`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Routines (Módulo /iris/*)
  createRoutine: (payload: {
    scope: ItemScope;
    categoryId?: string | null;
    title: string;
    period: DayPeriod;
    scheduledTime?: string | null;
    durationMinutes?: number | null;
    completionMode?: RoutineCompletionMode;
    recurrenceType: Exclude<RecurrenceType, 'NONE'>;
    recurrenceDaysOfWeek?: number[];
    recurrenceUntil?: string | null;
    reminderMinutesBefore?: number | null;
  }) => {
    if (demoModeEnabled) return Promise.resolve(demoStore.createRoutine(payload));
    return request<{ routine: unknown }>('/iris/routines', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateRoutine: (
    routineId: string,
    payload: {
      categoryId?: string | null;
      title?: string;
      period?: DayPeriod;
      scheduledTime?: string | null;
      durationMinutes?: number | null;
      completionMode?: RoutineCompletionMode;
      recurrenceType?: Exclude<RecurrenceType, 'NONE'>;
      recurrenceDaysOfWeek?: number[];
      recurrenceUntil?: string | null;
      reminderMinutesBefore?: number | null;
      active?: boolean;
    },
  ) => {
    if (demoModeEnabled) return Promise.resolve(demoStore.updateRoutine(routineId, payload));
    return request<{ routine: unknown }>(`/iris/routines/${routineId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteRoutine: (routineId: string) => {
    if (demoModeEnabled) {
      demoStore.deleteRoutine(routineId);
      return Promise.resolve(undefined);
    }
    return request<void>(`/iris/routines/${routineId}`, {
      method: 'DELETE',
    });
  },

  checkinRoutine: (routineId: string, localDate: string, status: CheckinStatus | null) => {
    if (demoModeEnabled)
      return Promise.resolve(demoStore.checkinRoutine(routineId, localDate, status));
    return request<{ checkin: unknown }>(`/iris/routines/${routineId}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ localDate, status }),
    });
  },

  getRoutineStats: (days = 30) => {
    if (demoModeEnabled) return Promise.resolve(demoStore.getRoutineStats(days));
    return request<{ todayLocalDate: string; windowDays: number; stats: RoutineStat[] }>(
      `/iris/routines/stats?days=${days}`,
    );
  },
};
