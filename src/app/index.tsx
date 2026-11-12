import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GestureCanvas } from '../components/GestureCanvas';
import type { GestureStroke } from '../types/gesture';

// Expo Router displays this file for the root route (/).
// Screen owns the controls and saved sample.
// GestureCanvas owns touch capture.
export default function DrawScreen() {
  // Changing a component's key recreates it, resetting all of its refs and state.
  const [canvasKey, setCanvasKey] = useState(0);
  // The latest valid drawing, or null when empty, drawing, or invalid.
  const [stroke, setStroke] = useState<GestureStroke | null>(null);
  // A separate saved copy. This is React state, not persistent device storage.
  const [saved, setSaved] = useState<GestureStroke | null>(null);
  const [status, setStatus] = useState('Draw a gesture in one continuous stroke.');
  const [isSaved, setIsSaved] = useState(false);

  // Reset the drawing and save button but keep the latest saved sample.
  function clear() {
    setCanvasKey((key) => key + 1);
    setStroke(null);
    setIsSaved(false);
    setStatus('Draw a shape in one continuous stroke.');
  }

  return (
    // SafeAreaView keeps content away from the notch and home indicator.
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <Text style={styles.title}>Sketch Launch</Text>
        <Text style={styles.description}>Draw a gesture below.</Text>
        {/* Callbacks let the child report events without owning screen state. */}
        <GestureCanvas
          key={canvasKey}
          onDrawing={() => setStatus('Drawing… lift your finger to finish.')}
          onComplete={(sample) => {
            setStroke(sample);
            setStatus(sample ? 'Gesture complete. Save or clear to draw new gesture.' : 'Gesture too short or interrupted. Clear and draw again.');
          }}
        />
        {/* Live-region announcements are supported on Android for status changes. */}
        <Text accessibilityLiveRegion="polite" style={styles.status}>{status}</Text>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={clear} style={({ pressed }) => [styles.button, styles.secondary, pressed && styles.pressed]}>
            <Text style={styles.secondaryLabel}>Clear</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !stroke || isSaved }}
            disabled={!stroke || isSaved}
            onPress={() => {
              if (!stroke) return;
              // Copy both the stroke and its individual points so the saved sample doesn't share mutable point objects with the drawing.
              setSaved({ ...stroke, points: stroke.points.map((point) => ({ ...point })) });
              setIsSaved(true);
              setStatus('Gesture saved in memory. Clear to draw another gesture.');
            }}
            style={({ pressed }) => [styles.button, styles.primary, (!stroke || isSaved) && styles.disabled, pressed && styles.pressed]}
          >
            <Text style={styles.primaryLabel}>{isSaved ? 'Saved' : 'Save Gesture'}</Text>
          </Pressable>
        </View>
        {/* The final point's elapsed timestamp is the stroke duration. */}
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Last Saved Gesture</Text>
          <Text style={styles.summaryValue}>{saved ? `${saved.points.length} points  ·  ${Math.round(saved.points[saved.points.length - 1].timestamp)} ms` : 'No gesture saved yet!'}</Text>
          <Text style={styles.note}>Gesture is saved until you close the app. Saving again replaces this gesture.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

// Shared button styles are combined with primary/secondary and pressed/disabled styles above. The centered maxWidth keeps the screen readable on larger devices.
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3EDF9' },
  page: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  title: { fontSize: 24, fontWeight: '600', color: '#382A45' },
  description: { color: '#62536F', fontSize: 15, lineHeight: 21 },
  status: { color: '#62536F', fontSize: 14, minHeight: 38 },
  actions: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 48, borderRadius: 5, borderWidth: 1, borderColor: '#B8A3CB', alignItems: 'center', justifyContent: 'center', padding: 10 },
  primary: { backgroundColor: '#D7C3EB' },
  secondary: { backgroundColor: '#F9F6FC' },
  primaryLabel: { color: '#382A45', fontSize: 16 },
  secondaryLabel: { color: '#382A45', fontSize: 16 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  summary: { borderTopWidth: 1, borderColor: '#D3C5DF', paddingTop: 12, gap: 6 },
  summaryTitle: { fontSize: 14, fontWeight: '600', color: '#382A45' },
  summaryValue: { color: '#382A45', fontSize: 15 },
  note: { color: '#62536F', fontSize: 12, lineHeight: 17 },
});
