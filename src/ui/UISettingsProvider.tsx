import React, { createContext, useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import { UISettings, DEFAULT_UI_SETTINGS } from '../types/ui';
import { uiSettingsStorage } from '../lib/uiSettings';

interface UISettingsContextType {
  settings: UISettings;
  updateSettings: (updates: Partial<UISettings>) => void;
  isLoading: boolean;
}

export const UISettingsContext = createContext<UISettingsContextType>({
  settings: DEFAULT_UI_SETTINGS,
  updateSettings: () => {},
  isLoading: true,
});

let saveTimeout: NodeJS.Timeout | null = null;

export const UISettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<UISettings>(DEFAULT_UI_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const loaded = await uiSettingsStorage.get();
      setSettings(loaded);
    } catch (error) {
      console.error('Error loading UI settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateSettings = useCallback((updates: Partial<UISettings>) => {
    setSettings((prev) => {
      const newSettings = { ...prev, ...updates };
      
      // Debounce save
      if (saveTimeout) {
        clearTimeout(saveTimeout);
      }
      saveTimeout = setTimeout(() => {
        uiSettingsStorage.save(newSettings);
      }, 300);
      
      return newSettings;
    });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveTimeout) {
        clearTimeout(saveTimeout);
      }
    };
  }, []);

  return (
    <UISettingsContext.Provider value={{ settings, updateSettings, isLoading }}>
      {children}
    </UISettingsContext.Provider>
  );
};
