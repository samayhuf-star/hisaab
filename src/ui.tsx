import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ViewStyle, TextInputProps } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { subscribe } from './db';
import { INDIAN_STATES, stateLabel } from './lib/states';

export const C = {
  bg: '#FFF6EE', card: '#FFFFFF', ink: '#2A1A10', muted: '#7A5C48', border: '#F2DCC9',
  green: '#C2410C', greenSoft: '#FFE6D2', greenDark: '#8A2E08', due: '#B3261E', dueSoft: '#FDE4E1',
}; // 'green' is the brand accent key; now a warm orange
export const F = { reg: 'Inter_400Regular', med: 'Inter_500Medium', semi: 'Inter_600SemiBold', bold: 'Inter_700Bold', num: 'SpaceGrotesk_700Bold' };

const ICONS: Record<string, string[]> = {
  home: ['M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  parties: ['M2 20c0-3.5 3-6 7-6s7 2.5 7 6', 'M17 5a3.5 3.5 0 0 1 0 7', 'M22 20c0-3-2-5-5-5.7'],
  items: ['M3 7l9-4 9 4v10l-9 4-9-4z', 'M3 7l9 4 9-4', 'M12 11v10'],
  reports: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  backup: ['M12 8v5l3 2', 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3 9', 'M3 4v5h5'],
  check: ['M20 6L9 17l-5-5'],
  back: ['M15 5l-7 7 7 7'],
  plus: ['M12 5v14', 'M5 12h14'],
  bill: ['M6 3h9l4 4v14H6z', 'M12 11v6', 'M9 14h6'],
  cash: ['M3 7h18v11H3z'],
  mic: ['M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'],
  settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19 12h2M3 12h2M12 3v2M12 19v2'],
};
export function Icon({ name, color = C.ink, size = 22 }: { name: string; color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] || []).map((d, i) => <Path key={i} d={d} />)}
      {name === 'parties' && <Circle cx="9" cy="8" r="3.5" />}
      {name === 'cash' && <Circle cx="12" cy="12.5" r="2.5" />}
    </Svg>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <View style={[s.card, style]}>{children}</View>
);

export function Btn({ label, onPress, kind = 'primary', disabled, style }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost'; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, kind === 'primary' ? s.btnP : s.btnG, disabled && { opacity: 0.45 }, pressed && { opacity: 0.8 }, style]}>
      <Text style={[s.btnT, kind === 'primary' ? { color: '#fff' } : { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function Field({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput testID={slug(label)} {...p} placeholderTextColor="#8A6B58" style={[s.input, p.style]} accessibilityLabel={label} />
    </View>
  );
}

/** Dropdown of Indian states (GST state codes). Value is the 2-digit code, '' for none. */
export function StatePicker({ label, value, onChange, hint }: { label: string; value: string; onChange: (code: string) => void; hint?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = INDIAN_STATES.filter((x) => !q.trim() || x.name.toLowerCase().includes(q.trim().toLowerCase()) || x.code.startsWith(q.trim()));
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable testID={slug(label)} accessibilityRole="button" accessibilityLabel={label} onPress={() => { setQ(''); setOpen(true); }} style={[s.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={{ fontFamily: F.reg, fontSize: 15, color: value ? C.ink : '#8A6B58' }}>{stateLabel(value) || 'Choose state'}</Text>
        <Text style={{ fontFamily: F.bold, color: C.muted }}>▾</Text>
      </Pressable>
      {!!hint && <Text style={{ fontFamily: F.reg, fontSize: 11, color: C.muted }}>{hint}</Text>}
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', padding: 16, gap: 10 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{label}</Text>
            <TextInput value={q} onChangeText={setQ} placeholder="Search state" placeholderTextColor="#8A6B58" testID="search-state" accessibilityLabel="Search state" style={s.input} />
            <ScrollView keyboardShouldPersistTaps="handled">
              {value !== '' && (
                <Pressable accessibilityRole="button" onPress={() => { onChange(''); setOpen(false); }} style={s.opt}><Text style={{ fontFamily: F.semi, color: C.due }}>Clear state</Text></Pressable>
              )}
              {list.map((x) => (
                <Pressable key={x.code} accessibilityRole="button" accessibilityLabel={`${x.code} ${x.name}`} onPress={() => { onChange(x.code); setOpen(false); }} style={[s.opt, value === x.code && { backgroundColor: C.greenSoft }]}>
                  <Text style={{ fontFamily: F.semi, color: C.ink }}>{x.code} - {x.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Btn kind="ghost" label="Close" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Tap-to-fill suggestion list shown under a text field. */
export function Suggestions<T>({ items, label, sub, onPick, title }: { items: T[]; label: (x: T) => string; sub?: (x: T) => string; onPick: (x: T) => void; title: string }) {
  if (items.length === 0) return null;
  return (
    <View accessibilityLabel={title} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.card, overflow: 'hidden' }}>
      <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.muted, paddingHorizontal: 12, paddingTop: 8 }}>{title}</Text>
      {items.map((x, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Use ${label(x)}`} onPress={() => onPick(x)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>{label(x)}</Text>
          {!!sub && !!sub(x) && <Text style={{ fontFamily: F.reg, fontSize: 11, color: C.muted }}>{sub(x)}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

export const Title = ({ children }: { children: React.ReactNode }) => <Text style={s.title}>{children}</Text>;
export const Chip = ({ text, tone }: { text: string; tone: 'green' | 'due' }) => (
  <Text style={[s.chip, tone === 'green' ? { color: C.green, backgroundColor: C.greenSoft } : { color: C.due, backgroundColor: C.dueSoft }]}>{text}</Text>
);

export function useLive<T>(fn: () => Promise<T>, init: T): T {
  const [v, setV] = useState<T>(init);
  useFocusEffect(
    useCallback(() => {
      let on = true;
      const run = () => { fn().then((x) => { if (on) setV(x); }).catch(() => {}); };
      run();
      const un = subscribe(run);
      return () => { on = false; un(); };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  return v;
}

export const daysBetween = (isoA: string, isoB: string) => Math.floor((Date.parse(isoB) - Date.parse(isoA)) / 86400000);

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14 },
  btn: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnP: { backgroundColor: C.green },
  btnG: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  btnT: { fontFamily: F.bold, fontSize: 16 },
  label: { fontFamily: F.semi, fontSize: 12, color: C.muted },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, paddingHorizontal: 12, fontFamily: F.reg, fontSize: 15, color: C.ink },
  opt: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  title: { fontFamily: F.bold, fontSize: 20, color: C.ink, letterSpacing: -0.2 },
  chip: { fontFamily: F.bold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
});
