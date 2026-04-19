// app/SignUp.tsx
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
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import Logo from "@/components/Logo";
import SocialButton from "@/components/SocialButton";
import LegalLinks from "@/components/LegalLinks";
import { supabase } from "@/supabaseClient";
import { signInWithGoogle } from "@/auth/google";
import { signInWithApple } from "@/auth/apple";
import { Toast, useToast } from "../hooks/use-toast";

const SignUp: React.FC = () => {
  const insets = useSafeAreaInsets();
  // — state & hooks up front —
  const [name, setName]                   = useState("");
  const [email, setEmail]                 = useState("");
  const [password, setPassword]           = useState("");
  const [loading, setLoading]             = useState(false);
  const [socialLoading, setSocialLoading] = useState(false);
  const [themePrimary, setThemePrimary]   = useState<string | null>(null);

  const navigation = useNavigation<any>();
  const { ToastContainer } = useToast();

  // 1) Listen for any auth state changes (email/pass or OAuth)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('🔍 [SignUp] Auth state change event:', event);
      console.log('🔍 [SignUp] Auth state change session user:', session?.user?.email || 'No user');
      
      if (session?.user && event === 'SIGNED_IN') {
        try {
          console.log('🔍 [SignUp] User signed in, creating profile and navigating');
          console.log('🔍 [SignUp] User details:', {
            email: session.user.email,
            id: session.user.id,
            user_metadata: session.user.user_metadata
          });
          
          // Extract names from user metadata or use email as fallback
          const fullName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || '';
          const nameParts = fullName.split(' ');
          const firstName = session.user.user_metadata?.given_name || nameParts[0] || '';
          const lastName = session.user.user_metadata?.family_name || nameParts.slice(1).join(' ') || '';
          
          console.log('🔍 [SignUp] Extracted names:', { 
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
              console.log('🔍 [SignUp] Using role:', roleToUse, 'for user:', session.user.email);
              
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
                console.error('❌ [SignUp] Profile creation error:', error);
                console.log('🔍 [SignUp] Trying with minimal profile data...');
                // Fallback: try with just essential fields, preserving existing role
                return supabase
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
                console.log('✅ [SignUp] Profile created/updated successfully with names');
                return Promise.resolve();
              }
            })
            .then((fallbackResult) => {
              if (fallbackResult?.error) {
                console.error('❌ [SignUp] Fallback profile creation also failed:', fallbackResult.error);
              } else if (fallbackResult) {
                console.log('✅ [SignUp] Profile created/updated successfully (minimal)');
              }
            });
          
          // Let the central routing in index.tsx handle navigation based on user role
          console.log('✅ [SignUp] User authenticated, central routing will handle navigation...');
          
        } catch (err) {
          console.error('❌ [SignUp] Unexpected error in auth state change:', err);
          Toast.show({ type: "error", text1: "Authentication error" });
        }
      }
    });
    return () => subscription?.unsubscribe();
  }, []);

  // 2) Load store-specific primary color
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

  // Early return while theme loads
  if (themePrimary === null) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#16a34a" />
      </SafeAreaView>
    );
  }

  // Email/password sign-up
  const handleSubmit = async () => {
    if (!name || !email || !password) {
      Toast.show({ type: "error", text1: "Please fill in all fields" });
      return;
    }
    if (password.length < 6) {
      Toast.show({ type: "error", text1: "Password must be at least 6 characters" });
      return;
    }
    setLoading(true);
    try {
      console.log('🔍 [SignUp] Starting manual signup with name:', name);
      
      // Split the name into first and last name
      const nameParts = name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { 
          data: { 
            full_name: name,
            given_name: firstName,
            family_name: lastName
          } 
        },
      });
      if (error) throw error;
      
      console.log('✅ [SignUp] Manual signup successful');
      console.log('🔍 [SignUp] Signup response:', data);
      console.log('🔍 [SignUp] User:', data.user);
      console.log('🔍 [SignUp] Session:', data.session);
      
      // Check if user was created
      if (data.user) {
        console.log('✅ [SignUp] User created successfully');
        
        // Create profile immediately
        const { error: profileError } = await supabase
          .from("profiles")
          .upsert({
            id: data.user.id,
            email: data.user.email,
            first_name: firstName,
            last_name: lastName,
            role: "customer",
          });
          
        if (profileError) {
          console.error('❌ [SignUp] Profile creation error:', profileError);
        } else {
          console.log('✅ [SignUp] Profile created successfully');
        }
        
        // Check if we have a session (user is immediately signed in)
        if (data.session) {
          console.log('✅ [SignUp] User created with session, central routing will handle navigation');
          Toast.show({ type: "success", text1: "Account created successfully!" });
        } else {
          console.log('⚠️ [SignUp] User created but no session (email confirmation may be required)');
          
          // Try to sign in the user immediately after signup
          console.log('🔍 [SignUp] Attempting to sign in user immediately...');
          const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          
          if (signInError) {
            console.error('❌ [SignUp] Immediate sign in failed:', signInError);
            console.log('🔍 [SignUp] Error details:', signInError.message);
            
            // Check if it's an email confirmation error
            if (signInError.message.includes('email') || signInError.message.includes('confirm')) {
              Toast.show({ 
                type: "success", 
                text1: "Account created successfully!", 
                text2: "Please check your email to confirm your account before logging in." 
              });
            } else {
              Toast.show({ 
                type: "error", 
                text1: "Account created but login failed", 
                text2: "Please try logging in manually." 
              });
            }
            } else if (signInData.session) {
              console.log('✅ [SignUp] Immediate sign in successful, central routing will handle navigation');
              Toast.show({ type: "success", text1: "Account created successfully!" });
            } else {
            console.log('⚠️ [SignUp] Sign in returned no session');
            Toast.show({ 
              type: "success", 
              text1: "Account created successfully!", 
              text2: "Please try logging in manually." 
            });
          }
        }
      } else {
        console.error('❌ [SignUp] No user returned from signup');
        Toast.show({ type: "error", text1: "Failed to create account" });
      }
      
    } catch (err: any) {
      console.error('❌ [SignUp] Manual signup failed:', err);
      Toast.show({ type: "error", text1: err.message || "Sign-up failed" });
    } finally {
      setLoading(false);
    }
  };

  // Social OAuth sign-up (no immediate navigation here)
  const handleSocialSignUp = async (provider: "google" | "apple") => {
    setSocialLoading(true);
    try {
      if (provider === "google") {
        await signInWithGoogle();
      } else {
        await signInWithApple();
      }
      // AuthStateChange listener will fire and navigate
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
      console.log('🔍 [SignUp] Starting guest login...');
      
      // Generate a unique guest email
      const guestId = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const guestEmail = `${guestId}@guest.local`;
      const guestPassword = `guest_${Math.random().toString(36).substr(2, 12)}`;
      
      console.log('🔍 [SignUp] Guest credentials:', { guestId, guestEmail });
      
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
        console.error('❌ [SignUp] Guest signup error:', error);
        throw error;
      }
      
      console.log('✅ [SignUp] Guest user created successfully');
      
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
          console.error('❌ [SignUp] Guest profile creation error:', profileError);
        } else {
          console.log('✅ [SignUp] Guest profile created successfully');
        }
        
        // Sign in the guest user
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: guestEmail,
          password: guestPassword,
        });
        
        if (signInError) {
          console.error('❌ [SignUp] Guest sign in error:', signInError);
          throw signInError;
        }
        
        console.log('✅ [SignUp] Guest user signed in successfully');
        Toast.show({ type: "success", text1: "Welcome! You're browsing as a guest." });
        
        // Navigate to SelectLocation
        navigation.navigate("SelectLocation");
      }
      
    } catch (err: any) {
      console.error('❌ [SignUp] Guest login failed:', err);
      Toast.show({ type: "error", text1: err.message || "Guest login failed" });
    } finally {
      setLoading(false);
    }
  };

  // Calculate top padding for close button: ensure it's not cut off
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
        onPress={() => navigation.navigate("SelectStore")}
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
              onPress={() => handleSocialSignUp("google")}
              loading={socialLoading}
              style={[styles.fixedWidth, { display: 'none' }]}
            />
            <SocialButton
              provider="apple"
              onPress={() => handleSocialSignUp("apple")}
              loading={socialLoading}
              style={[styles.fixedWidth, { marginTop: 12, display: 'none' }]}
            />
          </View>

          {/* Sign-up Form */}
          <View style={styles.form}>
            <View style={[styles.inputGroup, styles.fixedWidth]}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your name"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                returnKeyType="next"
              />
            </View>
            <View style={[styles.inputGroup, styles.fixedWidth]}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>
            <View style={[styles.inputGroup, styles.fixedWidth]}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Create a password"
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
                styles.fixedWidth,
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
                <Text style={styles.submitButtonText}>Sign Up</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Legal Notice for Sign Up */}
          <View style={styles.legalNotice}>
            <Text style={styles.legalNoticeText}>
              By signing up, you agree to our Terms of Service and Privacy Policy
            </Text>
          </View>

          {/* Guest Login Button */}
          <TouchableOpacity
            style={[
              styles.guestButton,
              styles.fixedWidth,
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
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate("Login")}>
              <Text style={[styles.linkText, { color: themePrimary }]}>Sign In</Text>
            </TouchableOpacity>
          </View>

          {/* Pagination Dots */}
          <View style={styles.pagination}>
            <View style={styles.inactiveDot} />
            <View style={[styles.activeDot, { backgroundColor: themePrimary }]} />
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
  fixedWidth: { width: 240, alignSelf: "center" },
  submitButtonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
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
  legalNotice: {
    marginTop: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  legalNoticeText: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 16,
  },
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

export default SignUp;
