import type { CapacitorConfig } from '@capacitor/cli';

// The app loads the live game, so every web update reaches the app without reinstalling.
// Saves live in the app's own storage, separate from Chrome.
const config: CapacitorConfig = {
  appId: 'com.survivejoy.app',
  appName: 'SurviveJoy',
  webDir: 'dist',
  backgroundColor: '#5b2bd1',
  server: { url: 'https://loppemgottem2.github.io/Official-SurviveJoy/', androidScheme: 'https' },
};

export default config;
