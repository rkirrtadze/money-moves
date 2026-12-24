import * as SecureStore from 'expo-secure-store';

// გასაღები ტელეფონის დაცულ საცავშია (iOS Keychain) და კოდში არასდროს იწერება.
const NAME = 'gemini-key';

export const loadKey = (): string | null => {
  try {
    return SecureStore.getItem(NAME);
  } catch {
    return null;
  }
};
export const saveKey = (key: string): Promise<void> => SecureStore.setItemAsync(NAME, key);
export const deleteKey = (): Promise<void> => SecureStore.deleteItemAsync(NAME);
