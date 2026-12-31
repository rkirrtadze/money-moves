import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DiaryScreen } from './src/ui/DiaryScreen';
import { ErrorScreen } from './src/ui/ErrorScreen';
import { font } from './src/ui/theme';

export default function App() {
  const [loaded, error] = useFonts({
    [font.regular]: require('./assets/fonts/AFChunky-Regular.ttf'),
    [font.medium]: require('./assets/fonts/AFChunky-Medium.ttf'),
    [font.semibold]: require('./assets/fonts/AFChunky-SemiBold.ttf'),
    [font.bold]: require('./assets/fonts/AFChunky-Bold.ttf'),
  });
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <ErrorScreen>
        <DiaryScreen />
      </ErrorScreen>
    </SafeAreaProvider>
  );
}
