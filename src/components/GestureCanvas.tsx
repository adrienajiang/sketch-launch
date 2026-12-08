import { useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { palette } from './ui';
import { typography } from '../lib/typography';
import type { GesturePoint, GestureStroke } from '../types/gesture';

// Records one single-finger stroke, draws it, and hands it to the screen when the finger lifts.
// After one stroke the canvas locks; the screen changes its `key` to get a fresh canvas.

type Props = {
  // Receives the finished stroke, or null if it was too short or interrupted.
  onComplete: (stroke: GestureStroke | null) => void;
  // Called when a stroke starts, so the screen can update its instructions.
  onDrawing?: () => void;
  prompt?: string;
  disabled?: boolean;
};

// Strokes shorter than this many pixels in total are treated as taps.
const minStrokeLength = 12;

export function GestureCanvas({ onComplete, onDrawing, prompt, disabled = false }: Props) {
  // Refs hold touch data without re-rendering on every finger movement.
  const points = useRef<GesturePoint[]>([]);
  const size = useRef({ width: 0, height: 0 });
  const active = useRef(false);
  const finished = useRef(false);
  // The finger that started the stroke; other fingers are ignored.
  const finger = useRef<number | null>(null);
  // SVG path built so far, plus the pending animation frame that will display it.
  const path = useRef('');
  const frame = useRef<number | null>(null);
  const [visiblePath, setVisiblePath] = useState('');

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  // Redraw at most once per animation frame, however many touch events arrive.
  function paint() {
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setVisiblePath(path.current);
    });
  }

  function append(event: GestureResponderEvent) {
    const touch = event.nativeEvent;
    if (touch.identifier !== finger.current) return;
    // Keep points inside the canvas once its size is known.
    const point = {
      x: Math.max(0, Math.min(size.current.width || Infinity, touch.locationX)),
      y: Math.max(0, Math.min(size.current.height || Infinity, touch.locationY)),
    };
    points.current.push(point);
    // SVG: M moves to the first point, L draws a line to each later point.
    path.current += `${points.current.length === 1 ? 'M' : 'L'}${point.x},${point.y} `;
    paint();
  }

  // Throw away an interrupted stroke so it never becomes a sample.
  function cancel() {
    active.current = false;
    finished.current = false;
    finger.current = null;
    points.current = [];
    path.current = '';
    paint();
    onComplete(null);
  }

  function strokeLength() {
    let total = 0;
    for (let i = 1; i < points.current.length; i++) {
      total += Math.hypot(points.current[i].x - points.current[i - 1].x, points.current[i].y - points.current[i - 1].y);
    }
    return total;
  }

  return (
    <View
      style={[styles.canvas, styles.touch]}
      accessibilityLabel={disabled ? 'Gesture drawing area. All samples captured.' : 'Gesture drawing area. Draw one continuous stroke with one finger.'}
      accessibilityState={{ disabled }}
      onLayout={({ nativeEvent: { layout } }) => {
        // A resize mid-stroke would distort the points already captured, so cancel it.
        const resized = size.current.width !== layout.width || size.current.height !== layout.height;
        if (resized && active.current && size.current.width > 0 && size.current.height > 0) cancel();
        size.current = { width: layout.width, height: layout.height };
      }}
      onStartShouldSetResponder={() => !disabled && !finished.current}
      // Never take over a touch that started outside the canvas.
      onMoveShouldSetResponder={() => false}
      onResponderGrant={(event) => {
        if (finished.current || event.nativeEvent.touches.length !== 1) return;
        active.current = true;
        finger.current = event.nativeEvent.identifier;
        onDrawing?.();
        append(event);
      }}
      onResponderStart={(event) => {
        // A second finger invalidates the stroke.
        if (event.nativeEvent.touches.length > 1) cancel();
      }}
      onResponderMove={(event) => {
        if (!active.current) return;
        if (event.nativeEvent.touches.length !== 1) { cancel(); return; }
        append(event);
      }}
      onResponderRelease={(event) => {
        if (!active.current) return;
        append(event);
        active.current = false;
        finished.current = true;
        // Total path length, not start-to-end distance: a circle ends where it began.
        onComplete(strokeLength() >= minStrokeLength ? { points: [...points.current] } : null);
      }}
      // Keep the touch while drawing; if the system takes it anyway, discard the stroke.
      onResponderTerminationRequest={() => !active.current}
      onResponderTerminate={cancel}
    >
      {/* Display only: touches pass through to the outer View. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Path d={visiblePath} fill="none" stroke={palette.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        {!visiblePath && prompt && (
          <View style={[StyleSheet.absoluteFill, styles.promptCenter]} accessibilityElementsHidden aria-hidden>
            <Text style={styles.prompt}>{prompt}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Stop the browser from scrolling or zooming while drawing on web.
  touch: Platform.OS === 'web' ? { touchAction: 'none' } : {},
  promptCenter: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  prompt: { ...typography.regular, textAlign: 'center', fontSize: 18, color: palette.muted },
  canvas: { flex: 1, minHeight: 160, borderWidth: 1, borderColor: palette.line, borderRadius: 3, backgroundColor: palette.surface, overflow: 'hidden' },
});
