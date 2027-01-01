import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { Appearance, AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DiaryScreen } from './src/ui/DiaryScreen';
import { ErrorScreen } from './src/ui/ErrorScreen';
import { C, font, paint } from './src/ui/theme';

paint(Appearance.getColorScheme() === 'light');

/** თეთრია თუ მუქი: ტელეფონის პარამეტრს მიჰყვება. */
function useLight() {
  const [light, setLight] = useState(C.light);
  useEffect(() => {
    // აპის დაკეცვისას iOS ეკრანს ორივე თემაში იღებს და შეცვლას ტყუილად ატყობინებს: მხოლოდ გახსნილს ვუსმენთ
    const look = () => {
      if (AppState.currentState !== 'active') return;
      const now = Appearance.getColorScheme() === 'light';
      paint(now);
      setLight(now);
    };
    const subs = [Appearance.addChangeListener(look), AppState.addEventListener('change', look)];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return light;
}

export default function App() {
  const light = useLight();
  const [loaded, error] = useFonts({
    [font.regular]: require('./assets/fonts/AFChunky-Regular.ttf'),
    [font.medium]: require('./assets/fonts/AFChunky-Medium.ttf'),
    [font.semibold]: require('./assets/fonts/AFChunky-SemiBold.ttf'),
    [font.bold]: require('./assets/fonts/AFChunky-Bold.ttf'),
    [font.black]: require('./assets/fonts/AFChunky-Black.ttf'),
  });
  // სხვა ფერად რომ არ გაიელვოს
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <ErrorScreen key={light ? 'light' : 'dark'}>
        <DiaryScreen />
      </ErrorScreen>
    </SafeAreaProvider>
  );
}
