import { useColorScheme } from 'react-native';
import { useContext } from 'react';
import { UISettingsContext } from './UISettingsProvider';
import { createTheme, Theme } from './theme';

export const useTheme = (): Theme => {
  const systemColorScheme = useColorScheme();
  const { settings } = useContext(UISettingsContext);
  
  const isDark = settings.themeMode === 'dark' 
    ? true 
    : settings.themeMode === 'light' 
    ? false 
    : systemColorScheme === 'dark';
  
  return createTheme(isDark, settings.textSize);
};
