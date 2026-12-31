import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Period } from '../recurring';
import type { Currency } from '../types';
import { Highlight, Press, useBoxes } from './motion';
import { C } from './theme';
import { Txt } from './Txt';

type Option<T> = { value: T; label: string; /** ეკრანის წამკითხველისთვის, თუ სხვაა */ name?: string };

/** ერთი რამდენიმედან: არჩეულის ფონი ახალზე გასრიალდება. */
function Switch<T>({ options, value, name, on = C.inner, ink = C.ink, box = C.field, wide, size = 14, pad = 14, onChange }: {
  options: Option<T>[]; value: T; name?: string; /** არჩეულის ფონი და ტექსტი */ on?: string; ink?: string; box?: string;
  /** მთელ სიგანეზე, თანაბარ ნაწილებად */ wide?: boolean; size?: number; pad?: number; onChange: (value: T) => void;
}) {
  const { boxes, measure } = useBoxes(options.length);
  const at = options.findIndex((o) => o.value === value);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name} style={[styles.box, { backgroundColor: box }]}>
      <Highlight box={boxes[at] ?? null} color={on} radius={18} />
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
          <Txt tight size={size} weight="semibold" color={i === at ? ink : C.soft}>{o.label}</Txt>
        </Press>
      ))}
    </View>
  );
}

/** ხარჯი თუ შემოსავალი. */
export const KindSwitch = ({ income, onChange }: { income: boolean; onChange: (income: boolean) => void }) => (
  <Switch options={[{ value: false, label: 'ხარჯი' }, { value: true, label: 'შემოსავალი' }]} value={income} onChange={onChange} />
);

const SPANS: Option<Period>[] = [{ value: 'week', label: 'კვირა' }, { value: 'month', label: 'თვე' }, { value: 'year', label: 'წელი' }];
/** რა პერიოდს აჩვენებს სტატისტიკა. */
export const SpanSwitch = ({ span, onChange }: { span: Period; onChange: (span: Period) => void }) => (
  <Switch options={SPANS} value={span} name="პერიოდი" box={C.card} on={C.ink} ink={C.black} onChange={onChange} />
);

const NEVER: Option<Period | null> = { value: null, label: 'არა' };
/** რამდენ ხანში ერთხელ მეორდება; null — არ მეორდება. never — „არა“ ვარიანტიც იყოს. */
export function PeriodSwitch<T extends Period | null>({ value, never, onChange }: { value: T; never?: boolean; onChange: (period: T) => void }) {
  return <Switch options={[...(never ? [NEVER] : []), ...SPANS] as Option<T>[]} value={value} name="რამდენ ხანში ერთხელ მეორდება" on={C.purple} ink={C.black} wide onChange={onChange} />;
}

const MONEY: Option<Currency | null>[] = [{ value: null, label: '₾', name: 'ლარი' }, { value: 'USD', label: '$', name: 'დოლარი' }, { value: 'EUR', label: '€', name: 'ევრო' }];
/** null — ლარი. */
export function CurrencySwitch({ value, onChange }: { value: Currency | null; onChange: (currency: Currency | null) => void }) {
  // SMS-იდან სხვა ვალუტაც მოდის: მისი კოდი ბოლოში ემატება და ფანჯრის დახურვამდე რჩება
  const [options] = useState(() => (MONEY.some((o) => o.value === value) ? MONEY : [...MONEY, { value, label: value! }]));
  return <Switch options={options} value={value} on={C.ink} ink={C.black} size={16} pad={0} onChange={onChange} />;
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', height: 44, borderRadius: 22, paddingHorizontal: 4 },
  option: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
