const isDemoOnly = process.env.EXPO_PUBLIC_DEMO_ONLY === 'true';

module.exports = {
  expo: {
    name: isDemoOnly ? 'Íris Demo' : 'Íris',
    slug: 'iris',
    version: '0.1.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: isDemoOnly ? 'iris-demo' : 'iris',
    userInterfaceStyle: 'dark',
    newArchEnabled: true,
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#0B0D12',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: isDemoOnly ? 'com.olimpo.iris.demo' : 'com.olimpo.iris',
    },
    android: {
      package: isDemoOnly ? 'com.olimpo.iris.demo' : 'com.olimpo.iris',
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#0B0D12',
      },
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-notifications',
      '@react-native-community/datetimepicker',
    ],
  },
};
