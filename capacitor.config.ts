import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.funpixelnest.circuitforge.skillz.ios',
  appName: 'Circuit Forge',
  webDir: 'www',
  backgroundColor: '#070a14',
  ios: {
    backgroundColor: '#070a14',
    // the game draws its own safe-area padding (env(safe-area-inset-*)), so the web view fills the screen
    contentInset: 'never',
    scrollEnabled: false,
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
  },
  plugins: {
    // full screen: hides the status bar and auto-hides the home bar (Capacitor's built-in SystemBars plugin)
    SystemBars: { hidden: true },
  },
};

export default config;
