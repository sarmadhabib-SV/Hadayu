import { Schedule } from '../types';
import { isSameDay, addDays, toISOString, startOfDay } from './time';

export const isFastingDay = (date: Date, schedule: Schedule | null): boolean => {
  if (!schedule) {
    return false;
  }

  const today = startOfDay(date);
  const todayISO = toISOString(today);

  switch (schedule.type) {
    case 'Daily':
      return true;

    case 'Weekly':
      const dayOfWeek = today.getDay();
      return schedule.weekdays.includes(dayOfWeek);

    case 'Date Range':
      const start = new Date(schedule.startDate);
      const end = new Date(schedule.endDate);
      return today >= start && today <= end;

    case 'Specific Dates':
      return schedule.dates.includes(todayISO);

    default:
      return false;
  }
};

export const getNextFastingDays = (schedule: Schedule | null, days: number = 14): boolean[] => {
  const result: boolean[] = [];
  const today = new Date();

  for (let i = 0; i < days; i++) {
    const checkDate = addDays(today, i);
    result.push(isFastingDay(checkDate, schedule));
  }

  return result;
};

export const getUpcomingFastingDates = (schedule: Schedule | null, maxDays: number = 10): Date[] => {
  const result: Date[] = [];
  const today = new Date();
  let found = 0;
  let daysChecked = 0;
  const maxDaysToCheck = 365; // Don't check more than a year ahead

  while (found < maxDays && daysChecked < maxDaysToCheck) {
    const checkDate = addDays(today, daysChecked);
    if (isFastingDay(checkDate, schedule)) {
      result.push(checkDate);
      found++;
    }
    daysChecked++;
  }

  return result;
};

export const formatScheduleDisplay = (schedule: Schedule | null): string => {
  if (!schedule) {
    return 'No fasting plan';
  }

  switch (schedule.type) {
    case 'Daily':
      return 'Every day';
    
    case 'Weekly':
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const selectedDays = schedule.weekdays
        .sort()
        .map(day => dayNames[day])
        .join(', ');
      return selectedDays || 'No days selected';
    
    case 'Date Range':
      return `${schedule.startDate} - ${schedule.endDate}`;
    
    case 'Specific Dates':
      return `${schedule.dates.length} date${schedule.dates.length !== 1 ? 's' : ''}`;
    
    default:
      return 'No fasting plan';
  }
};

