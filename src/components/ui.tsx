import { useIsFocused, useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useData } from '../lib/data';
import { hints } from '../lib/hints';
import { typography } from '../lib/typography';

export const palette = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  ink: '#111111',
  muted: '#414141',
  accent: '#111111',
  pale: '#F2F2F2',
  line: '#A5A5A5',
  frame: '#252525',
  frameEdge: '#101010',
  destructive: '#BA1B1B',
};

export const icons = {
  add: 'M12 5v14M5 12h14',
  appleShortcuts: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  back: 'm15 5-7 7 7 7',
  check: 'm5 12 5 5L20 7',
  chevronDown: 'm6 9 6 6 6-6',
  chevronUp: 'm6 15 6-6 6 6',
  close: 'M6 6l12 12M18 6 6 18',
  hint: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM9 9a3 3 0 1 1 4.4 2.65c-.9.48-1.4 1.05-1.4 2.1m0 3.1v.25',
  link: 'M10 13a3 3 0 0 0 4 0l4-4a3 3 0 0 0-4-4l-2 2m2 4a3 3 0 0 0-4 0l-4 4a3 3 0 0 0 4 4l2-2',
  open: 'M14 4h6v6m0-6-9 9m7 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  pencil: 'M4 17.5V21h3.5L20 8.5 15.5 4 4 17.5Zm9-11 4.5 4.5',
  search: 'M20 20l-4.5-4.5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
  trash: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
};

