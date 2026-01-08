import AsyncStorage from '@react-native-async-storage/async-storage';
import { Settings, Schedule, LocationData } from '../types';

const STORAGE_KEYS = {
  SETTINGS: 'hadayu_settings',
  SCHEDULE: 'hadayu_schedule',
  LAST_LOCATION: 'hadayu_last_location',
  NOTIFS_MAP: 'hadayu_notifs_map',
};

export const storage = {
  async getSettings(): Promise<Settings | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting settings:', error);
      return null;
    }
  },

  async saveSettings(settings: Settings): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  },

  async getSchedule(): Promise<Schedule | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SCHEDULE);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting schedule:', error);
      return null;
    }
  },

  async saveSchedule(schedule: Schedule): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(schedule));
    } catch (error) {
      console.error('Error saving schedule:', error);
    }
  },

  async getLastLocation(): Promise<LocationData | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.LAST_LOCATION);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting last location:', error);
      return null;
    }
  },

  async saveLastLocation(location: LocationData): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_LOCATION, JSON.stringify(location));
    } catch (error) {
      console.error('Error saving last location:', error);
    }
  },

  async getNotifsMap(): Promise<Record<string, string> | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.NOTIFS_MAP);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting notifications map:', error);
      return null;
    }
  },

  async saveNotifsMap(map: Record<string, string>): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.NOTIFS_MAP, JSON.stringify(map));
    } catch (error) {
      console.error('Error saving notifications map:', error);
    }
  },
};
