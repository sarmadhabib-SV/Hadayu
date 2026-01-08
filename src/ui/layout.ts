import { useWindowDimensions, Platform } from 'react-native';
import { tokens } from './tokens';

export const useResponsive = () => {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  
  const isSmallPhone = width < tokens.breakpoints.smallPhone;
  const isPhone = width < tokens.breakpoints.tablet && !isWeb;
  const isTablet = width >= tokens.breakpoints.tablet && !isWeb;
  const isWide = width >= tokens.breakpoints.tablet;
  
  const contentWidth = Math.min(
    Math.max(width - (isWeb ? 64 : 32), tokens.minContentWidth),
    tokens.maxContentWidth
  );
  
  const columns = isWide ? 2 : 1;
  
  return {
    isSmallPhone,
    isPhone,
    isTablet,
    isWeb,
    isWide,
    width,
    height,
    contentWidth,
    columns,
  };
};
