import { useColorScheme } from 'react-native';
import { tokens } from './tokens';
import { ThemeMode, TextSize } from '../types/ui';

// Light theme colors
const lightColors = {
  background: '#FFFFFF',
  card: '#FFFFFF',
  text: '#1D1D1F',
  subtext: '#6E6E73',
  border: '#E5E5E7',
  tint: '#007AFF',
  danger: '#FF3B30',
};

// Dark theme colors
const darkColors = {
  background: '#000000',
  card: '#1C1C1E',
  text: '#FFFFFF',
  subtext: '#98989D',
  border: '#38383A',
  tint: '#0A84FF',
  danger: '#FF453A',
};

export const getThemeColors = (isDark: boolean) => {
  return isDark ? darkColors : lightColors;
};

export const getFontSize = (baseSize: number, textSize: TextSize): number => {
  if (textSize === 'system') {
    return baseSize; // React Native will handle system scaling
  }
  
  const step = baseSize * 0.125; // 12.5% per step
  switch (textSize) {
    case 'small':
      return baseSize - step;
    case 'default':
      return baseSize;
    case 'large':
      return baseSize + step;
    default:
      return baseSize;
  }
};

export const createTheme = (isDark: boolean, textSize: TextSize) => {
  const colors = getThemeColors(isDark);
  
  return {
    colors,
    spacing: tokens.spacing,
    radius: tokens.radius,
    fontSize: {
      xs: getFontSize(tokens.fontSize.xs, textSize),
      sm: getFontSize(tokens.fontSize.sm, textSize),
      base: getFontSize(tokens.fontSize.base, textSize),
      md: getFontSize(tokens.fontSize.md, textSize),
      lg: getFontSize(tokens.fontSize.lg, textSize),
      xl: getFontSize(tokens.fontSize.xl, textSize),
      xxl: getFontSize(tokens.fontSize.xxl, textSize),
    },
    maxContentWidth: tokens.maxContentWidth,
    shadow: {
      sm: {
        shadowColor: isDark ? '#000' : '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: isDark ? 0.3 : 0.1,
        shadowRadius: 2,
        elevation: 2,
      },
      md: {
        shadowColor: isDark ? '#000' : '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.4 : 0.15,
        shadowRadius: 4,
        elevation: 4,
      },
    },
  };
};

export type Theme = ReturnType<typeof createTheme>;
