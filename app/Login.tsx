// app/Login.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import Logo from "@/components/Logo";
import SocialButton from "@/components/SocialButton";
import LegalLinks from "@/components/LegalLinks";
import { supabase } from "@/supabaseClient";
import { signInWithGoogle } from "@/auth/google";
import { signInWithApple } from "@/auth/apple";
import { Toast, useToast } from "../hooks/use-toast";
import { logger } from "../utils/logger";

const Login: React.FC = () => {
  // —— state & hooks up front ——
  const [email, setEmail]                 = useState("");
  const [password, setPassword]           = useState("");
  const [loading, setLoading]             = useState(false);
  const [socialLoading, setSocialLoading] = useState(false);
  const [themePrimary, setThemePrimary]   = useState<string | null>(null);

  const insets = useSafeAreaInsets();
  const { ToastContainer } = useToast();

  // Load store-specific primary color
  useEffect(() => {
    (async () => {
      const storeId = await AsyncStorage.getItem("selected_store_id");
      if (!storeId) {
        setThemePrimary("#16a34a");
        return;
      }
      const { data, error } = await supabase
        .from("store_settings")
        .select("theme_store")
        .eq("store_id", storeId)
        .single();
      if (error) {
        console.error("Error loading theme:", error);
        setThemePrimary("#16a34a");
      } else {
        setThemePrimary(data?.theme_store?.primary ?? "#16a34a");
      }
    })();
  }, []);

  // Listen for Supabase auth changes (email/pass or OAuth)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('🔍 [Login] Auth state change event:', event);
      console.log('🔍 [Login] Auth state change timestamp:', new Date().toISOString());
      console.log('🔍 [Login] Auth state change session user:', session?.user?.email || 'No user');
      console.log('🔍 [Login] Auth state change session details:', JSON.stringify(session, null, 2));
      
      if (session?.user) {
        try {
          console.log('🔍 [Login] User authenticated, creating profile and navigating');
          console.log('🔍 [Login] User details:', {
            email: session.user.email,
            id: session.user.id,
            user_metadata: session.user.user_metadata
          });
          
          // Extract names from Google metadata
          const fullName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || '';
          const nameParts = fullName.split(' ');
          const firstName = session.user.user_metadata?.given_name || nameParts[0] || '';
          const lastName = session.user.user_metadata?.family_name || nameParts.slice(1).join(' ') || '';
          
          console.log('🔍 [Login] Extracted names:', { 
            fullName, 
            firstName, 
            lastName 
          });
          
          // Create profile without waiting (fire and forget)
          // First check if profile already exists to avoid overwriting existing roles
          supabase
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .single()
            .then(({ data: existingProfile }) => {
              const roleToUse = existingProfile?.role || "customer"; // Use existing role or default to customer
              console.log('🔍 [Login] Using role:', roleToUse, 'for user:', session.user.email);
              
              return supabase
                .from("profiles")
                .upsert({
                  id: session.user.id,
                  email: session.user.email,
                  first_name: firstName,
                  last_name: lastName,
                  role: roleToUse, // Use existing role or default to customer
                });
            })
            .then(({ error }) => {
              if (error) {
                console.error('❌ [Login] Profile creation error:', error);
                console.log('🔍 [Login] Trying with minimal profile data...');
                // Fallback: try with just essential fields, preserving existing role
                supabase
                  .from("profiles")
                  .select("role")
                  .eq("id", session.user.id)
                  .single()
                  .then(({ data: existingProfile }) => {
                    const roleToUse = existingProfile?.role || "customer";
                    return supabase
                      .from("profiles")
                      .upsert({
                        id: session.user.id,
                        email: session.user.email,
                        role: roleToUse,
                      });
                  });
              } else {
                console.log('✅ [Login] Profile created/updated successfully with names');
              }
            })
          
          // Let the main app handle navigation via auth state change
          console.log('✅ [Login] User authenticated, main app will handle navigation');
          setSocialLoading(false);
          console.log('🔍 [Login] Set social loading to false');
          
        } catch (err) {
          console.error('❌ [Login] Unexpected error in auth state change:', err);
          Toast.show({ type: "error", text1: "Authentication error" });
          setSocialLoading(false);
        }
      } else {
        console.log('🔍 [Login] No session in auth state change');
        setSocialLoading(false);
      }
    });
    return () => subscription?.unsubscribe();
  }, []);

  // Early return while loading theme
  if (themePrimary === null) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#16a34a" />
      </SafeAreaView>
    );
  }

  // Email/password sign-in
  const handleSubmit = async () => {
    if (!email || !password) {
      Toast.show({ type: "error", text1: "Please fill in all fields" });
      return;
    }
    setLoading(true);
    try {
      console.log('🔍 [Login] Attempting to sign in with email:', email);
      
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      
      if (error) {
        console.error('❌ [Login] Sign in error:', error);
        console.error('❌ [Login] Error message:', error.message);
        
        // Check for specific error types
        if (error.message.includes('email') || error.message.includes('confirm')) {
          Toast.show({ 
            type: "error", 
            text1: "Email not confirmed", 
            text2: "Please check your email and confirm your account." 
          });
        } else if (error.message.includes('password') || error.message.includes('invalid')) {
          Toast.show({ 
            type: "error", 
            text1: "Invalid credentials", 
            text2: "Please check your email and password." 
          });
        } else {
          Toast.show({ type: "error", text1: error.message || "Failed to log in" });
        }
        return;
      }
      
      console.log('✅ [Login] Sign in successful');
      console.log('🔍 [Login] User:', data.user?.email);
      console.log('🔍 [Login] Session:', data.session ? 'Available' : 'Not available');
      
      // Let the central routing in index.tsx handle navigation based on user role
      console.log('🔍 [Login] Login successful, central routing will handle navigation...');
      
      // Add a fallback navigation in case auth state change doesn't fire
      setTimeout(async () => {
        console.log('🔍 [Login] Fallback navigation check...');
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          console.log('🔍 [Login] Session confirmed, checking role...');
          try {
            const { data: profile } = await supabase
              .from("profiles")
              .select("role")
              .eq("id", session.user.id)
              .single();
            
            const role = profile?.role || "customer";
            console.log('🔍 [Login] Fallback role check:', role);
            
            if (role === "employee") {
              console.log('🔍 [Login] Fallback: Employee detected, navigating to EmployeeDashboard');
              router.replace("/EmployeeDashboard");
            } else {
              console.log('🔍 [Login] Fallback: Customer detected, navigating to SelectLocation');
              router.replace("/SelectLocation");
            }
          } catch (error) {
            console.log('🔍 [Login] Fallback: Error fetching role, defaulting to SelectLocation');
            router.replace("/SelectLocation");
          }
        }
      }, 2000);
      
    } catch (err: any) {
      console.error('❌ [Login] Unexpected error:', err);
      Toast.show({ type: "error", text1: err.message || "Failed to log in" });
    } finally {
      setLoading(false);
    }
  };

  // Google OAuth
  const handleGoogleLogin = async () => {
    console.log('🚀 [Login] === GOOGLE LOGIN BUTTON PRESSED ===');
    console.log('🔍 [Login] Current loading state:', socialLoading);
    console.log('🔍 [Login] Timestamp:', new Date().toISOString());
    
    // Add a small delay to ensure UI is ready
    await new Promise(resolve => setTimeout(resolve, 100));
    
    setSocialLoading(true);
    console.log('🔍 [Login] Set loading to true');
    
    try {
      console.log('🔍 [Login] Starting Google sign-in...');
      console.log('🔍 [Login] About to call signInWithGoogle...');
      
      await signInWithGoogle();
      
      console.log('✅ [Login] Google sign-in completed successfully');
      console.log('🔍 [Login] Google sign-in completed, waiting for auth state change...');
      
      // Force check the session after a short delay
      setTimeout(async () => {
        console.log('🔍 [Login] Force session check timeout reached');
        try {
          const { data: { session } } = await supabase.auth.getSession();
          console.log('🔍 [Login] Force session check result:', session?.user?.email || 'No session');
          console.log('🔍 [Login] Session details:', JSON.stringify(session, null, 2));
          
          if (!session) {
            console.warn('⚠️ [Login] No session found after timeout, resetting loading');
            setSocialLoading(false);
          }
        } catch (sessionError) {
          console.error('❌ [Login] Error checking session:', sessionError);
          setSocialLoading(false);
        }
      }, 3000);
      
    } catch (err: any) {
      console.error('❌ [Login] === GOOGLE SIGN-IN CRASHED ===');
      console.error('❌ [Login] Error type:', typeof err);
      console.error('❌ [Login] Error message:', err?.message || 'No message');
      console.error('❌ [Login] Error stack:', err?.stack || 'No stack');
      console.error('❌ [Login] Full error object:', JSON.stringify(err, null, 2));
      console.error('❌ [Login] Error occurred at:', new Date().toISOString());
      
      Toast.show({ 
        type: "error", 
        text1: "Google login failed", 
        text2: err?.message || "Unknown error occurred" 
      });
      setSocialLoading(false);
      console.log('🔍 [Login] Set loading to false due to error');
    }
    // Note: Don't reset loading on success - let the navigation handle it
  };

  // Apple OAuth
  const handleAppleLogin = async () => {
    setSocialLoading(true);
    try {
      await signInWithApple();
      // onAuthStateChange will navigate once the flow completes
    } catch (err: any) {
      Toast.show({ type: "error", text1: err.message });
    } finally {
      setSocialLoading(false);
    }
  };

  // Guest Login
  const handleGuestLogin = async () => {
    setLoading(true);
    try {
      console.log('🔍 [Login] Starting guest login...');
      
      // Generate a unique guest email
      const guestId = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const guestEmail = `${guestId}@guest.local`;
      const guestPassword = `guest_${Math.random().toString(36).substr(2, 12)}`;
      
      console.log('🔍 [Login] Guest credentials:', { guestId, guestEmail });
      
      // Create guest user account
      const { data, error } = await supabase.auth.signUp({
        email: guestEmail,
        password: guestPassword,
        options: {
          data: {
            full_name: 'Guest User',
            given_name: 'Guest',
            family_name: 'User',
            is_guest: true,
            guest_id: guestId
          }
        }
      });
      
      if (error) {
        console.error('❌ [Login] Guest signup error:', error);
        throw error;
      }
      
      console.log('✅ [Login] Guest user created successfully');
      
      // Create guest profile
      if (data.user) {
        const { error: profileError } = await supabase
          .from("profiles")
          .upsert({
            id: data.user.id,
            email: guestEmail,
            first_name: 'Guest',
            last_name: 'User',
            role: "guest",
            is_guest: true,
            guest_id: guestId
          });
          
        if (profileError) {
          console.error('❌ [Login] Guest profile creation error:', profileError);
        } else {
          console.log('✅ [Login] Guest profile created successfully');
        }
        
        // Sign in the guest user
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: guestEmail,
          password: guestPassword,
        });
        
        if (signInError) {
          console.error('❌ [Login] Guest sign in error:', signInError);
          throw signInError;
        }
        
        console.log('✅ [Login] Guest user signed in successfully');
        Toast.show({ type: "success", text1: "Welcome! You're browsing as a guest." });
        
        // Navigate to SelectLocation
        router.push("/SelectLocation");
      }
      
    } catch (err: any) {
      console.error('❌ [Login] Guest login failed:', err);
      Toast.show({ type: "error", text1: err.message || "Guest login failed" });
    } finally {
      setLoading(false);
    }
  };

  // Calculate top padding for close button: ensure it's not cut off
  // iOS: Use status bar height + small padding, Android: Use status bar height or minimal padding
  const closeButtonTop = Platform.OS === 'ios' 
    ? Math.max(insets.top, 8) 
    : Math.max(insets.top, 8);
  
  // Calculate top padding for content: reduce excessive spacing
  const contentTopPadding = Platform.OS === 'ios' 
    ? Math.max(insets.top - 20, 0) 
    : Math.max(insets.top, 0);
  
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Close button */}
      <TouchableOpacity
        style={[styles.closeButton, { top: closeButtonTop }]}
        onPress={() => router.push("/SelectStore")}
      >
        <Ionicons name="close" size={24} color="#000" />
      </TouchableOpacity>

      <KeyboardAvoidingView 
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView 
          contentContainerStyle={[styles.scrollContainer, { paddingTop: contentTopPadding }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.innerContainer}>
          <Logo />

          {/* Social Buttons */}
          <View style={styles.socialButtons}>
            <SocialButton
              provider="google"
              onPress={handleGoogleLogin}
              loading={socialLoading}
              style={[styles.fullWidth, { display: 'none' }]}
            />
            <SocialButton
              provider="apple"
              onPress={handleAppleLogin}
              loading={socialLoading}
              style={[styles.fullWidth, { display: 'none' }]}
            />
          </View>

          {/* Email/Password Form */}
          <View style={styles.form}>
            <View style={[styles.inputGroup, styles.fullWidth]}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            <View style={[styles.inputGroup, styles.fullWidth]}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
              />
            </View>
            <TouchableOpacity
              style={[
                styles.submitButton,
                styles.fullWidth,
                { backgroundColor: themePrimary },
                loading && { opacity: 0.6 },
              ]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.signInText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Guest Login Button */}
          <TouchableOpacity
            style={[
              styles.guestButton,
              styles.fullWidth,
              { borderColor: themePrimary },
              loading && { opacity: 0.6 },
            ]}
            onPress={handleGuestLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={themePrimary} />
            ) : (
              <Text style={[styles.guestButtonText, { color: themePrimary }]}>
                Continue as Guest
              </Text>
            )}
          </TouchableOpacity>

          {/* Footer */}
          <View style={styles.footerTextContainer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => router.push("/SignUp")}>
              <Text style={[styles.linkText, { color: themePrimary }]}>
                Sign Up
              </Text>
            </TouchableOpacity>
          </View>

          {/* Pagination Dots */}
          <View style={styles.pagination}>
            <View style={[styles.activeDot, { backgroundColor: themePrimary }]} />
            <View style={styles.inactiveDot} />
          </View>

          {/* Legal Links */}
          <LegalLinks 
            style={styles.legalLinks}
            linkStyle={{ color: themePrimary }}
          />
        </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ToastContainer />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  closeButton: { position: "absolute", left: 16, zIndex: 10, padding: 8 },
  keyboardAvoidingView: { flex: 1 },
  scrollContainer: { flexGrow: 1, justifyContent: "center", paddingBottom: 80 },
  innerContainer: { alignItems: "center" },
  fullWidth: { width: 240, alignSelf: "center" },
  signInText: { color: "#fff", fontWeight: "bold" },
  socialButtons: { alignItems: "center", marginTop: 32, marginBottom: 12 },
  separatorContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 16,
  },
  separator: { flex: 1, height: 1.25, backgroundColor: "#e5e5e5" },
  separatorText: { marginHorizontal: 8, fontSize: 14, color: "#6b7280" },
  form: { alignItems: "center" },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: "500", color: "#374151", marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 8,
    padding: 12,
    backgroundColor: "#f9f9f9",
    color: "#000",
    fontSize: 16,
    minHeight: 48,
  },
  submitButton: { paddingVertical: 12, borderRadius: 8, alignItems: "center", marginTop: 4 },
  guestButton: { 
    paddingVertical: 12, 
    borderRadius: 8, 
    alignItems: "center", 
    marginTop: 16,
    borderWidth: 2,
    backgroundColor: "transparent"
  },
  guestButtonText: { fontWeight: "bold", fontSize: 16 },
  footerTextContainer: { flexDirection: "row", justifyContent: "center", marginTop: 24 },
  footerText: { fontSize: 14, color: "#6b7280" },
  linkText: { fontWeight: "bold" },
  pagination: { flexDirection: "row", justifyContent: "center", marginTop: 32 },
  activeDot: { width: 8, height: 8, borderRadius: 4, marginHorizontal: 4 },
  inactiveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#e5e5e5", marginHorizontal: 4 },
  legalLinks: { marginTop: 24, marginBottom: 16 },
});

export default Login;
