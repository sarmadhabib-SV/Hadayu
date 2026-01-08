import { Coordinates, CalculationParameters, PrayerTimes, CalculationMethod, HighLatitudeRule as AdhanHighLatitudeRule, Madhab } from 'adhan';
import { School, CalculationMethod as CalcMethod, HighLatitudeRule, PrayerTime } from '../types';

const CALC_METHOD_MAP: Record<CalcMethod, () => CalculationParameters> = {
  Karachi: () => CalculationMethod.Karachi(),
  MWL: () => CalculationMethod.MuslimWorldLeague(),
  ISNA: () => CalculationMethod.NorthAmerica(),
  Egypt: () => CalculationMethod.Egyptian(),
  'Umm al-Qura': () => CalculationMethod.UmmAlQura(),
  'Moonsighting Committee': () => CalculationMethod.MoonsightingCommittee(),
};

export const calculatePrayerTimes = (
  date: Date,
  latitude: number,
  longitude: number,
  calcMethod: CalcMethod,
  highLatitudeRule: HighLatitudeRule,
  school: School
): PrayerTime => {
  const coordinates = new Coordinates(latitude, longitude);
  
  const getParams = CALC_METHOD_MAP[calcMethod] || CALC_METHOD_MAP.Karachi;
  const params = getParams();

  // Set high latitude rule
  if (highLatitudeRule === 'Middle of the Night') {
    params.highLatitudeRule = AdhanHighLatitudeRule.MiddleOfTheNight;
  } else if (highLatitudeRule === 'Seventh of the Night') {
    params.highLatitudeRule = AdhanHighLatitudeRule.SeventhOfTheNight;
  } else if (highLatitudeRule === 'Angle Based') {
    params.highLatitudeRule = AdhanHighLatitudeRule.TwilightAngle;
  }

  // Set madhab for Asr calculation
  if (school === 'Hanafi') {
    params.madhab = Madhab.Hanafi;
  } else if (school === "Shafi'i") {
    params.madhab = Madhab.Shafi;
  } else {
    // Jafari - use Shafi as best effort
    params.madhab = Madhab.Shafi;
  }

  const prayerTimes = new PrayerTimes(coordinates, date, params);
  
  return {
    fajr: prayerTimes.fajr,
    dhuhr: prayerTimes.dhuhr,
    asr: prayerTimes.asr,
    maghrib: prayerTimes.maghrib,
    isha: prayerTimes.isha,
    sunrise: prayerTimes.sunrise, // Add sunrise for Nafl calculations
  };
};

export const getNextPrayer = (
  prayerTimes: PrayerTime,
  currentTime: Date,
  latitude: number,
  longitude: number,
  calcMethod: CalcMethod,
  highLatitudeRule: HighLatitudeRule,
  school: School
): { name: string; time: Date } => {
  const prayers: Array<{ name: string; time: Date }> = [
    { name: 'Fajr', time: prayerTimes.fajr },
    { name: 'Dhuhr', time: prayerTimes.dhuhr },
    { name: 'Asr', time: prayerTimes.asr },
    { name: 'Maghrib', time: prayerTimes.maghrib },
    { name: 'Isha', time: prayerTimes.isha },
  ];

  // Find next prayer today
  for (const prayer of prayers) {
    if (prayer.time > currentTime) {
      return prayer;
    }
  }

  // If all prayers passed, return tomorrow's Fajr
  const tomorrow = new Date(currentTime);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowPrayerTimes = calculatePrayerTimes(
    tomorrow,
    latitude,
    longitude,
    calcMethod,
    highLatitudeRule,
    school
  );

  return { name: 'Fajr', time: tomorrowPrayerTimes.fajr };
};

