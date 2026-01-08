import { PrayerTime } from '../types';
import { NaflSettings, NaflTimes, NaflWindow } from '../types/nafl';

/**
 * Calculate Nafl prayer time windows based on obligatory prayer times and settings
 */
export const calculateNaflTimes = (
  prayerTimes: PrayerTime,
  nextDayFajr: Date, // Fajr of next day for Tahajjud calculation
  settings: NaflSettings
): NaflTimes => {
  const times: NaflTimes = {};

  if (!settings.enabled) {
    return times;
  }

  /**
   * Ishraq Prayer Window Calculation (Based on Islamic Principles)
   * 
   * Islamic Basis:
   * - Start: When sun rises to "one spear's length" (قدر رمح) above horizon, approximately 4-6 degrees.
   *   This occurs approximately 15-20 minutes after sunrise. (Hadith: Sun rising to height of spear)
   * - End: "Just before the sun reaches its zenith (midday)" as per Islamic sources.
   *   Since there is no precise definition, we use a conservative approach based on established practice:
   *   Ishraq typically ends 1h 45min to 2 hours before Dhuhr to ensure sufficient buffer before prohibited times.
   * 
   * Calculation Method:
   * We use two methods and take the earlier (more conservative) result:
   * 1. Fixed time: 1h 45min (105 minutes) before Dhuhr - conservative standard practice
   * 2. Percentage: Configurable percentage (default 60%) of sunrise-to-Dhuhr period - adjusts for seasons
   * 
   * This ensures we never extend too close to the prohibited time before Dhuhr (when sun is at zenith).
   */
  if (settings.items.ishraqEnabled && prayerTimes.sunrise) {
    // Start: Sunrise + configured minutes (default 15-20 mins for sun to reach 4-6 degrees)
    const start = new Date(prayerTimes.sunrise);
    start.setMinutes(start.getMinutes() + settings.offsets.ishraqStartBufferMin);
    
    const sunriseToDhuhrMs = prayerTimes.dhuhr.getTime() - prayerTimes.sunrise.getTime();
    
    // Method 1: Fixed conservative time before Dhuhr (1h 53min = 113 minutes)
    // This is based on observed Islamic calculator practice: Ishraq ends approximately 
    // 1h 45min to 2h before Dhuhr, with 1h 53min being a common conservative practice
    // This ensures Ishraq ends with ample buffer before the prohibited time (when sun approaches zenith)
    const minutesBeforeDhuhr = 113; // 1 hour 53 minutes - conservative Islamic practice (matches observed calculations)
    const method1End = new Date(prayerTimes.dhuhr.getTime() - (minutesBeforeDhuhr * 60 * 1000));
    
    // Method 2: Percentage-based calculation
    // Default: 60% of sunrise-to-Dhuhr period (allows for seasonal adjustment)
    // This percentage is based on observed Islamic calculator practice
    const fraction = settings.offsets.ishraqEndBufferMin / 100;
    const clampedFraction = Math.max(0.50, Math.min(0.75, fraction)); // Clamp between 50% and 75%
    const method2End = new Date(prayerTimes.sunrise.getTime() + (sunriseToDhuhrMs * clampedFraction));
    
    // Take the EARLIER end time (more conservative, ensures sufficient buffer before Dhuhr)
    // This prevents Ishraq from extending into prohibited time near zenith
    const end = method1End < method2End ? method1End : method2End;
    
    // Safety check: Ensure Ishraq doesn't start after its end time
    if (start >= end) {
      // Fallback: Set end to reasonable time after start (minimum 1.5 hours window)
      const fallbackEnd = new Date(start);
      fallbackEnd.setMinutes(fallbackEnd.getMinutes() + 90); // 1.5 hours minimum
      const safeEnd = fallbackEnd < prayerTimes.dhuhr 
        ? fallbackEnd 
        : new Date(prayerTimes.dhuhr.getTime() - (60 * 60 * 1000)); // At least 1 hour before Dhuhr
      times.ishraq = { start, end: safeEnd };
    } else {
      times.ishraq = { start, end };
    }
  }

  /**
   * Duha (Chasht) Prayer Window Calculation (Based on Islamic Principles)
   * 
   * Islamic Basis:
   * - Start: After Ishraq prayer time ends (continuous, no gap). If Ishraq is not enabled,
   *   Duha can start approximately 20-30 minutes after sunrise.
   * - End: Approximately 10-15 minutes before Dhuhr prayer, to avoid the prohibited time
   *   when the sun is at its zenith (highest point).
   * - Optimal/Best Time: Midpoint between start and end, when the sun's heat becomes intense.
   *   This is considered the most virtuous time for Duha prayer. (Hadith mentions praying
   *   when the heat becomes intense)
   * 
   * Calculation Method:
   * - If Ishraq is enabled: Duha starts exactly when Ishraq ends (continuous period)
   * - If Ishraq is not enabled: Duha starts using configured offset after sunrise
   * - Duha ends: Dhuhr time minus configured buffer (default 10-15 minutes)
   * - Best time: Midpoint between start and end (when sun's heat is intense)
   */
  if (settings.items.duhaEnabled && prayerTimes.sunrise) {
    let start: Date;
    
    // If Ishraq is enabled, Duha starts exactly when Ishraq ends (continuous, no gap)
    // This aligns with the Islamic understanding that Duha follows Ishraq
    if (times.ishraq) {
      start = new Date(times.ishraq.end);
    } else {
      // If Ishraq is not enabled, Duha starts after sunrise (using configured offset)
      // Default: 20-30 minutes after sunrise
      start = new Date(prayerTimes.sunrise);
      start.setMinutes(start.getMinutes() + settings.offsets.duhaStartBufferMin);
    }
    
    // End: Dhuhr minus buffer (default 10-15 minutes before Dhuhr)
    // This ensures we don't pray during the prohibited time when sun is at zenith
    const end = new Date(prayerTimes.dhuhr);
    end.setMinutes(end.getMinutes() - settings.offsets.duhaEndBufferMin);
    
    // Safety check: Ensure Duha doesn't start after its end time
    if (start >= end) {
      // Fallback: Start Duha at least 20 minutes before its end time
      start = new Date(end);
      start.setMinutes(start.getMinutes() - 20);
    }
    
    // Calculate recommended/best time (midpoint between start and end)
    // This is when sun's heat becomes intense - the most virtuous time for Duha
    const midpointMs = (start.getTime() + end.getTime()) / 2;
    const recommended = new Date(midpointMs);
    
    times.duha = { start, end, recommended };
  }

  // Tahajjud window: Start = LastThirdStart, End = Fajr - tahajjudEndBufferMin
  // LastThirdStart = Isha + (2/3 * nightDuration)
  if (settings.items.tahajjudEnabled) {
    const nightStart = prayerTimes.isha;
    const nightEnd = nextDayFajr;
    const nightDuration = nightEnd.getTime() - nightStart.getTime();
    const lastThirdStart = new Date(nightStart.getTime() + (2 / 3) * nightDuration);
    
    const end = new Date(nextDayFajr);
    end.setMinutes(end.getMinutes() - settings.offsets.tahajjudEndBufferMin);
    
    times.tahajjud = { start: lastThirdStart, end };
  }

  // Awwabin window: Start = Maghrib + awwabinStartBufferMin, End = Maghrib + awwabinEndBufferMin
  if (settings.items.awwabinEnabled) {
    const start = new Date(prayerTimes.maghrib);
    start.setMinutes(start.getMinutes() + settings.offsets.awwabinStartBufferMin);
    
    const end = new Date(prayerTimes.maghrib);
    end.setMinutes(end.getMinutes() + settings.offsets.awwabinEndBufferMin);
    
    times.awwabin = { start, end };
  }

  return times;
};

