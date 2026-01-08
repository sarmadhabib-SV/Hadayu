import AsyncStorage from '@react-native-async-storage/async-storage';
import { NaflSettings, DEFAULT_NAFL_SETTINGS } from '../types/nafl';

const STORAGE_KEY = 'hadayu_nafl_settings';

export const naflStorage = {
  async get(): Promise<NaflSettings> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        
        // Migrate old offset format to new window format
        const offsets = parsed.offsets || {};
        const migratedOffsets = {
          ...DEFAULT_NAFL_SETTINGS.offsets,
          ...offsets,
        };
        
        // Migrate old field names if they exist
        if (offsets.ishraqOffsetMin !== undefined && !offsets.ishraqStartBufferMin) {
          migratedOffsets.ishraqStartBufferMin = offsets.ishraqOffsetMin;
          migratedOffsets.ishraqEndBufferMin = offsets.ishraqOffsetMin + 30; // Default 30 min window
        }
        if (offsets.duhaStartOffsetMin !== undefined && !offsets.duhaStartBufferMin) {
          migratedOffsets.duhaStartBufferMin = offsets.duhaStartOffsetMin;
        }
        if (offsets.awwabinOffsetMin !== undefined && !offsets.awwabinStartBufferMin) {
          migratedOffsets.awwabinStartBufferMin = offsets.awwabinOffsetMin;
          migratedOffsets.awwabinEndBufferMin = offsets.awwabinOffsetMin + 40; // Default 40 min window
        }
        
        // Merge with defaults to handle missing fields (including new showNaflOnHome)
        return {
          ...DEFAULT_NAFL_SETTINGS,
          ...parsed,
          showNaflOnHome: parsed.showNaflOnHome ?? DEFAULT_NAFL_SETTINGS.showNaflOnHome,
          items: { ...DEFAULT_NAFL_SETTINGS.items, ...(parsed.items || {}) },
          offsets: migratedOffsets,
          notifications: { ...DEFAULT_NAFL_SETTINGS.notifications, ...(parsed.notifications || {}) },
        };
      }
      return DEFAULT_NAFL_SETTINGS;
    } catch (error) {
      console.error('Error getting Nafl settings:', error);
      return DEFAULT_NAFL_SETTINGS;
    }
  },

  async save(settings: NaflSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving Nafl settings:', error);
    }
  },
};

