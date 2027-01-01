import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C } from './theme';

/** დროშის ზომა კიდიანად */
export const FLAG = 38;

/** ნიშნული ხაზზე: აქამდე უკვე გავიარეთ */
export const Flag = () => (
  <View style={styles.flag}>
    <Svg width={16} height={20} viewBox="-7 -10 16 20"><Path d="M-5 8V-8H7L3 -3.5L7 1H-5" fill="none" stroke={C.black} strokeWidth={3.2} strokeLinejoin="round" /></Svg>
  </View>
);

const styles = StyleSheet.create({
  // მუქი კიდე ხაზისგან აშორებს
  flag: { width: FLAG, height: FLAG, borderRadius: FLAG / 2, borderWidth: 3, borderColor: C.bg, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
});
