// One recorded finger position, in pixels from the canvas's top-left corner.
export type GesturePoint = {
  x: number;
  y: number;
};

// Every point recorded from finger down to finger up.
export type GestureStroke = {
  points: GesturePoint[];
};
