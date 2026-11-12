import { useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { GesturePoint, GestureStroke } from '../types/gesture';

// GestureCanvas.tsx handles finger input, draws the gesture and sends captured points to the screen in index.tsx.

type Props = {
  // Sends a complete sample back to the screen.
  // null means invalid or cancelled.
  onComplete: (stroke: GestureStroke | null) => void;
  // Let the screen update its instructions when drawing begins.
  onDrawing: () => void;
};

export function GestureCanvas({ onComplete, onDrawing }: Props) {
  // Refs retain values between renders without causing a render on every change.
  // This lets touch events record data independently of how often gesture is redrawn.
  const points = useRef<GesturePoint[]>([]);
  const size = useRef({ width: 0, height: 0 });
  const startedAt = useRef(0);
  const active = useRef(false);
  // Once released, block another stroke until Clear remounts this component.
  const finished = useRef(false);
  // Track the original finger so another touch cannot contribute points.
  const finger = useRef<number | null>(null);
  // A pending animation-frame ID, plus the SVG drawing commands accumulated so far.
  const frame = useRef<number | null>(null);
  const path = useRef('');
  // Unlike a ref, changing state asks React to update the visible SVG.
  const [visiblePath, setVisiblePath] = useState('');

  // When the canvas is removed (including Clear), cancel any scheduled redraw.
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  // Coalesce touch updates into at most one state update per animation frame.
  // All points are recorded even when several arrive before that frame.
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
    // Clamp coordinates to the canvas bounds and convert event time to elapsed ms.
    const point = {
      x: Math.max(0, Math.min(size.current.width, touch.locationX)),
      y: Math.max(0, Math.min(size.current.height, touch.locationY)),
      timestamp: Math.max(0, touch.timestamp - startedAt.current),
    };
    points.current.push(point);
    // SVG M means "move to" the first point; L means "line to" each next point.
    path.current += `${points.current.length === 1 ? 'M' : 'L'}${point.x},${point.y} `;
    paint();
  }

  function cancel() {
    // An interrupted stroke must not become a sample for future recognition.
    active.current = false;
    finished.current = false;
    finger.current = null;
    points.current = [];
    path.current = '';
    paint();
    onComplete(null);
  }

  return (
    <View
      style={styles.canvas}
      accessibilityLabel="Gesture drawing area. Draw one continuous stroke with one finger."
      onLayout={({ nativeEvent: { layout } }) => {
        // Startup can resize an empty canvas. Only report an interruption when
        // there are captured points whose coordinates the resize would invalidate.
        const resized = size.current.width !== layout.width || size.current.height !== layout.height;
        if (resized && points.current.length > 0) cancel();
        size.current = { width: layout.width, height: layout.height };
      }}
      // Claim a touch that starts here, unless a stroke is already complete.
      onStartShouldSetResponder={() => !finished.current}
      // Do not take over a gesture that started somewhere outside this canvas.
      onMoveShouldSetResponder={() => false}
      onResponderGrant={(event) => {
        // The system gave this view ownership of the touch: start recording.
        if (finished.current || event.nativeEvent.touches.length !== 1) return;
        active.current = true;
        finger.current = event.nativeEvent.identifier;
        startedAt.current = event.nativeEvent.timestamp;
        onDrawing();
        append(event);
      }}
      onResponderStart={(event) => {
        // Additional fingers invalidate the current single-finger stroke.
        if (event.nativeEvent.touches.length > 1) cancel();
      }}
      onResponderMove={(event) => {
        // Record movement only while the original stroke is active.
        if (!active.current) return;
        if (event.nativeEvent.touches.length !== 1) { cancel(); return; }
        append(event);
      }}
      onResponderRelease={(event) => {
        // Finger-up: include the endpoint, then lock the canvas until Clear.
        if (!active.current) return;
        append(event);
        active.current = false;
        finished.current = true;
        let distance = 0;
        // Sum segment lengths, rather than endpoint distance: a circle ends
        // near its start but still has substantial length. Reject tiny taps.
        for (let i = 1; i < points.current.length; i++) {
          distance += Math.hypot(points.current[i].x - points.current[i - 1].x, points.current[i].y - points.current[i - 1].y);
        }
        // Copy the point array so the parent receives a separate array.
        onComplete(distance >= 12 ? { points: [...points.current], ...size.current } : null);
      }}
      // Allow the system/another responder to interrupt, and discard that stroke.
      onResponderTerminationRequest={() => true}
      onResponderTerminate={cancel}
    >
      {/* The SVG displays the line; its overlay passes touches to the outer View. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Path d={visiblePath} fill="none" stroke="#79529E" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

// flex fills available space; overflow clips the drawing to the rounded canvas.
const styles = StyleSheet.create({
  canvas: { flex: 1, minHeight: 160, borderWidth: 1, borderColor: '#B8A3CB', borderRadius: 5, backgroundColor: '#FEFCFF', overflow: 'hidden' },
});
