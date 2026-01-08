import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  TextStyle,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from './useTheme';
import { useResponsive } from './layout';
import { useContext } from 'react';
import { UISettingsContext } from './UISettingsProvider';
import * as Haptics from 'expo-haptics';

// Screen wrapper
export const Screen: React.FC<{ children: React.ReactNode; style?: ViewStyle }> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: theme.colors.background }, style]}>
      {children}
    </View>
  );
};

// Container - centers content on web, uses contentWidth
export const Container: React.FC<{ children: React.ReactNode; style?: ViewStyle }> = ({
  children,
  style,
}) => {
  const { contentWidth, isWeb, isWide } = useResponsive();
  const theme = useTheme();
  
  return (
    <View
      style={[
        {
          flex: 1,
          width: '100%',
          maxWidth: isWeb ? contentWidth : '100%',
          alignSelf: 'center',
          paddingHorizontal: isWeb ? theme.spacing.lg : theme.spacing.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

// Card
export const Card: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}> = ({ children, style, onPress }) => {
  const theme = useTheme();
  const { settings } = useContext(UISettingsContext);
  
  const cardStyle = [
    {
      backgroundColor: theme.colors.card,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.lg,
      ...theme.shadow.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    style,
  ];
  
  if (onPress) {
    return (
      <TouchableOpacity
        style={cardStyle}
        onPress={onPress}
        activeOpacity={0.7}
      >
        {children}
      </TouchableOpacity>
    );
  }
  
  return <View style={cardStyle}>{children}</View>;
};

// Row
export const Row: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
  align?: 'flex-start' | 'center' | 'flex-end';
}> = ({ children, style, justify = 'flex-start', align = 'center' }) => {
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          justifyContent: justify,
          alignItems: align,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

// Spacer
export const Spacer: React.FC<{ size?: number }> = ({ size = 16 }) => {
  return <View style={{ height: size }} />;
};

// Divider
export const Divider: React.FC<{ style?: ViewStyle }> = ({ style }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          height: 1,
          backgroundColor: theme.colors.border,
          marginVertical: theme.spacing.md,
        },
        style,
      ]}
    />
  );
};

// Typography components
export const Title: React.FC<{ children: React.ReactNode; style?: TextStyle }> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: theme.fontSize.xl,
          fontWeight: '700',
          color: theme.colors.text,
          letterSpacing: -0.5,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

export const H1: React.FC<{ children: React.ReactNode; style?: TextStyle }> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: theme.fontSize.lg,
          fontWeight: '600',
          color: theme.colors.text,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

export const H2: React.FC<{ children: React.ReactNode; style?: TextStyle }> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: theme.fontSize.md,
          fontWeight: '600',
          color: theme.colors.text,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

export const Body: React.FC<{ children: React.ReactNode; style?: TextStyle }> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: theme.fontSize.base,
          fontWeight: '400',
          color: theme.colors.text,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

export const Small: React.FC<{ children: React.ReactNode; style?: TextStyle }> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: theme.fontSize.sm,
          fontWeight: '400',
          color: theme.colors.subtext,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

// Pill
export const Pill: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}> = ({ children, style, textStyle }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.xs,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.tint + '15',
        },
        style,
      ]}
    >
      <Text
        style={[
          {
            fontSize: theme.fontSize.sm,
            fontWeight: '500',
            color: theme.colors.tint,
          },
          textStyle,
        ]}
      >
        {children}
      </Text>
    </View>
  );
};

// Buttons
const triggerHaptic = () => {
  const { settings } = useContext(UISettingsContext);
  if (settings.haptics === 'on' && Platform.OS !== 'web') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

export const PrimaryButton: React.FC<{
  children: React.ReactNode;
  onPress: () => void;
  style?: ViewStyle;
  textStyle?: TextStyle;
  disabled?: boolean;
  loading?: boolean;
}> = ({ children, onPress, style, textStyle, disabled, loading }) => {
  const theme = useTheme();
  const { settings } = useContext(UISettingsContext);
  
  const handlePress = () => {
    if (!disabled && !loading) {
      triggerHaptic();
      onPress();
    }
  };
  
  return (
    <TouchableOpacity
      style={[
        {
          backgroundColor: disabled ? theme.colors.border : theme.colors.tint,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
          borderRadius: theme.radius.pill,
          minHeight: 44,
          justifyContent: 'center',
          alignItems: 'center',
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
      onPress={handlePress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text
          style={[
            {
              fontSize: theme.fontSize.base,
              fontWeight: '600',
              color: '#FFFFFF',
            },
            textStyle,
          ]}
        >
          {children}
        </Text>
      )}
    </TouchableOpacity>
  );
};

export const SecondaryButton: React.FC<{
  children: React.ReactNode;
  onPress: () => void;
  style?: ViewStyle;
  textStyle?: TextStyle;
  disabled?: boolean;
}> = ({ children, onPress, style, textStyle, disabled }) => {
  const theme = useTheme();
  
  const handlePress = () => {
    if (!disabled) {
      triggerHaptic();
      onPress();
    }
  };
  
  return (
    <TouchableOpacity
      style={[
        {
          backgroundColor: 'transparent',
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
          borderRadius: theme.radius.pill,
          borderWidth: 1,
          borderColor: theme.colors.border,
          minHeight: 44,
          justifyContent: 'center',
          alignItems: 'center',
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <Text
        style={[
          {
            fontSize: theme.fontSize.base,
            fontWeight: '500',
            color: theme.colors.text,
          },
          textStyle,
        ]}
      >
        {children}
      </Text>
    </TouchableOpacity>
  );
};

// SettingRow
export const SettingRow: React.FC<{
  label: string;
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({ label, children, style }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingVertical: theme.spacing.md,
          minHeight: 44,
        },
        style,
      ]}
    >
      <Body style={{ flex: 1 }}>{label}</Body>
      <View>{children}</View>
    </View>
  );
};

// SectionHeader
export const SectionHeader: React.FC<{
  children: React.ReactNode;
  style?: TextStyle;
}> = ({ children, style }) => {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: theme.fontSize.sm,
          fontWeight: '600',
          color: theme.colors.subtext,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
          marginTop: theme.spacing.lg,
          marginBottom: theme.spacing.sm,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

