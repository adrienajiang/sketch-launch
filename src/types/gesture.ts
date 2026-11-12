// Types describe captured data!
// One point is one recorded finger position measured from the canvas's top left.
export type GesturePoint = {
  x: number;
  y: number;
  // Milliseconds since the beginning of the stroke.
  timestamp: number;
};

// Stroke is the ordered sequence from finger down to finger up.
// Note canvas dimensions so future recognition can normalize different sizes.
export type GestureStroke = {
  points: GesturePoint[];
  width: number;
  height: number;
};
