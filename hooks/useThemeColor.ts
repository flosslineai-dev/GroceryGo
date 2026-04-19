/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof Colors.light & keyof typeof Colors.dark
) {
  try {
    const theme = useColorScheme() ?? 'light';
    
    // Validate theme is valid
    if (!theme || typeof theme !== 'string') {
      console.warn('[useThemeColor] Invalid theme:', theme);
      return Colors.light[colorName] || '#FFFFFF';
    }
    
    // Validate colorName is valid
    if (!colorName || typeof colorName !== 'string') {
      console.warn('[useThemeColor] Invalid colorName:', colorName);
      return '#FFFFFF';
    }
    
    // Validate Colors object structure
    if (!Colors || !Colors[theme]) {
      console.warn('[useThemeColor] Invalid Colors structure for theme:', theme);
      return '#FFFFFF';
    }
    
    const colorFromProps = props?.[theme];
    
    if (colorFromProps) {
      return colorFromProps;
    } else {
      const themeColor = Colors[theme][colorName];
      return themeColor || '#FFFFFF';
    }
  } catch (error) {
    console.error('[useThemeColor] Error:', error);
    return '#FFFFFF'; // Fallback color
  }
}
