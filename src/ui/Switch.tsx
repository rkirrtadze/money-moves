import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Period } from '../recurring';
import type { Currency } from '../types';
import { Highlight, Press, useBoxes } from './motion';
import { C, EDGE } from './theme';
import { Txt } from './Txt';

type Option<T> = { value: T; label: string; /** ეკრანის წამკითხველისთვის, თუ სხვაა */ name?: string };

/** ერთი რამდენიმედან: ფილები ერთ რიგში, არჩეულის ფერი ახალზე გასრიალდება. */
function Switch<T>({ options, value, name, on = C.ink, tile = C.field, wide, size = 14, pad = 14, onChange }: {
  options: Option<T>[]; value: T; name?: string; /** არჩეულის ფერი */ on?: string; /** დანარჩენების ფონი */ tile?: string;
  /** მთელ სიგანეზე, თანაბარ ნაწილებად */ wide?: boolean; size?: number; pad?: number; onChange: (value: T) => void;
}) {
  const { boxes, measure } = useBoxes(options.length);
  const at = options.findIndex((o) => o.value === value);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name} style={styles.row}>
      {boxes.map((b, i) => b && <View key={options[i]?.label ?? i} style={[styles.tile, { left: b.x, width: b.width, backgroundColor: tile, ...EDGE }]} />)}
      <Highlight box={boxes[at] ?? null} color={on} />
      {options.map((o, i) => (
        <Press
          key={o.label}
          onPress={() => { if (i !== at) onChange(o.value); }}
          onLayout={measure(i)}
          accessibilityRole="radio"
          accessibilityLabel={o.name}
          accessibilityState={{ checked: i === at }}
          style={[styles.option, wide ? { flex: 1 } : { paddingHorizontal: pad, minWidth: 44 }]}
        >
          <Txt tight size={size} weight="semibold" color={i === at ? (on === C.ink ? C.onInk : C.black) : C.ink}>{o.label}</Txt>
        </Press>
      ))}
    </View>
  );
}

/** ხარჯი თუ შემოსავალი. */
export const KindSwitch = ({ income, onChange }: { income: boolean; onChange: (income: boolean) => void }) => (
  <Switch options={[{ value: false, label: 'ხარჯი' }, { value: true, label: 'შემოსავალი' }]} value={income} on={income ? C.green : C.ink} onChange={onChange} />
);

const SPANS: Option<Period>[] = [{ value: 'week', label: 'კვირა' }, { value: 'month', label: 'თვე' }, { value: 'year', label: 'წელი' }];
/** რა პერიოდს აჩვენებს სტატისტიკა. */
export const SpanSwitch = ({ span, onChange }: { span: Period; onChange: (span: Period) => void }) => (
  <Switch options={SPANS} value={span} name="პერიოდი" tile={C.card} onChange={onChange} />
);

const NEVER: Option<Period | null> = { value: null, label: 'არა' };
/** რამდენ ხანში ერთხელ მეორდება; null — არ მეორდება. never — „არა“ ვარიანტიც იყოს. */
export function PeriodSwitch<T extends Period | null>({ value, never, onChange }: { value: T; never?: boolean; onChange: (period: T) => void }) {
  return <Switch options={[...(never ? [NEVER] : []), ...SPANS] as Option<T>[]} value={value} name="რამდენ ხანში ერთხელ მეორდება" wide onChange={onChange} />;
}

const MONEY: Option<Currency | null>[] = [{ value: null, label: '₾', name: 'ლარი' }, { value: 'USD', label: '$', name: 'დოლარი' }, { value: 'EUR', label: '€', name: 'ევრო' }];
/** null — ლარი. */
export function CurrencySwitch({ value, onChange }: { value: Currency | null; onChange: (currency: Currency | null) => void }) {
  // SMS-იდან სხვა ვალუტაც მოდის: მისი კოდი ბოლოში ემატება და ფანჯრის დახურვამდე რჩება
  const [options] = useState(() => (MONEY.some((o) => o.value === value) ? MONEY : [...MONEY, { value, label: value! }]));
  return <Switch options={options} value={value} size={16} pad={0} onChange={onChange} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: 44, gap: 4 },
  tile: { position: 'absolute', top: 0, bottom: 0, borderRadius: 14 },
  option: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
