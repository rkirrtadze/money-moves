import { useFonts } from 'expo-font';
import { Appearance, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DiaryScreen } from './src/ui/DiaryScreen';
import { ErrorScreen } from './src/ui/ErrorScreen';
import { C, font } from './src/ui/theme';

// აპი ყოველთვის მუქია: სისტემის ფანჯრები, კლავიატურა და სქროლის ზოლიც მას მიჰყვება
if (Platform.OS !== 'web') Appearance.setColorScheme('dark');

export default function App() {
  const [loaded, error] = useFonts({
    [font.regular]: require('./assets/fonts/AFChunky-Regular.ttf'),
    [font.medium]: require('./assets/fonts/AFChunky-Medium.ttf'),
    [font.semibold]: require('./assets/fonts/AFChunky-SemiBold.ttf'),
    [font.bold]: require('./assets/fonts/AFChunky-Bold.ttf'),
    [font.black]: require('./assets/fonts/AFChunky-Black.ttf'),
  });
  // თეთრად რომ არ გაიელვოს
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <ErrorScreen>
        <DiaryScreen />
      </ErrorScreen>
    </SafeAreaProvider>
  );
}
