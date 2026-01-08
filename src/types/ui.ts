export type ThemeMode = 'system' | 'light' | 'dark';
export type TextSize = 'system' | 'small' | 'default' | 'large';
export type ReduceMotion = 'system' | 'on' | 'off';
export type Haptics = 'on' | 'off';

export interface UISettings {
  themeMode: ThemeMode;
  textSize: TextSize;
  reduceMotion: ReduceMotion;
  haptics: Haptics;
}

export const DEFAULT_UI_SETTINGS: UISettings = {
  themeMode: 'system',
  textSize: 'system',
  reduceMotion: 'system',
  haptics: 'on',
};