/**
 * Get all prayer events (obligatory + enabled Nafl) sorted by time
 * Uses window start times for Nafl prayers
 */
export const getAllPrayerEvents = (
  prayerTimes: PrayerTime,
  naflTimes: NaflTimes,
  currentTime: Date
): Array<{ name: string; time: Date; isNafl: boolean }> => {
  const events: Array<{ name: string; time: Date; isNafl: boolean }> = [
    { name: 'Fajr', time: prayerTimes.fajr, isNafl: false },
    { name: 'Dhuhr', time: prayerTimes.dhuhr, isNafl: false },
    { name: 'Asr', time: prayerTimes.asr, isNafl: false },
    { name: 'Maghrib', time: prayerTimes.maghrib, isNafl: false },
    { name: 'Isha', time: prayerTimes.isha, isNafl: false },
  ];

  // Add Nafl prayers using window start times
  if (naflTimes.ishraq) {
    events.push({ name: 'Ishraq', time: naflTimes.ishraq.start, isNafl: true });
  }
  if (naflTimes.duha) {
    // Use recommended time if available, otherwise start
    events.push({ name: 'Duha (Chasht)', time: naflTimes.duha.recommended || naflTimes.duha.start, isNafl: true });
  }
  if (naflTimes.tahajjud) {
    events.push({ name: 'Tahajjud', time: naflTimes.tahajjud.start, isNafl: true });
  }
  if (naflTimes.awwabin) {
    events.push({ name: 'Awwabin', time: naflTimes.awwabin.start, isNafl: true });
  }

  // Sort by time and filter future events
  return events
    .filter((e) => e.time > currentTime)
    .sort((a, b) => a.time.getTime() - b.time.getTime());
};
