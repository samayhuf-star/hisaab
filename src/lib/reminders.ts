import * as Notifications from 'expo-notifications';
import { getSetting, listDues, monthTotals } from '../db';
import { formatRupees } from './format';
import { requestOneSignalPermission, syncOneSignalTags } from '../onesignal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const SCHEDULES: { hour: number; minute: number; build: (dues: Awaited<ReturnType<typeof listDues>>, salesPaise: number) => { title: string; body: string } | null }[] = [
  {
    hour: 10,
    minute: 0,
    build: (dues) => {
      if (dues.length === 0) return null;
      const total = dues.reduce((a, b) => a + b.duePaise, 0);
      return {
        title: 'Payments to collect',
        body: `${formatRupees(total)} pending from ${dues.length} ${dues.length === 1 ? 'party' : 'parties'}.`,
      };
    },
  },
  {
    hour: 14,
    minute: 0,
    build: () => ({
      title: 'Quick hisaab tip',
      body: 'Say or type a bill in Hinglish — Bahi Khaata fills items and GST for you.',
    }),
  },
  {
    hour: 19,
    minute: 0,
    build: (_dues, salesPaise) => {
      if (salesPaise <= 0) return null;
      return {
        title: 'Today\'s sales snapshot',
        body: `You recorded ${formatRupees(salesPaise)} in sales this month. Open Reports for the full picture.`,
      };
    },
  },
];

/** Schedules up to three helpful local notifications per day (dues, tip, monthly sales). Works offline; pairs with OneSignal for push. */
export async function refreshDueReminder(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if ((await getSetting('due_reminders')) !== '1') return;
  const dues = await listDues('sale');
  const month = await monthTotals();
  for (const slot of SCHEDULES) {
    const content = slot.build(dues, month.salesPaise);
    if (!content) continue;
    await Notifications.scheduleNotificationAsync({
      content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: slot.hour, minute: slot.minute },
    });
  }
}

export async function enableDueReminders(): Promise<boolean> {
  requestOneSignalPermission();
  const p = await Notifications.requestPermissionsAsync();
  if (p.granted) await syncOneSignalTags({ due_reminders: '1' });
  return p.granted;
}