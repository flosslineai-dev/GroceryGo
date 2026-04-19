import { Redirect, router } from 'expo-router';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/supabaseClient';
import { ActivityIndicator, View } from 'react-native';
import Toast from 'react-native-toast-message';

export default function Index() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const hasNavigated = useRef(false);
  const navigationTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;
    let subscription: { unsubscribe: () => void } | null = null;

    const handleNavigation = (role: string | null) => {
      // Prevent multiple navigations
      if (hasNavigated.current) {
        console.log('🔍 [Index] Navigation already occurred, skipping...');
        return;
      }

      hasNavigated.current = true;

      // Clear any pending timeout
      if (navigationTimeout.current) {
        clearTimeout(navigationTimeout.current);
        navigationTimeout.current = null;
      }

      if (role === "employee") {
        console.log('🔍 [Index] Navigating to EmployeeDashboard');
        router.replace("/EmployeeDashboard");
      } else if (role !== null) {
        console.log('🔍 [Index] Navigating to SelectLocation');
        router.replace("/SelectLocation");
      } else {
        console.log('🔍 [Index] Navigating to SelectStore');
        router.replace("/SelectStore");
      }
    };

    const fetchUserRole = async (userId: string): Promise<string> => {
      try {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();

        if (!error && profile?.role) {
          return profile.role;
        }
        return "customer";
      } catch (error) {
        console.error('❌ [Index] Error fetching role:', error);
        return "customer";
      }
    };

    // Retry mechanism for iOS session restoration
    const checkAuthWithRetry = async (retries = 3, delay = 500) => {
      for (let i = 0; i < retries; i++) {
        try {
          const { data: { session }, error } = await supabase.auth.getSession();
          
          if (error) {
            console.error(`❌ [Index] Session check error (attempt ${i + 1}):`, error);
            if (i === retries - 1) {
              if (mounted) {
                setIsAuthenticated(false);
                setUserRole(null);
                setIsInitializing(false);
                handleNavigation(null);
              }
              return;
            }
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }

          if (session?.user) {
            console.log(`✅ [Index] Session found (attempt ${i + 1}):`, session.user.email);
            if (mounted) {
              setIsAuthenticated(true);
              const role = await fetchUserRole(session.user.id);
              setUserRole(role);
              setIsInitializing(false);
              handleNavigation(role);
            }
            return;
          } else {
            console.log(`⚠️ [Index] No session found (attempt ${i + 1})`);
            if (i === retries - 1) {
              if (mounted) {
                setIsAuthenticated(false);
                setUserRole(null);
                setIsInitializing(false);
                handleNavigation(null);
              }
              return;
            }
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        } catch (error) {
          console.error(`❌ [Index] Error in checkAuthWithRetry (attempt ${i + 1}):`, error);
          if (i === retries - 1) {
            if (mounted) {
              setIsAuthenticated(false);
              setUserRole(null);
              setIsInitializing(false);
              handleNavigation(null);
            }
          } else {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }
    };

    // Initial auth check with retry for iOS
    checkAuthWithRetry();

    // Listen for auth state changes (this handles INITIAL_SESSION event)
    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔍 [Index] Auth state change event:', event);
        console.log('🔍 [Index] Session exists:', !!session);

        if (!mounted) return;

        // Handle INITIAL_SESSION event (fires when session is restored from storage)
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          if (session?.user) {
            console.log('🔍 [Index] Session restored/active:', session.user.email);
            setIsAuthenticated(true);
            
            const role = await fetchUserRole(session.user.id);
            setUserRole(role);
            setIsInitializing(false);
            
            // Only navigate if we haven't navigated yet
            if (!hasNavigated.current) {
              handleNavigation(role);
            }
          } else {
            console.log('🔍 [Index] No session in auth state change');
            setIsAuthenticated(false);
            setUserRole(null);
            setIsInitializing(false);
            
            if (!hasNavigated.current) {
              handleNavigation(null);
            }
          }
        } else if (event === 'SIGNED_OUT') {
          console.log('🔍 [Index] User signed out');
          setIsAuthenticated(false);
          setUserRole(null);
          hasNavigated.current = false;
          handleNavigation(null);
        }
      }
    );

    subscription = authSubscription;

    // Fallback timeout - if nothing happens after 5 seconds, navigate to SelectStore
    navigationTimeout.current = setTimeout(() => {
      if (mounted && !hasNavigated.current) {
        console.warn('⚠️ [Index] Navigation timeout - defaulting to SelectStore');
        setIsInitializing(false);
        setIsAuthenticated(false);
        setUserRole(null);
        handleNavigation(null);
      }
    }, 5000);

    return () => {
      mounted = false;
      if (subscription) {
        subscription.unsubscribe();
      }
      if (navigationTimeout.current) {
        clearTimeout(navigationTimeout.current);
      }
    };
  }, []);

  // Show loading screen while initializing
  if (isInitializing || isAuthenticated === null) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: '#fff',
        }}
      >
        <ActivityIndicator size="large" color="#16a34a" />
      </View>
    );
  }

  // Fallback redirect (should rarely be reached due to handleNavigation)
  if (isAuthenticated) {
    if (userRole === "employee") {
      return <Redirect href="/EmployeeDashboard" />;
    } else {
      return <Redirect href="/SelectLocation" />;
    }
  } else {
    return <Redirect href="/SelectStore" />;
  }
}
