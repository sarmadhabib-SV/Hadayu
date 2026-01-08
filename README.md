# Hadayu

A global, all-year fasting and prayer time app for Muslims. Hadayu helps you track prayer times, fasting schedules, and receive notifications for Suhoor and Iftaar throughout the year.

## What is Hadayu?

Hadayu is a comprehensive fasting and prayer time application that:

- Shows **current time** and **next prayer countdown**
- Displays **Suhoor end time** and **Iftaar time** based on configurable fasting boundaries
- Provides **notifications** before Suhoor ends and before Iftaar
- Works **any day of the year** (not limited to Ramadan)
- Works **anywhere in the world** with location-based prayer times
- Supports multiple **schools of thought** (Hanafi, Shafi'i, Jafari)
- Allows customizable **fasting schedules** (Daily, Weekly, Date Range, or Specific Dates)

## Features

### Core Features
- **Prayer Times**: Accurate prayer times calculated based on your location
- **Fasting Tracking**: Track fasting days with customizable schedules
- **Notifications**: Get reminders before Suhoor ends and before Iftaar
- **Multiple Schools**: Support for Hanafi, Shafi'i, and Jafari (Shia) calculations
- **Location-based**: Automatic GPS location or manual coordinates
- **Customizable**: Extensive settings for calculation methods, fasting boundaries, and more

### Prayer Times
- Fajr (Dawn)
- Dhuhr (Noon)
- Asr (Afternoon)
- Maghrib (Sunset)
- Isha (Night)

### Fasting Boundaries
Fasting boundaries are **separate and configurable** from prayer times:

- **Suhoor End**:
  - At Fajr, or
  - Imsak (Fajr minus N minutes)
- **Iftaar**:
  - At Maghrib, or
  - Maghrib plus delay minutes

Notifications are based on **fasting boundaries**, not raw prayer times.

## Installation & Running

### Prerequisites
- Node.js (v18 or later)
- npm or yarn
- Expo CLI (installed globally or via npx)

### Setup

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npx expo start
```

3. Run on your preferred platform:
   - **iOS**: Press `i` in the terminal or scan QR code with Camera app
   - **Android**: Press `a` in the terminal or scan QR code with Expo Go app
   - **Web**: Press `w` in the terminal

### Building for Production

For iOS and Android builds, use EAS Build or Expo CLI:
```bash
npx expo build:ios
npx expo build:android
```

## Platform Limitations

### iOS
- **No true alarms**: iOS doesn't support system alarms, so local notifications are used instead
- Notifications may be delayed if the device is in Do Not Disturb mode or battery optimization

### Android
- Notifications may be delayed by battery optimization settings
- Users may need to grant notification permissions and disable battery optimization for reliable alerts

### Web
- **No background alarms**: Web browsers cannot run alarms when the tab is closed
- Uses countdown timers and best-effort browser notifications
- For reliable notifications, keep the browser tab open

## How Fasting Boundaries Work

Fasting boundaries are **separate** from prayer times and are fully configurable:

1. **Suhoor End Boundary**:
   - Can be set to Fajr time exactly
   - Or can use Imsak (Fajr minus a configurable number of minutes)
   
2. **Iftaar Boundary**:
   - Can be set to Maghrib time exactly
   - Or can add a delay (Maghrib plus a configurable number of minutes)

This allows users to customize their fasting schedule based on their school of thought, local customs, or personal preferences.

## School Differences

### Hanafi
- Uses shadow length of 2 for Asr calculation (standard Hanafi method)

### Shafi'i
- Uses shadow length of 1 for Asr calculation (standard method)

### Jafari (Shia)
- Uses best-effort prayer time calculation
- Default fasting boundaries:
  - Suhoor: Imsak (10 minutes before Fajr)
  - Iftaar: Maghrib + 10 minutes
- All values are user-adjustable
- Clearly labeled as fasting boundaries

**Note**: The app is honest about precision and doesn't claim absolute accuracy for Jafari calculations. Users can adjust all values to match their preferences.

## Notification Caveats

### General
- Notifications are scheduled up to 14 days in advance
- Past times are automatically skipped
- Notifications are rescheduled when settings or schedule changes

### Platform-Specific
- **iOS**: Relies on local notifications, which may be delayed by system settings
- **Android**: May be affected by battery optimization - users should disable battery optimization for the app
- **Web**: Notifications only work when the browser tab is open and active

### Best Practices
- Grant all necessary permissions when prompted
- Keep the app updated
- On Android, disable battery optimization for reliable notifications
- For web, keep the browser tab open for accurate countdowns

## Default Settings

- **School**: Hanafi
- **Calculation Method**: Karachi
- **High Latitude Rule**: Angle Based
- **Suhoor Mode**: At Fajr
- **Iftaar Mode**: At Maghrib
- **Lead Minutes**: 30 minutes for both Suhoor and Iftaar reminders
- **Schedule**: Daily
- **Time Format**: 24h

All settings can be customized in the Settings screen.

## Calculation Methods

- **Karachi**: University of Islamic Sciences, Karachi
- **MWL**: Muslim World League
- **ISNA**: Islamic Society of North America
- **Egypt**: Egyptian General Authority of Survey
- **Umm al-Qura**: Umm al-Qura University, Makkah
- **Moonsighting Committee**: Moonsighting Committee Worldwide

## High Latitude Rules

For locations at high latitudes where some prayer times may not be calculable:

- **None**: No adjustment
- **Middle of the Night**: Calculates based on middle of the night
- **Seventh of the Night**: Calculates based on one-seventh of the night
- **Angle Based**: Uses angle-based calculation (default)

## Tech Stack

- **Expo**: React Native framework
- **React Native**: Mobile app framework
- **TypeScript**: Type-safe JavaScript
- **expo-notifications**: Local notifications
- **expo-location**: GPS location services
- **expo-device**: Device information
- **adhan**: Prayer time calculations
- **luxon**: Date/time handling
- **AsyncStorage**: Local data persistence
- **React Navigation**: Bottom tab navigation

## Project Structure

```
hadayu/
├── src/
│   ├── lib/          # Core logic (storage, prayer, fasting, etc.)
│   ├── screens/      # App screens (Home, Settings, etc.)
│   ├── components/   # Reusable components
│   ├── nav/          # Navigation setup
│   ├── types/        # TypeScript type definitions
│   └── ui/           # Theme and UI constants
├── App.tsx           # Main app entry point
└── app.json          # Expo configuration
```

## Storage Keys

The app uses the following AsyncStorage keys:
- `hadayu_settings`: User settings
- `hadayu_schedule`: Fasting schedule
- `hadayu_last_location`: Last known location
- `hadayu_notifs_map`: Scheduled notification identifiers

## License

This project is created for personal/community use.

## Support

For issues, questions, or contributions, please refer to the project repository.

---

**Note**: This app calculates prayer times using mathematical formulas. For matters of religious significance, users should consult with local scholars and follow local moon sighting practices when applicable.
