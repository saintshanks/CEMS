import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cems.app',
  appName: 'CEMS',
  webDir: 'dist',
  backgroundColor: '#061b26',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'always',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_cems',
      iconColor: '#C5A059',
    },
  },
};

export default config;
