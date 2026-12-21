import * as Notifications from 'expo-notifications';
import { addDaysLocalDate } from '@iris/shared';
import { api, type TimelineItem, type TimelineRoutine } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  if (existingStatus === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function formatReminderBody(minutesBefore: number, fallbackLabel: string): string {
  if (minutesBefore === 0) return `Começando agora · ${fallbackLabel}`;
  if (minutesBefore < 60) return `Começa em ${minutesBefore} min · ${fallbackLabel}`;
  if (minutesBefore === 60) return `Começa em 1 hora · ${fallbackLabel}`;
  const hours = Math.round(minutesBefore / 60);
  if (hours < 24) return `Começa em ${hours}h · ${fallbackLabel}`;
  return `Lembrete de 1 dia antes · ${fallbackLabel}`;
}

export async function syncLocalReminders(
  items: TimelineItem[],
  routines: TimelineRoutine[] = [],
): Promise<void> {
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();

    const nowMs = Date.now();

    // 1. Blocos, eventos e vencimentos do Héstia
    for (const item of items) {
      if (item.status !== 'PENDING') continue;

      if (item.source === 'HESTIA') {
        const billTrigger = new Date(`${item.occurrenceDate}T09:00:00`).getTime();
        if (billTrigger > nowMs + 5_000) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Conta Héstia vence hoje`,
              body: item.title,
              data: { source: 'HESTIA', calendarItemId: item.calendarItemId },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(billTrigger),
            },
          });
        }
        continue;
      }

      if (item.reminderMinutesBefore == null || item.allDay) continue;

      const triggerMs = new Date(item.startAt).getTime() - item.reminderMinutesBefore * 60_000;
      if (triggerMs <= nowMs + 5_000) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: formatReminderBody(item.reminderMinutesBefore, 'Linha do Tempo'),
          data: { calendarItemId: item.calendarItemId, occurrenceDate: item.occurrenceDate },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerMs),
        },
      });
    }

    // 2. Rotinas com horário e lembrete configurado
    for (const routine of routines) {
      if (routine.status !== null || !routine.scheduledTime || routine.reminderMinutesBefore == null) {
        continue;
      }

      const startMs = new Date(`${routine.localDate}T${routine.scheduledTime}:00`).getTime();
      const triggerMs = startMs - routine.reminderMinutesBefore * 60_000;
      if (triggerMs <= nowMs + 5_000) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: routine.title,
          body: formatReminderBody(routine.reminderMinutesBefore, 'Rotina'),
          data: { routineId: routine.routineId, localDate: routine.localDate },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerMs),
        },
      });
    }
  } catch {
    // Falha silenciosa em ambientes sem suporte a notificações
  }
}

export async function syncNext7DaysReminders(todayStr: string): Promise<void> {
  try {
    const toDate = addDaysLocalDate(todayStr, 6);
    const res = await api.getTimeline(todayStr, toDate, 'ALL');
    await syncLocalReminders(res.items, res.routines);
  } catch {
    // Falha silenciosa em background
  }
}
