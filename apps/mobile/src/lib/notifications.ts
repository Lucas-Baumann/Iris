import * as Notifications from 'expo-notifications';
import type { TimelineItem } from './api';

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

export async function syncLocalReminders(items: TimelineItem[]): Promise<void> {
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();

    const nowMs = Date.now();
    for (const item of items) {
      if (item.reminderMinutesBefore == null || item.status !== 'PENDING' || item.allDay) {
        continue;
      }

      const triggerMs = new Date(item.startAt).getTime() - item.reminderMinutesBefore * 60_000;
      if (triggerMs <= nowMs + 5_000) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body:
            item.reminderMinutesBefore === 0
              ? 'Começando agora na sua Linha do Tempo.'
              : `Começa em ${item.reminderMinutesBefore} min.`,
          data: { calendarItemId: item.calendarItemId, occurrenceDate: item.occurrenceDate },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerMs),
        },
      });
    }
  } catch {
    // Falha silenciosa em ambientes sem suporte a notificações (ex.: simulador sem permissão)
  }
}
