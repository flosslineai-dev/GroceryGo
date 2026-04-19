// Production-safe logging utility
const isDevelopment = __DEV__;

export const logger = {
  log: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.log(message, ...args);
    } else {
      // In production, still log but with a prefix
      console.log(`[PROD] ${message}`, ...args);
    }
  },
  
  error: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.error(message, ...args);
    } else {
      // Always show errors in production
      console.error(`[PROD ERROR] ${message}`, ...args);
    }
  },
  
  warn: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.warn(message, ...args);
    } else {
      console.warn(`[PROD WARN] ${message}`, ...args);
    }
  },
  
  info: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.info(message, ...args);
    } else {
      console.info(`[PROD INFO] ${message}`, ...args);
    }
  }
};

// Override console methods to ensure they work in production
if (!isDevelopment) {
  const originalConsole = { ...console };
  
  // Ensure console methods are available
  global.console = {
    ...originalConsole,
    log: (...args: any[]) => originalConsole.log('[PROD]', ...args),
    error: (...args: any[]) => originalConsole.error('[PROD ERROR]', ...args),
    warn: (...args: any[]) => originalConsole.warn('[PROD WARN]', ...args),
    info: (...args: any[]) => originalConsole.info('[PROD INFO]', ...args),
  };
}
