// app/_layout.tsx
import '../utils/crashLogger'; // Import crash logger FIRST
import 'react-native-reanimated';
import 'react-native-url-polyfill/auto';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { supabase } from '@/supabaseClient';
import { useColorScheme } from '@/hooks/useColorScheme';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// ← make sure this path matches exactly your file
import ToastContainer from '../components/ui/ToastContainer';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({ SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf') });
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  useEffect(() => {
    // Retry mechanism for iOS session restoration
    const checkSessionWithRetry = async (retries = 3, delay = 500) => {
      for (let i = 0; i < retries; i++) {
        try {
          const { error } = await supabase.auth.getSession();
          if (!error) {
            setAuthChecked(true);
            return;
          }
          if (i < retries - 1) {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        } catch (err) {
          console.error(`❌ [_Layout] Session check error (attempt ${i + 1}):`, err);
          if (i < retries - 1) {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }
      // If all retries fail, still set authChecked to true to prevent infinite loading
      setAuthChecked(true);
    };

    checkSessionWithRetry();
  }, []);

  if (!loaded || !authChecked) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        {/* 1) Mount it before your navigator so it's ready immediately */}
        <ToastContainer />

        {/* 2) Your app's screens */}
        <Stack />

        <StatusBar style="auto" />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
