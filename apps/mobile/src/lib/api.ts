import type {
  CalendarItemKind,
  CalendarItemStatus,
  CheckinStatus,
  DayPeriod,
  ItemScope,
  RecurrenceType,
  RoutineCompletionMode,
} from '@iris/shared';

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3334';

let authToken: string | null = null;

export function setApiToken(token: string | null) {
  authToken = token;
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
      typeof data?.error === 'string' ? data.error : `Erro na requisição (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ user: ApiUser; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string, timezone = 'America/Sao_Paulo') =>
    request<{ user: ApiUser; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, timezone }),
    }),

  me: () => request<{ user: ApiUser }>('/me'),

  // Household
  getCurrentHousehold: () => request<{ household: ApiHousehold | null }>('/households/current'),

  createHousehold: (name: string) =>
    request<{ household: ApiHousehold }>('/households', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  joinHousehold: (inviteCode: string) =>
    request<{ household: ApiHousehold }>('/households/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    }),

  // Categories
  listCategories: () => request<{ categories: ApiCategory[] }>('/categories'),

  // Timeline
  getTimeline: (from: string, to: string, scope: 'ALL' | 'PERSONAL' | 'SHARED' = 'ALL') =>
    request<TimelineResponse>(
      `/timeline?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&scope=${scope}`,
    ),

  // Calendar items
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
    reminderMinutesBefore?: number | null;
  }) =>
    request<{ item: unknown }>('/calendar-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  upsertCalendarItemOverride: (
    calendarItemId: string,
    payload: {
      occurrenceDate: string;
      status?: CalendarItemStatus | null;
      isCancelled?: boolean;
    },
  ) =>
    request<{ override: unknown }>(`/calendar-items/${calendarItemId}/overrides`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Routines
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
    reminderMinutesBefore?: number | null;
  }) =>
    request<{ routine: unknown }>('/routines', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  checkinRoutine: (routineId: string, localDate: string, status: CheckinStatus | null) =>
    request<{ checkin: unknown }>(`/routines/${routineId}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ localDate, status }),
    }),

  getRoutineStats: (days = 30) =>
    request<{ todayLocalDate: string; windowDays: number; stats: RoutineStat[] }>(
      `/routines/stats?days=${days}`,
    ),
};
