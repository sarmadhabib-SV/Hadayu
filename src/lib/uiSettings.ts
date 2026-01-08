import AsyncStorage from '@react-native-async-storage/async-storage';
import { UISettings, DEFAULT_UI_SETTINGS } from '../types/ui';

const STORAGE_KEY = 'hadayu_ui_settings';

export const uiSettingsStorage = {
  async get(): Promise<UISettings> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        // Merge with defaults to handle missing fields
        return { ...DEFAULT_UI_SETTINGS, ...parsed };
      }
      return DEFAULT_UI_SETTINGS;
    } catch (error) {
      console.error('Error getting UI settings:', error);
      return DEFAULT_UI_SETTINGS;
    }
  },

  async save(settings: UISettings): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving UI settings:', error);
    }
  },
};
