// Enhanced crash detection and logging
import { Alert } from 'react-native';

// Global error handler
const originalConsoleError = console.error;
const originalConsoleLog = console.log;

// Override console methods to ensure they work
console.log = (...args: any[]) => {
  originalConsoleLog('[GROCERYGO]', new Date().toISOString(), ...args);
};

console.error = (...args: any[]) => {
  originalConsoleError('[GROCERYGO ERROR]', new Date().toISOString(), ...args);
};

// Global error handler
const originalHandler = ErrorUtils.getGlobalHandler();

ErrorUtils.setGlobalHandler((error: Error, isFatal: boolean) => {
  console.error('=== GLOBAL ERROR HANDLER ===');
  console.error('Error:', error.message);
  console.error('Stack:', error.stack);
  console.error('Is Fatal:', isFatal);
  console.error('Timestamp:', new Date().toISOString());
  
  // Show alert for debugging
  Alert.alert(
    'App Crashed',
    `Error: ${error.message}\n\nCheck console logs for details.`,
    [{ text: 'OK' }]
  );
  
  // Call original handler
  if (originalHandler) {
    originalHandler(error, isFatal);
  }
});

// Unhandled promise rejection handler
const originalUnhandledRejection = global.onunhandledrejection;

global.onunhandledrejection = (event: any) => {
  console.error('=== UNHANDLED PROMISE REJECTION ===');
  console.error('Reason:', event.reason);
  console.error('Promise:', event.promise);
  console.error('Timestamp:', new Date().toISOString());
  
  if (originalUnhandledRejection) {
    originalUnhandledRejection(event);
  }
};

export const crashLogger = {
  log: (message: string, ...args: any[]) => {
    console.log(`[CRASH-LOG] ${message}`, ...args);
  },
  
  error: (message: string, ...args: any[]) => {
    console.error(`[CRASH-ERROR] ${message}`, ...args);
  },
  
  test: () => {
    console.log('=== CRASH LOGGER TEST ===');
    console.log('Timestamp:', new Date().toISOString());
    console.log('Environment:', __DEV__ ? 'Development' : 'Production');
  }
};
