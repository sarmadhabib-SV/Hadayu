import { FastingBoundaries, PrayerTime, FastingBoundaryTimes } from '../types';
import { DateTime } from 'luxon';

export const calculateFastingBoundaries = (
  prayerTimes: PrayerTime,
  boundaries: FastingBoundaries
): FastingBoundaryTimes => {
  let suhoorEnd: Date;
  
  if (boundaries.suhoorMode === 'At Fajr') {
    suhoorEnd = prayerTimes.fajr;
  } else {
    // Imsak mode
    suhoorEnd = DateTime.fromJSDate(prayerTimes.fajr)
      .minus({ minutes: boundaries.imsakMinutes })
      .toJSDate();
  }

  let iftaar: Date;
  
  if (boundaries.iftaarMode === 'At Maghrib') {
    iftaar = prayerTimes.maghrib;
  } else {
    // Delay mode
    iftaar = DateTime.fromJSDate(prayerTimes.maghrib)
      .plus({ minutes: boundaries.delayMinutes })
      .toJSDate();
  }

  return {
    suhoorEnd,
    iftaar,
    fajr: prayerTimes.fajr,
    maghrib: prayerTimes.maghrib,
  };
};
