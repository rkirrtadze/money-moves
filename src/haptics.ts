import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// მსუბუქი ვიბრაცია. ბრაუზერში არ არის; ტელეფონზე თუ გამორთულია, უბრალოდ არაფერი ხდება.
const run = (play: () => Promise<void>) => { if (Platform.OS !== 'web') play().catch(() => {}); };

/** შეინახა */
export const buzzDone = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
/** მიკროფონი ჩაირთო ან გაითიშა, ჩანაწერი წაიშალა */
export const buzzTap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** თითი შემდეგ დღეზე გადავიდა */
export const buzzTick = () => run(() => Haptics.selectionAsync());
