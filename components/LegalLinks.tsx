// components/LegalLinks.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';

interface LegalLinksProps {
  style?: any;
  textStyle?: any;
  linkStyle?: any;
}

const LegalLinks: React.FC<LegalLinksProps> = ({ 
  style, 
  textStyle, 
  linkStyle 
}) => {
  const handleTermsPress = async () => {
    try {
      const url = 'https://grocerygo.app/terms-of-service';
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        console.error('Cannot open Terms of Service URL');
      }
    } catch (error) {
      console.error('Error opening Terms of Service:', error);
    }
  };

  const handlePrivacyPress = async () => {
    try {
      const url = 'https://grocerygo.app/privacy-policy';
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        console.error('Cannot open Privacy Policy URL');
      }
    } catch (error) {
      console.error('Error opening Privacy Policy:', error);
    }
  };

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.text, textStyle]}>
        By continuing, you agree to our{' '}
      </Text>
      <TouchableOpacity onPress={handleTermsPress}>
        <Text style={[styles.link, linkStyle]}>Terms of Service</Text>
      </TouchableOpacity>
      <Text style={[styles.text, textStyle]}> and </Text>
      <TouchableOpacity onPress={handlePrivacyPress}>
        <Text style={[styles.link, linkStyle]}>Privacy Policy</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  link: {
    fontSize: 12,
    color: '#2563eb',
    textDecorationLine: 'underline',
    fontWeight: '500',
  },
});

export default LegalLinks;
