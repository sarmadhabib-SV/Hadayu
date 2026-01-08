export interface NaflSettings {
  enabled: boolean;
  includeNaflInNextEvent: boolean;
  showNaflOnHome: boolean;
  items: {
    ishraqEnabled: boolean;
    duhaEnabled: boolean;
    tahajjudEnabled: boolean;
    awwabinEnabled: boolean;
  };
  offsets: {
    ishraqStartBufferMin: number; // default 15 (minutes after sunrise)
    ishraqEndBufferMin: number; // default 60 (percentage 0-100 of time from sunrise to Dhuhr, e.g., 60 = 60%)
    duhaStartBufferMin: number; // default 30 (minutes after sunrise, only used if Ishraq is disabled)
    duhaEndBufferMin: number; // default 12 (minutes before Dhuhr)
    tahajjudEndBufferMin: number; // default 10 (minutes before Fajr)
    awwabinStartBufferMin: number; // default 20 (minutes after Maghrib)
    awwabinEndBufferMin: number; // default 60 (minutes after Maghrib, 1 hour window)
  };
  notifications: {
    ishraqEnabled: boolean;
    duhaEnabled: boolean;
    tahajjudEnabled: boolean;
    awwabinEnabled: boolean;
  };
}

export const DEFAULT_NAFL_SETTINGS: NaflSettings = {
  enabled: false,
  includeNaflInNextEvent: false,
  showNaflOnHome: false,
  items: {
    ishraqEnabled: false,
    duhaEnabled: false,
    tahajjudEnabled: false,
    awwabinEnabled: false,
  },
  offsets: {
    ishraqStartBufferMin: 15, // Minutes after sunrise (when sun reaches 4-6 degrees = one spear's height)
    ishraqEndBufferMin: 60, // Percentage (0-100) of sunrise-to-Dhuhr period OR fixed 1h 45min before Dhuhr (whichever is earlier)
    duhaStartBufferMin: 30, // Minutes after sunrise (only used if Ishraq is disabled)
    duhaEndBufferMin: 12, // Minutes before Dhuhr (avoiding prohibited time at zenith)
    tahajjudEndBufferMin: 10, // Minutes before Fajr
    awwabinStartBufferMin: 20, // Minutes after Maghrib
    awwabinEndBufferMin: 60, // Minutes after Maghrib (1 hour window)
  },
  notifications: {
    ishraqEnabled: false,
    duhaEnabled: false,
    tahajjudEnabled: false,
    awwabinEnabled: false,
  },
};

export interface NaflWindow {
  start: Date;
  end: Date;
  recommended?: Date; // Optional best time within window
}

export interface NaflTimes {
  ishraq?: NaflWindow;
  duha?: NaflWindow;
  tahajjud?: NaflWindow;
  awwabin?: NaflWindow;
}

