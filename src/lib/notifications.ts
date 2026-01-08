import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

// Import the enum from the types
const { SchedulableTriggerInputTypes } = require('expo-notifications/build/Notifications.types');
import { Settings, Schedule, FastingBoundaryTimes } from '../types';
import { NaflSettings } from '../types/nafl';
import { storage } from './storage';
import { isFastingDay, getNextFastingDays } from './schedule';
import { addDays, isBefore } from './time';
import { calculatePrayerTimes } from './prayer';
import { calculateFastingBoundaries } from './fasting';
import { calculateNaflTimes } from './nafl';
import { formatTime } from './time';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (!Device.isDevice) {
      console.log('Notifications only work on physical devices');
      return false;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    return false;
  }
};

export const cancelAllNotifications = async (): Promise<void> => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await storage.saveNotifsMap({});
  } catch (error) {
    console.error('Error canceling notifications:', error);
  }
};

export const scheduleNotifications = async (
  settings: Settings,
  schedule: Schedule | null,
  naflSettings?: NaflSettings | null
): Promise<void> => {
  try {
    // Cancel existing notifications
    await cancelAllNotifications();

    if (!settings.notifications.enableSuhoor && !settings.notifications.enableIftaar) {
      return;
    }

    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      console.log('Notification permission not granted');
      return;
    }

    const notificationsMap: Record<string, string> = {};
    const today = new Date();
    const fastingDays = getNextFastingDays(schedule, 14);

    for (let i = 0; i < 14; i++) {
      const targetDate = addDays(today, i);
      const isFasting = fastingDays[i];

      if (!isFasting) {
        continue;
      }

      const prayerTimes = calculatePrayerTimes(
        targetDate,
        settings.location.latitude,
        settings.location.longitude,
        settings.calculationMethod,
        settings.highLatitudeRule,
        settings.school
      );

      const boundaries = calculateFastingBoundaries(prayerTimes, settings.fastingBoundaries);

      // Skip if times are in the past
      const now = new Date();
      if (isBefore(boundaries.suhoorEnd, now) && isBefore(boundaries.iftaar, now)) {
        continue;
      }

      // Schedule Suhoor reminder
      if (settings.notifications.enableSuhoor) {
        const suhoorReminderTime = new Date(
          boundaries.suhoorEnd.getTime() - settings.notifications.suhoorLeadMinutes * 60 * 1000
        );

        if (suhoorReminderTime > now) {
          const identifier = await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Suhoor ends soon',
              body: `Suhoor ends at ${boundaries.suhoorEnd.toLocaleTimeString()}`,
              sound: true,
            },
            trigger: {
              type: SchedulableTriggerInputTypes.DATE,
              date: suhoorReminderTime,
            } as any,
          });
          notificationsMap[`suhoor_${i}`] = identifier;
        }
      }

      // Schedule Iftaar reminder
      if (settings.notifications.enableIftaar) {
        const iftaarReminderTime = new Date(
          boundaries.iftaar.getTime() - settings.notifications.iftaarLeadMinutes * 60 * 1000
        );

        if (iftaarReminderTime > now) {
          const identifier = await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Iftaar soon',
              body: `Iftaar at ${boundaries.iftaar.toLocaleTimeString()}`,
              sound: true,
            },
            trigger: {
              type: SchedulableTriggerInputTypes.DATE,
              date: iftaarReminderTime,
            } as any,
          });
          notificationsMap[`iftaar_${i}`] = identifier;
        }
      }
    }

    // Schedule Nafl notifications if enabled
    if (naflSettings?.enabled) {
      for (let i = 0; i < 14; i++) {
        const targetDate = addDays(today, i);
        const tomorrowDate = addDays(today, i + 1);

        const prayerTimes = calculatePrayerTimes(
          targetDate,
          settings.location.latitude,
          settings.location.longitude,
          settings.calculationMethod,
          settings.highLatitudeRule,
          settings.school
        );

        const tomorrowPrayerTimes = calculatePrayerTimes(
          tomorrowDate,
          settings.location.latitude,
          settings.location.longitude,
          settings.calculationMethod,
          settings.highLatitudeRule,
          settings.school
        );

        const naflTimes = calculateNaflTimes(prayerTimes, tomorrowPrayerTimes.fajr, naflSettings);
        const now = new Date();

        // Schedule Ishraq notification (at window start)
        if (naflSettings.notifications.ishraqEnabled && naflTimes.ishraq && naflTimes.ishraq.start > now) {
          const identifier = await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Ishraq time',
              body: `Window: ${formatTime(naflTimes.ishraq.start, settings.timeFormat)} - ${formatTime(naflTimes.ishraq.end, settings.timeFormat)}`,
              sound: true,
            },
            trigger: {
              type: SchedulableTriggerInputTypes.DATE,
              date: naflTimes.ishraq.start,
            } as any,
          });
          notificationsMap[`nafl_ishraq_${i}`] = identifier;
        }

        // Schedule Duha (Chasht) notification (at window start or recommended time)
        if (naflSettings.notifications.duhaEnabled && naflTimes.duha) {
          const duhaNotifyTime = naflTimes.duha.recommended || naflTimes.duha.start;
          if (duhaNotifyTime > now) {
            const identifier = await Notifications.scheduleNotificationAsync({
              content: {
                title: 'Duha (Chasht) time',
                body: `Window: ${formatTime(naflTimes.duha.start, settings.timeFormat)} - ${formatTime(naflTimes.duha.end, settings.timeFormat)}`,
                sound: true,
              },
              trigger: {
                type: SchedulableTriggerInputTypes.DATE,
                date: duhaNotifyTime,
              } as any,
            });
            notificationsMap[`nafl_duha_${i}`] = identifier;
          }
        }

        // Schedule Tahajjud notification (at window start)
        if (naflSettings.notifications.tahajjudEnabled && naflTimes.tahajjud && naflTimes.tahajjud.start > now) {
          const identifier = await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Tahajjud time',
              body: `Window: ${formatTime(naflTimes.tahajjud.start, settings.timeFormat)} - ${formatTime(naflTimes.tahajjud.end, settings.timeFormat)}`,
              sound: true,
            },
            trigger: {
              type: SchedulableTriggerInputTypes.DATE,
              date: naflTimes.tahajjud.start,
            } as any,
          });
          notificationsMap[`nafl_tahajjud_${i}`] = identifier;
        }

        // Schedule Awwabin notification (at window start)
        if (naflSettings.notifications.awwabinEnabled && naflTimes.awwabin && naflTimes.awwabin.start > now) {
          const identifier = await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Awwabin time',
              body: `Window: ${formatTime(naflTimes.awwabin.start, settings.timeFormat)} - ${formatTime(naflTimes.awwabin.end, settings.timeFormat)}`,
              sound: true,
            },
            trigger: {
              type: SchedulableTriggerInputTypes.DATE,
              date: naflTimes.awwabin.start,
            } as any,
          });
          notificationsMap[`nafl_awwabin_${i}`] = identifier;
        }
      }
    }

    await storage.saveNotifsMap(notificationsMap);
  } catch (error) {
    console.error('Error scheduling notifications:', error);
  }
};

export const getScheduledNotificationCount = async (): Promise<number> => {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.length;
  } catch (error) {
    console.error('Error getting scheduled notifications:', error);
    return 0;
  }
};

