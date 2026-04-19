import { View, type ViewProps } from 'react-native';

import { useThemeColor } from '@/hooks/useThemeColor';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
};

export function ThemedView({ style, lightColor, darkColor, ...otherProps }: ThemedViewProps) {
  try {
    const backgroundColor = useThemeColor({ light: lightColor, dark: darkColor }, 'background');
    
    // Ensure style is valid
    const validStyle = Array.isArray(style) 
      ? style.filter(Boolean) 
      : style || {};
    
    return <View style={[{ backgroundColor }, validStyle]} {...otherProps} />;
  } catch (error) {
    console.error('[ThemedView] Error:', error);
    // Fallback to basic View
    return <View style={[{ backgroundColor: '#FFFFFF' }, style]} {...otherProps} />;
  }
}
