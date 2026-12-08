import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GestureCanvas } from '../components/GestureCanvas';
import { palette, Screen, Status } from '../components/ui';
import { useData } from '../lib/data';
import { matchGesture, normalize } from '../lib/recognition';
import { launchTarget } from '../lib/targets';
import type { GestureStroke } from '../types/gesture';

type Feedback = { message: string; error?: boolean };

export default function HomeScreen() {
  const { data: { shortcuts } } = useData();
  const [canvasKey, setCanvasKey] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // Blocks new strokes while a destination is opening.
  const opening = useRef(false);

  // Start with a clean canvas whenever Home comes into view.
  useFocusEffect(useCallback(() => {
    setCanvasKey((key) => key + 1);
  }, []));

  async function recognize(stroke: GestureStroke | null) {
    if (opening.current) return;
    const input = stroke && normalize(stroke);
    if (!input) {
      setFeedback({ message: 'That stroke was too short or was interrupted. Draw the full shape without lifting your finger.', error: true });
      return;
    }
    if (!shortcuts.length) {
      setFeedback({ message: 'No shortcuts saved yet. Open Shortcuts and tap + to teach your first shape.' });
      return;
    }
    const result = matchGesture(input, shortcuts);
    if (result.kind !== 'match') {
      setFeedback({
        message: result.kind === 'ambiguous'
          ? 'That shape matches more than one shortcut. Compare your saved shapes in Shortcuts, then try again.'
          : 'No matching shortcut. Check the saved shape in Shortcuts or draw it again.',
        error: true,
      });
      return;
    }

    const { target } = result.entry;
    opening.current = true;
    setFeedback({ message: `Opening ${target.label}…` });
    try {
      await launchTarget(target);
      setFeedback({ message: `Sent the request to open ${target.label}.` });
    } catch {
      setFeedback({ message: `Could not open ${target.label}. Check its destination in Shortcuts, then try again.`, error: true });
    } finally {
      opening.current = false;
    }
  }

  return (
    <Screen title="Sketch Launch" hint="home" scroll={false} onTabPress={() => {
      setCanvasKey((key) => key + 1);
      if (!opening.current) setFeedback(null);
    }}>
      {/* The canvas sits on a drawn easel: top clamp, frame, ledge, and feet. */}
      <View style={home.easel}>
        <View style={home.top}>
          <View style={home.topClamp} />
        </View>
        <View style={home.frame}>
          <GestureCanvas key={canvasKey} prompt="Draw Here" onComplete={(stroke) => {
            setCanvasKey((key) => key + 1);
            void recognize(stroke);
          }} />
        </View>
        <View style={home.ledge} />
        <View style={home.feet}>
          <View style={home.foot} />
          <View style={home.foot} />
        </View>
      </View>
      <Status compact centered error={feedback?.error} message={feedback?.message ||
        (shortcuts.length ? 'Draw your saved shape in one continuous stroke.' : 'Open Shortcuts and tap + to teach your first shape.')} />
    </Screen>
  );
}

const home = StyleSheet.create({
  easel: { flex: 1, minHeight: 210, alignItems: 'stretch', paddingHorizontal: 2 },
  top: { height: 16, justifyContent: 'flex-end', alignItems: 'center' },
  topClamp: { width: 38, height: 9, backgroundColor: palette.frame, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  frame: { flex: 1, backgroundColor: palette.frame, marginHorizontal: 4, padding: 5, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  ledge: { height: 8, backgroundColor: palette.frameEdge, borderRadius: 2 },
  feet: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24 },
  foot: { height: 8, width: 12, backgroundColor: palette.frame, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
});
