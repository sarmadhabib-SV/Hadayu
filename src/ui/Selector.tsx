import React from 'react';
import { TouchableOpacity, View, Text } from 'react-native';
import { useTheme } from './useTheme';

interface SelectorProps<T extends string> {
  value: T;
  options: T[];
  onSelect: (value: T) => void;
  displayMap?: Record<T, string>;
}

export const Selector = <T extends string>({ value, options, onSelect, displayMap }: SelectorProps<T>) => {
  const theme = useTheme();

  const getDisplayText = (option: T): string => {
    return displayMap?.[option] || option;
  };

  return (
    <View>
      {options.map((option, index) => (
        <TouchableOpacity
          key={option}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: theme.spacing.md,
            ...(index < options.length - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }),
          }}
          onPress={() => onSelect(option)}
          activeOpacity={0.7}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              borderWidth: 2,
              borderColor: theme.colors.tint,
              marginRight: theme.spacing.md,
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            {value === option && (
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: theme.colors.tint,
                }}
              />
            )}
          </View>
          <Text style={{
            fontSize: theme.fontSize.base,
            fontWeight: '400',
            color: theme.colors.text,
          }}>
            {getDisplayText(option)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

