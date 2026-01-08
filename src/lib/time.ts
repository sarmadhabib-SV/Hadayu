import { DateTime } from 'luxon';
import { TimeFormat } from '../types';

export const formatTime = (date: Date, format: TimeFormat = '24h'): string => {
  const dt = DateTime.fromJSDate(date);
  return format === '12h' ? dt.toFormat('h:mm a') : dt.toFormat('HH:mm');
};

export const formatCountdown = (milliseconds: number): string => {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

export const getCurrentTime = (): Date => {
  return new Date();
};

export const isSameDay = (date1: Date, date2: Date): boolean => {
  const d1 = DateTime.fromJSDate(date1).startOf('day');
  const d2 = DateTime.fromJSDate(date2).startOf('day');
  return d1.equals(d2);
};

export const isBefore = (date1: Date, date2: Date): boolean => {
  return DateTime.fromJSDate(date1) < DateTime.fromJSDate(date2);
};

export const addDays = (date: Date, days: number): Date => {
  return DateTime.fromJSDate(date).plus({ days }).toJSDate();
};

export const startOfDay = (date: Date): Date => {
  return DateTime.fromJSDate(date).startOf('day').toJSDate();
};

export const toISOString = (date: Date): string => {
  return DateTime.fromJSDate(date).toISODate() || '';
};

export const fromISOString = (isoString: string): Date => {
  return DateTime.fromISO(isoString).toJSDate();
};