// A line icon drawn on a 24×24 grid.
export function Icon({ d, size = 22, color = palette.accent, strokeWidth = 1.8, style }: {
  d: string; size?: number; color?: string; strokeWidth?: number; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Path d={d} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// Page shell: safe area, title row with optional back button and Hint, storage errors, and an optional fixed footer.
export function Screen({ children, title, hint, back, footer, scroll = true, onTabPress }: {
  children: ReactNode;
  title: string;
  hint: keyof typeof hints;
  back?: { label: string; onPress: () => void };
  footer?: ReactNode;
  scroll?: boolean;
  // Called when the user taps this screen's tab while already on it.
  onTabPress?: () => void;
}) {
  const { ready, storageError } = useData();
  const [hintVisible, setHintVisible] = useState(false);
  const focused = useIsFocused();
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const navigation = useNavigation<{
    addListener(event: 'tabPress', listener: () => void): () => void;
  }>();
  useEffect(() => navigation.addListener('tabPress', () => {
    scrollView.current?.scrollTo({ y: 0, animated: false });
    onTabPress?.();
  }), [navigation, onTabPress]);

  const content = (
    <View style={styles.page}>
      <View style={styles.header}>
        {back && <Pressable accessibilityRole="button" accessibilityLabel={back.label} onPress={back.onPress}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Icon d={icons.back} strokeWidth={1.9} />
        </Pressable>}
        <View style={styles.headerTitle}>
          <Text accessibilityRole="header" style={[styles.title, back && styles.compactTitle]}>{title}</Text>
        </View>
        <HintButton alignWithTitle={!!back} onPress={() => setHintVisible(true)} />
      </View>
      {storageError && <Status message={storageError} error />}
      {ready ? children : <Status message="Loading Sketch Launch…" />}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}
      aria-hidden={!focused} accessibilityElementsHidden={!focused}>
      {scroll ? <ScrollView ref={scrollView} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>{content}</ScrollView> : content}
      {ready && footer}
      <Modal visible={hintVisible} transparent animationType="none" onRequestClose={() => setHintVisible(false)}>
        <View style={styles.hintBackdrop}>
          <SafeAreaView style={styles.hintBounds}>
            <View style={[styles.card, styles.hintCard]} accessibilityViewIsModal>
              <View style={styles.header}>
                <Text accessibilityRole="header" style={[styles.heading, styles.headerTitle, styles.hintTitle]}>How to Use Sketch Launch</Text>
                <HintButton close onPress={() => setHintVisible(false)} />
              </View>
              <ScrollView style={styles.hintSteps}>
                {hints[hint].map((step, index) => (
                  <Text key={step} style={[styles.body, styles.hintStep]}>{index + 1}. {step}</Text>
                ))}
              </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export function HintButton({ close = false, alignWithTitle = false, label, onPress }: {
  close?: boolean; alignWithTitle?: boolean; label?: string; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? (close ? 'Close Hint' : 'Hint')} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Icon d={close ? icons.close : icons.hint} size={23} style={!alignWithTitle && styles.headerIcon} />
    </Pressable>
  );
}

// A message that screen readers announce when it changes.
export function Status({ message, error = false, compact = false, centered = false, style }: {
  message: string; error?: boolean; compact?: boolean; centered?: boolean; style?: StyleProp<TextStyle>;
}) {
  useEffect(() => {
    // iOS has no live regions, so announce the change directly.
    if (Platform.OS === 'ios' && message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return <Text accessibilityLiveRegion={error ? 'assertive' : 'polite'}
    style={[compact ? styles.body : styles.status, error && styles.error, centered && styles.centered, style]}>{message}</Text>;
}

export function SearchField({ label, value, onChangeText }: {
  label: string; value: string; onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.searchField}>
      <Icon d={icons.search} size={18} color={palette.muted} />
      <TextInput accessibilityLabel={label} placeholder="Search" placeholderTextColor={palette.muted}
        style={styles.searchInput} value={value} onChangeText={onChangeText}
        returnKeyType="search" autoCapitalize="none" autoCorrect={false} />
    </View>
  );
}

export function Button({ label, icon, accessibilityLabel, style, onPress, primary = false, destructive = false, disabled = false, selected }: {
  label: string;
  icon?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
  primary?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  selected?: boolean;
}) {
  // Primary, selected, and destructive buttons are filled, so their content is white.
  const filled = primary || selected || destructive;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, icon && styles.buttonWithIcon, (primary || selected) && styles.primary, destructive && styles.destructive, style, disabled && styles.disabled, pressed && styles.pressed]}>
      {icon && <Icon d={icon} size={17} color={filled ? palette.surface : palette.accent} />}
      <Text style={[styles.buttonText, filled && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden', backgroundColor: palette.background },
  scroll: { flexGrow: 1 },
  page: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 14, gap: 14 },
  title: { ...typography.bold, fontSize: 36, lineHeight: 43, color: palette.ink, letterSpacing: -1.1 },
  compactTitle: { fontSize: 29, lineHeight: 35, letterSpacing: -0.5, textAlign: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerTitle: { flex: 1 },
  hintTitle: { lineHeight: 26 },
  headerIcon: { transform: [{ translateY: -1 }] },
  hintBackdrop: { flex: 1, backgroundColor: '#00000099', alignItems: 'center', justifyContent: 'center', padding: 18 },
  hintBounds: { width: '100%', maxWidth: 520, maxHeight: '95%' },
  hintCard: { flexShrink: 1, gap: 12 },
  hintSteps: { flexGrow: 0, flexShrink: 1 },
  hintStep: { marginBottom: 10 },
  heading: { ...typography.bold, fontSize: 21, color: palette.ink },
  body: { ...typography.regular, fontSize: 15, lineHeight: 21, color: palette.muted },
  status: { ...typography.bold, minHeight: 42, fontSize: 15, lineHeight: 21, color: palette.accent },
  centered: { textAlign: 'center' },
  error: { ...typography.regular, color: palette.ink, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  card: { backgroundColor: palette.surface, borderRadius: 5, borderWidth: 1, borderColor: palette.line, padding: 16, gap: 8 },
  button: { backgroundColor: palette.pale, borderColor: palette.line, borderWidth: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 5, paddingHorizontal: 15, paddingVertical: 8 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: palette.accent, borderColor: palette.accent },
  buttonWithIcon: { flexDirection: 'row', gap: 6, paddingHorizontal: 12 },
  buttonText: { ...typography.bold, color: palette.accent, fontSize: 15, textAlign: 'center' },
  destructive: { backgroundColor: palette.destructive, borderColor: palette.destructive },
  primaryText: { color: palette.surface },
  disabled: { opacity: 0.48 },
  pressed: { opacity: 0.72 },
  input: { ...typography.regular, minHeight: 48, padding: 12, borderRadius: 5, borderColor: palette.line, borderWidth: 1, color: palette.ink, backgroundColor: palette.surface, fontSize: 16 },
  searchField: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12,
    borderRadius: 5, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface,
  },
  searchInput: { ...typography.regular, flex: 1, minHeight: 46, paddingVertical: 8, color: palette.ink, fontSize: 16 },
  label: { ...typography.bold, fontSize: 14, color: palette.ink },
});
