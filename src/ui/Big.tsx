import { formatAmount, money } from '../money';
import { C } from './theme';
import { Txt } from './Txt';

/** დიდი თანხა უძრავად: მთელი შავი ციფრებით, თეთრი და ლარი პატარად */
export function Big({ amount, sign = '', size = 44, color = C.ink }: { amount: number; sign?: string; size?: number; color?: string }) {
  const [whole, cents] = formatAmount(amount).split('.');
  return (
    <Txt size={size} weight="black" color={color} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${sign}${money(amount)}`} style={{ letterSpacing: -size * 0.03, lineHeight: size * 1.16 }}>
      {!!sign && <Txt size={size * 0.72} weight="bold" color={color}>{sign}</Txt>}
      {whole}<Txt size={size * 0.5} weight="bold" color={C.soft} style={{ letterSpacing: 0 }}>{cents ? `.${cents}` : ''} ₾</Txt>
    </Txt>
  );
}
