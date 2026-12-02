import React, { useState } from 'react';
import { Pressable, ViewStyle } from 'react-native';
import { Copy, useTheme } from './ui';

export interface ReminderAccessibilityActionProps {
  label: string;
  displayLabel: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}

export function ReminderAccessibilityAction({
  label,
  displayLabel,
  onPress,
  disabled = false,
  primary = false,
}: ReminderAccessibilityActionProps) {
  const { colors, dark } = useTheme();
  const [focused,setFocused]=useState(false);

  const handlePress = () => {
    if (!disabled) {
      onPress();
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={disabled?undefined:handlePress}
      onAccessibilityTap={disabled?undefined:handlePress}
      onFocus={()=>{if(!disabled)setFocused(true);}}
      onBlur={()=>setFocused(false)}
      style={({ pressed }): ViewStyle => ({
        minHeight: 48,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        borderWidth: disabled ? 1.5 : focused ? 2 : primary ? 1 : 1,
        borderStyle: disabled ? 'dashed' : 'solid',
        borderColor: disabled ? colors.line : focused ? colors.ink : primary ? 'transparent' : colors.separator,
        backgroundColor: disabled
          ? colors.paper
          : primary
          ? dark
            ? colors.focus
            : colors.primary
          : pressed
          ? colors.accent
          : colors.paper,
        opacity: !disabled && pressed ? 0.82 : 1,
      })}
    >
      <Copy
          kind="body"
          style={{
            fontWeight: primary ? '600' : '400',
            color: disabled
              ? colors.muted
              : primary
              ? dark
                ? colors.paper
                : colors.onPrimary
              : colors.ink,
            textAlign: 'center',
          }}
        >
          {displayLabel}
      </Copy>
    </Pressable>
  );
}
