import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.survivejoy.app',
  appName: 'SurviveJoy',
  webDir: 'dist',
  android: { allowMixedContent: true },
  server: { androidScheme: 'https', cleartext: true },
};

export default config;
